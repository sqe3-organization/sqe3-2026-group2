// core/utils/__tests__/schemaValidator.soft.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { SchemaValidator } from '../schemaValidator.js';

const SampleObjectSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  count: z.number().int().nonnegative(),
});

describe('SchemaValidator', { tags: ['unit'] }, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('UNIT_SV_001 - validate() returns parsed data on valid input', () => {
    const input = { id: '550e8400-e29b-41d4-a716-446655440000', title: 'DB', count: 3 };
    const result = SchemaValidator.validate(SampleObjectSchema, input);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(input);
    expect(result.error).toBeUndefined();
  });

  it('UNIT_SV_002 - validate() returns serialized issues on invalid input', () => {
    const result = SchemaValidator.validate(SampleObjectSchema, {
      id: 'not-a-uuid',
      title: '',
      count: -1,
    });

    expect(result.success).toBe(false);
    expect(result.data).toBeUndefined();
    expect(result.error).toContain('Invalid UUID');
  });

  it('UNIT_SV_003 - assertValid() returns parsed data when valid and throws when invalid', () => {
    const valid = { id: '550e8400-e29b-41d4-a716-446655440000', title: 'Valid', count: 0 };
    expect(SchemaValidator.assertValid(SampleObjectSchema, valid)).toEqual(valid);

    expect(() => SchemaValidator.assertValid(SampleObjectSchema, { title: '' })).toThrow(
      /Schema validation failed/
    );
  });

  it('UNIT_SV_004 - issues() returns empty array when valid and formatted path messages when invalid', () => {
    const valid = { id: '550e8400-e29b-41d4-a716-446655440000', title: 'OK', count: 1 };
    expect(SchemaValidator.issues(SampleObjectSchema, valid)).toEqual([]);

    const nestedIssues = SchemaValidator.issues(SampleObjectSchema, {
      id: 'bad',
      title: '',
      count: -2,
    });
    expect(nestedIssues.length).toBe(3);
    expect(nestedIssues.some((msg) => msg.startsWith('id:'))).toBe(true);
    expect(nestedIssues.some((msg) => msg.startsWith('title:'))).toBe(true);
    expect(nestedIssues.some((msg) => msg.startsWith('count:'))).toBe(true);

    const rootIssues = SchemaValidator.issues(z.string(), 123);
    expect(rootIssues[0]).toMatch(/^\(root\): /);
  });

  it('UNIT_SV_005 - assertValidSoft() returns parsed data without calling expect.soft on valid payload', () => {
    const softSpy = vi.spyOn(expect, 'soft');
    const valid = { id: '550e8400-e29b-41d4-a716-446655440000', title: 'Soft OK', count: 5 };

    const result = SchemaValidator.assertValidSoft(SampleObjectSchema, valid, 'db');

    expect(result.success).toBe(true);
    expect(result.data).toEqual(valid);
    expect(softSpy).not.toHaveBeenCalled();
  });

  it('UNIT_SV_006 - assertValidSoft() records one expect.soft per violated field and uses default label', () => {
    const recordedMessages: string[] = [];
    const softStub = vi.spyOn(expect, 'soft').mockImplementation(((_val: unknown, msg?: string) => {
      if (msg) recordedMessages.push(msg);
      return { toBe: vi.fn() } as unknown as ReturnType<typeof expect.soft>;
    }) as typeof expect.soft);

    const result = SchemaValidator.assertValidSoft(SampleObjectSchema, {
      id: 'bad',
      title: '',
      count: -1,
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(softStub).toHaveBeenCalledTimes(3);
    expect(recordedMessages.every((m) => m.startsWith('Schema violation in response -> '))).toBe(
      true
    );

    recordedMessages.length = 0;
    SchemaValidator.assertValidSoft(z.string(), 42, 'rootValue');
    expect(recordedMessages[0]).toContain('Schema violation in rootValue -> (root):');
  });
});
