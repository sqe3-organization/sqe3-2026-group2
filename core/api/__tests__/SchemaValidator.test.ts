// core/api/__tests__/SchemaValidator.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ErrorObject } from 'ajv';
import { SchemaValidator } from '../SchemaValidator';
import { Logger } from '../../utils/logger';
import pageGetSchema from '../../../main/api/resources/schemas/pages/pages_get_schema.json';
import pagePostSchema from '../../../main/api/resources/schemas/pages/pages_post_schema.json';
import pagePatchSchema from '../../../main/api/resources/schemas/pages/pages_patch_schema.json';
import pageErrorSchema from '../../../main/api/resources/schemas/pages/pages_negative_schema.json';
import propertySchema from '../../../main/api/resources/schemas/pages/pages_property_schema.json';
import { NotionErrorSchema } from '../../../core/utils/assertions';

// Responses shaped like the real Notion API (Notion-Version 2025-09-03). No network is used.
const USER = { object: 'user', id: '5389a034-eb5c-47b5-8a9e-f79c99ef166c' };

function page(overrides: Record<string, unknown> = {}) {
  return {
    object: 'page',
    id: '2c1b5e4a-8f3d-4a6b-9c2e-1d0f7a8b9c01',
    created_time: '2026-12-06T22:10:00.000Z',
    last_edited_time: '2026-12-06T22:10:00.000Z',
    created_by: USER,
    last_edited_by: USER,
    cover: null,
    icon: { type: 'emoji', emoji: '🧪' },
    parent: { type: 'page_id', page_id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d' },
    archived: false,
    in_trash: false,
    properties: {
      title: {
        id: 'title',
        type: 'title',
        title: [{ type: 'text', text: { content: 'QA page' }, plain_text: 'QA page' }],
      },
    },
    url: 'https://www.notion.so/QA-page-2c1b5e4a8f3d4a6b9c2e1d0f7a8b9c01',
    public_url: null,
    request_id: 'a1b2c3d4-0000-4000-8000-000000000000',
    ...overrides,
  };
}

const row = () =>
  page({
    parent: {
      type: 'data_source_id',
      data_source_id: '11111111-2222-4333-8444-555555555555',
      database_id: '66666666-7777-4888-8999-000000000000',
    },
    properties: {
      Name: { id: 'title', type: 'title', title: [] },
      Count: { id: '%3AUPp', type: 'number', number: 5 },
      Done: { id: 'a%3Bc', type: 'checkbox', checkbox: true },
      Tags: { id: 'xyz1', type: 'multi_select', multi_select: [{ name: 'qa' }] },
      Due: { id: 'd1', type: 'date', date: { start: '2026-12-31', end: null } },
      Link: { id: 'l1', type: 'url', url: null },
    },
  });

describe('SchemaValidator (Ajv, JSON Schema 2020-12)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(Logger, 'error').mockImplementation(() => undefined);
  });

  describe('Page object schemas', () => {
    it('accepts a page created under a parent page', () => {
      expect(SchemaValidator.validate(pagePostSchema, page())).toEqual({ valid: true, errors: [] });
    });

    it('accepts a row of a data source with several property types', () => {
      expect(SchemaValidator.validate(pageGetSchema, row()).valid).toBe(true);
    });

    it('accepts a page in the trash for GET and PATCH but not for POST', () => {
      const trashed = page({ in_trash: true, archived: true });
      expect(SchemaValidator.validate(pageGetSchema, trashed).valid).toBe(true);
      expect(SchemaValidator.validate(pagePatchSchema, trashed).valid).toBe(true);
      const res = SchemaValidator.validate(pagePostSchema, trashed);
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('/in_trash must be equal to constant');
    });

    it('accepts an unknown top-level field so newer Notion fields do not break the suite', () => {
      expect(
        SchemaValidator.validate(pageGetSchema, page({ is_locked: false, x_new: 1 })).valid
      ).toBe(true);
    });

    it('reports every missing required field in one run (allErrors)', () => {
      const body: Record<string, unknown> = page();
      delete body.url;
      delete body.parent;
      const res = SchemaValidator.validate(pageGetSchema, body);
      expect(res.valid).toBe(false);
      expect(res.errors).toEqual(
        expect.arrayContaining([
          "/ must have required property 'url'",
          "/ must have required property 'parent'",
        ])
      );
    });

    it('rejects a wrong type, a wrong format and a wrong constant with their JSON path', () => {
      const res = SchemaValidator.validate(
        pageGetSchema,
        page({ object: 'block', id: 'not-a-uuid', created_time: 'yesterday', in_trash: 'no' })
      );
      const text = res.errors.join('\n');
      expect(text).toContain('/object must be equal to constant');
      expect(text).toContain('/id must match format "uuid"');
      expect(text).toContain('/created_time must match format "date-time"');
      expect(text).toContain('/in_trash must be boolean');
    });

    it('uses parent.type to check only the matching parent branch', () => {
      const res = SchemaValidator.validate(
        pageGetSchema,
        page({
          parent: {
            type: 'data_source_id',
            data_source_id: '11111111-2222-4333-8444-555555555555',
          },
        })
      );
      expect(res.valid).toBe(false);
      expect(res.errors).toContain("/parent must have required property 'database_id'");
    });

    it('rejects an unknown parent type', () => {
      const res = SchemaValidator.validate(pageGetSchema, page({ parent: { type: 'team_id' } }));
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('/parent');
    });

    it('checks the value of each property against its type', () => {
      const body = row();
      (body.properties as Record<string, Record<string, unknown>>).Count.number = '5';
      (body.properties as Record<string, Record<string, unknown>>).Done.checkbox = 'yes';
      const text = SchemaValidator.validate(pageGetSchema, body).errors.join('\n');
      expect(text).toContain('/properties/Count/number must be number,null');
      expect(text).toContain('/properties/Done/checkbox must be boolean');
    });

    it('rejects a property type that Notion does not document', () => {
      const body = row();
      (body.properties as Record<string, Record<string, unknown>>).Count.type = 'integer';
      expect(SchemaValidator.validate(pageGetSchema, body).errors.join('\n')).toContain(
        '/properties/Count/type must be equal to one of the allowed values'
      );
    });

    it('accepts external and uploaded covers and icons, and rejects a cover without url', () => {
      const ok = page({
        cover: { type: 'external', external: { url: 'https://example.com/c.png' } },
        icon: {
          type: 'file',
          file: { url: 'https://s3.example.com/i.png', expiry_time: '2026-12-07T00:00:00.000Z' },
        },
      });
      expect(SchemaValidator.validate(pageGetSchema, ok).valid).toBe(true);
      const bad = page({ cover: { type: 'external', external: {} } });
      expect(SchemaValidator.validate(pageGetSchema, bad).valid).toBe(false);
    });
  });

  describe('Error object schema', () => {
    const err = (status: number, code: string) => ({
      object: 'error',
      status,
      code,
      message: 'Some message from Notion.',
      request_id: 'b5f0c3e2-0000-4000-8000-000000000000',
    });

    it.each([
      [400, 'validation_error'],
      [400, 'invalid_json'],
      [400, 'missing_version'],
      [401, 'unauthorized'],
      [403, 'restricted_resource'],
      [404, 'object_not_found'],
      [409, 'conflict_error'],
      [429, 'rate_limited'],
    ])('accepts status %i with code %s', (status, code) => {
      expect(SchemaValidator.validate(pageErrorSchema, err(status, code)).valid).toBe(true);
    });

    it('rejects a code that does not match the HTTP status', () => {
      const res = SchemaValidator.validate(pageErrorSchema, err(401, 'object_not_found'));
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('/code must be equal to one of the allowed values');
    });

    it('rejects an error without message', () => {
      const body: Record<string, unknown> = err(404, 'object_not_found');
      delete body.message;
      expect(SchemaValidator.validate(pageErrorSchema, body).errors).toContain(
        "/ must have required property 'message'"
      );
    });
  });

  describe('Property item schema', () => {
    it('accepts a simple property item', () => {
      const body = { object: 'property_item', id: '%3AUPp', type: 'number', number: 5 };
      expect(SchemaValidator.validate(propertySchema, body).valid).toBe(true);
    });

    it('accepts a paginated list of property items', () => {
      const body = {
        object: 'list',
        results: [
          {
            object: 'property_item',
            id: 'title',
            type: 'title',
            title: { type: 'text', text: { content: 'QA' }, plain_text: 'QA' },
          },
        ],
        next_cursor: null,
        has_more: false,
        type: 'property_item',
        property_item: { id: 'title', type: 'title', next_url: null },
      };
      expect(SchemaValidator.validate(propertySchema, body).valid).toBe(true);
    });

    it('rejects a list without has_more', () => {
      const body = {
        object: 'list',
        results: [],
        next_cursor: null,
        type: 'property_item',
        property_item: { id: 'x', type: 'relation' },
      };
      expect(SchemaValidator.validate(propertySchema, body).errors).toContain(
        "/ must have required property 'has_more'"
      );
    });
  });

  describe('assertValid and cache', () => {
    it('does not throw for a valid body', () => {
      expect(() => SchemaValidator.assertValid(pageGetSchema, page())).not.toThrow();
    });

    it('throws with the schema title, the error count and the JSON paths, and logs the failure', () => {
      expect(() => SchemaValidator.assertValid(pageGetSchema, page({ id: 1 }))).toThrow(
        /Schema validation failed \(GET \/v1\/pages\/\{page_id\} - 200 Page object\), 1 error\(s\)[\s\S]*\/id must be string/
      );
      expect(Logger.error).toHaveBeenCalledOnce();
    });

    it('uses a custom label when it is given', () => {
      expect(() => SchemaValidator.assertValid(pageErrorSchema, {}, 'TC_X')).toThrow(/\(TC_X\)/);
    });

    it('compiles each schema only once', () => {
      expect(SchemaValidator.compile(pageGetSchema)).toBe(SchemaValidator.compile(pageGetSchema));
    });
  });

  // <standalone-start>
  // The tests below use small inline schemas (no JSON files), so every branch of
  // SchemaValidator.ts is exercised on its own.
  describe('Standalone · compile and cache', () => {
    it('returns the same validator for the same schema object (cache hit)', () => {
      const schema = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
      expect(SchemaValidator.compile(schema)).toBe(SchemaValidator.compile(schema));
    });

    it('reuses the registered validator when another object has the same $id', () => {
      const base = {
        $id: 'urn:qa:schema-validator:shared-id',
        type: 'object',
        required: ['a'],
        properties: { a: { type: 'string' } },
      };
      const first = SchemaValidator.compile(base);
      // A different object (cache miss) with the same $id must resolve through ajv.getSchema.
      const second = SchemaValidator.compile({ ...base });
      expect(second).toBe(first);
    });

    it('compiles boolean schemas: true accepts anything, false rejects everything', () => {
      expect(SchemaValidator.validate(true, { anything: true })).toEqual({
        valid: true,
        errors: [],
      });
      const res = SchemaValidator.validate(false, { anything: true });
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('boolean schema is false');
    });
  });

  describe('Standalone · validate', () => {
    const schema = {
      type: 'object',
      required: ['a', 'b'],
      properties: { a: { type: 'string' }, b: { type: 'number' } },
    };

    it('returns valid=true and no errors for a matching body', () => {
      expect(SchemaValidator.validate(schema, { a: 'x', b: 1 })).toEqual({
        valid: true,
        errors: [],
      });
    });

    it('returns every mismatch in one run (allErrors) with its JSON path', () => {
      const res = SchemaValidator.validate(schema, { a: 1, b: 'x' });
      expect(res.valid).toBe(false);
      expect(res.errors).toEqual(['/a must be string', '/b must be number']);
    });

    it('uses "/" as the path of a root-level error', () => {
      expect(SchemaValidator.validate(schema, {}).errors).toEqual([
        "/ must have required property 'a'",
        "/ must have required property 'b'",
      ]);
    });
  });

  describe('Standalone · registered formats', () => {
    const formatSchema = (format: string) => ({ type: 'string', format });

    it.each(['11111111-2222-4333-8444-555555555555', 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE'])(
      'accepts the uuid %s',
      (value) => {
        expect(SchemaValidator.validate(formatSchema('uuid'), value).valid).toBe(true);
      }
    );

    it.each(['not-a-uuid', '11111111222243338444555555555555'])('rejects the uuid %s', (value) => {
      const res = SchemaValidator.validate(formatSchema('uuid'), value);
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('must match format "uuid"');
    });

    it.each(['2026-12-06T22:10:00.000Z', '2026-12-06T22:10:00Z', '2026-12-06T22:10:00+01:00'])(
      'accepts the date-time %s',
      (value) => {
        expect(SchemaValidator.validate(formatSchema('date-time'), value).valid).toBe(true);
      }
    );

    it.each([
      ['text that is not a date', 'yesterday'],
      ['a date without time', '2026-12-06'],
      ['a well-formed text with an impossible date', '2026-13-45T00:00:00Z'],
    ])('rejects the date-time: %s', (_label, value) => {
      const res = SchemaValidator.validate(formatSchema('date-time'), value);
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('must match format "date-time"');
    });

    it.each(['https://example.com/a.png', 'mailto:qa@example.com'])(
      'accepts the uri %s',
      (value) => {
        expect(SchemaValidator.validate(formatSchema('uri'), value).valid).toBe(true);
      }
    );

    it('rejects a text that is not a uri (the URL parser throws)', () => {
      const res = SchemaValidator.validate(formatSchema('uri'), 'not-a-valid-url');
      expect(res.valid).toBe(false);
      expect(res.errors.join('\n')).toContain('must match format "uri"');
    });
  });

  describe('Standalone · formatErrors', () => {
    it.each([[null], [undefined]])('returns an empty list when errors is %s', (value) => {
      expect(SchemaValidator.formatErrors(value)).toEqual([]);
    });

    it('falls back to the keyword when Ajv gives no message', () => {
      const errors = [
        { instancePath: '/a', schemaPath: '#/x', keyword: 'custom', params: {} },
      ] as ErrorObject[];
      expect(SchemaValidator.formatErrors(errors)).toEqual(['/a custom']);
    });

    it('uses "/" when the error has no instance path', () => {
      const errors = [
        {
          instancePath: '',
          schemaPath: '#/x',
          keyword: 'type',
          params: {},
          message: 'must be object',
        },
      ] as ErrorObject[];
      expect(SchemaValidator.formatErrors(errors)).toEqual(['/ must be object']);
    });

    it('names the extra property for additionalProperties', () => {
      const schema = {
        type: 'object',
        properties: { name: { type: 'string' } },
        additionalProperties: false,
      };
      expect(SchemaValidator.validate(schema, { name: 'x', extra: 'y' }).errors).toEqual([
        '/ must NOT have additional properties (extra)',
      ]);
    });

    it('adds the allowed values for enum', () => {
      const schema = { type: 'object', properties: { color: { enum: ['red', 'blue'] } } };
      expect(SchemaValidator.validate(schema, { color: 'green' }).errors).toEqual([
        '/color must be equal to one of the allowed values {"allowedValues":["red","blue"]}',
      ]);
    });

    it('adds the expected value for const', () => {
      const schema = { type: 'object', properties: { object: { const: 'page' } } };
      expect(SchemaValidator.validate(schema, { object: 'block' }).errors).toEqual([
        '/object must be equal to constant {"allowedValue":"page"}',
      ]);
    });

    it('does not add extra text for any other keyword', () => {
      const schema = { type: 'object', properties: { n: { type: 'number', minimum: 5 } } };
      expect(SchemaValidator.validate(schema, { n: 1 }).errors).toEqual(['/n must be >= 5']);
    });

    it('hides the "if" error because the real error of then/else is already listed', () => {
      const schema = {
        type: 'object',
        if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
        then: { required: ['x'] },
      };
      expect(SchemaValidator.validate(schema, { kind: 'a' }).errors).toEqual([
        "/ must have required property 'x'",
      ]);
    });
  });

  describe('Standalone · assertValid', () => {
    const strings = { type: 'array', items: { type: 'string' } };
    const messageOf = (fn: () => void): string => {
      try {
        fn();
      } catch (e) {
        return (e as Error).message;
      }
      throw new Error('expected the validation to throw');
    };

    beforeEach(() => {
      vi.restoreAllMocks();
      vi.spyOn(Logger, 'error').mockImplementation(() => undefined);
    });

    it('does not throw nor log for a valid body', () => {
      expect(() => SchemaValidator.assertValid(strings, ['a', 'b'])).not.toThrow();
      expect(Logger.error).not.toHaveBeenCalled();
    });

    it('names the schema by its title', () => {
      const schema = { title: 'QA titled schema', type: 'string' };
      expect(() => SchemaValidator.assertValid(schema, 1)).toThrow(
        /Schema validation failed \(QA titled schema\), 1 error\(s\)\n {2}- \/ must be string/
      );
    });

    it('names the schema by its $id when it has no title', () => {
      const schema = { $id: 'urn:qa:schema-validator:only-id', type: 'string' };
      expect(() => SchemaValidator.assertValid(schema, 1)).toThrow(
        /\(urn:qa:schema-validator:only-id\)/
      );
    });

    it('names the schema "anonymous schema" when it has neither title nor $id', () => {
      expect(() => SchemaValidator.assertValid({ type: 'string' }, 1)).toThrow(
        /\(anonymous schema\)/
      );
    });

    it('names a boolean schema by its value', () => {
      expect(() => SchemaValidator.assertValid(false, {})).toThrow(
        /Schema validation failed \(false\)/
      );
    });

    it('prefers the label over the schema name', () => {
      const schema = { title: 'ignored title', type: 'string' };
      expect(() => SchemaValidator.assertValid(schema, 1, 'TC_LABEL')).toThrow(/\(TC_LABEL\)/);
    });

    it('logs the failure once with the validator prefix', () => {
      expect(() => SchemaValidator.assertValid(strings, [1])).toThrow();
      expect(Logger.error).toHaveBeenCalledOnce();
      expect(vi.mocked(Logger.error).mock.calls[0][0]).toContain(
        '[SchemaValidator] Schema validation failed'
      );
    });

    it('lists up to 10 errors and summarizes the rest', () => {
      const message = messageOf(() =>
        SchemaValidator.assertValid(
          strings,
          Array.from({ length: 12 }, (_, i) => i)
        )
      );
      expect(message).toContain('12 error(s)');
      expect(message.match(/\n {2}- \//g)).toHaveLength(10);
      expect(message).toContain('\n  ... 2 more');
    });

    it('does not add the "more" line when there are exactly 10 errors', () => {
      const message = messageOf(() =>
        SchemaValidator.assertValid(
          strings,
          Array.from({ length: 10 }, (_, i) => i)
        )
      );
      expect(message).toContain('10 error(s)');
      expect(message).not.toContain('more');
    });
  });
  // <standalone-end>

  describe('SchemaValidator · Error Schemas (Zod native)', () => {
    it('rejects an invalid Notion error payload (status as string)', () => {
      const badError = {
        object: 'error',
        status: '400', // Intentional error
        code: 'validation_error',
        message: 'Missing field',
      } as unknown;

      const result = NotionErrorSchema.safeParse(badError);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('status');
      }
    });

    it('accepts a valid Notion error payload', () => {
      const goodError = {
        object: 'error',
        status: 400,
        code: 'validation_error',
        message: 'Missing field',
      };

      const result = NotionErrorSchema.safeParse(goodError);
      expect(result.success).toBe(true);
    });
  });
});
