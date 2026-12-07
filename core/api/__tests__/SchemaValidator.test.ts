// core/api/__tests__/SchemaValidator.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SchemaValidator } from '../SchemaValidator';
import { Logger } from '../../utils/logger';
import pageGetSchema from '../../../main/api/resources/schemas/pages/pages_get_schema.json';
import pagePostSchema from '../../../main/api/resources/schemas/pages/pages_post_schema.json';
import pagePatchSchema from '../../../main/api/resources/schemas/pages/pages_patch_schema.json';
import pageErrorSchema from '../../../main/api/resources/schemas/pages/pages_negative_schema.json';
import propertySchema from '../../../main/api/resources/schemas/pages/pages_property_schema.json';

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

    it('also works with an inline schema without $id', () => {
      const schema = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
      expect(SchemaValidator.validate(schema, { a: 'x' }).valid).toBe(true);
      expect(SchemaValidator.validate(schema, { a: 1 }).errors).toEqual(['/a must be string']);
    });
  });
});
