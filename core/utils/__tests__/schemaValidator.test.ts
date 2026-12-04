import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { SchemaValidator } from '../schemaValidator';

/**
 * Unit tests for SchemaValidator.
 *
 * These tests run in the `unit` project (no network, no Notion token).
 * They cover both the `validate` (returns a result) and `assertValid`
 * (throws on failure) code paths, including edge cases.
 */

const PersonSchema = z.object({
  name: z.string().min(1),
  age: z.number().int().nonnegative(),
  email: z.string().email().optional(),
});

const LooseSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
  })
  .passthrough();

describe('SchemaValidator · validate()', { tags: ['unit'] }, () => {
  it('returns success: true and parsed data for a valid object', () => {
    const data = { name: 'Ada', age: 36 };
    const result = SchemaValidator.validate(PersonSchema, data);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(data);
    expect(result.error).toBeUndefined();
  });

  it('accepts an optional field when present', () => {
    const data = { name: 'Grace', age: 45, email: 'grace@example.com' };
    const result = SchemaValidator.validate(PersonSchema, data);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(data);
  });

  it('returns success: false and a JSON error when a field has the wrong type', () => {
    const data = { name: 'Ada', age: 'thirty-six' };
    const result = SchemaValidator.validate(PersonSchema, data);

    expect(result.success).toBe(false);
    expect(result.data).toBeUndefined();
    expect(typeof result.error).toBe('string');
    // The error is a JSON array of Zod issues
    const issues = JSON.parse(result.error!);
    expect(Array.isArray(issues)).toBe(true);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].path).toContain('age');
  });

  it('returns success: false when a required field is missing', () => {
    const result = SchemaValidator.validate(PersonSchema, { name: 'Ada' });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    const issues = JSON.parse(result.error!);
    expect(issues.some((i: { path: string[] }) => i.path.includes('age'))).toBe(true);
  });

  it('returns success: false for null input', () => {
    const result = SchemaValidator.validate(PersonSchema, null);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns success: false for undefined input', () => {
    const result = SchemaValidator.validate(PersonSchema, undefined);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('returns success: false for an array when an object is expected', () => {
    const result = SchemaValidator.validate(PersonSchema, []);

    expect(result.success).toBe(false);
  });

  it('preserves extra fields when the schema uses .passthrough()', () => {
    const data = {
      id: '123e4567-e89b-42d3-a456-426614174000',
      name: 'x',
      extra: 'kept',
    };
    const result = SchemaValidator.validate(LooseSchema, data);

    expect(result.success).toBe(true);
    expect(result.data).toEqual(data);
    expect(result.data?.extra).toBe('kept');
  });
});

describe('SchemaValidator · assertValid()', { tags: ['unit'] }, () => {
  it('returns the parsed value for a valid object', () => {
    const data = { name: 'Ada', age: 36 };
    const out = SchemaValidator.assertValid(PersonSchema, data);

    expect(out).toEqual(data);
  });

  it('throws an Error with a useful message for an invalid object', () => {
    const data = { name: '', age: -1 };

    expect(() => SchemaValidator.assertValid(PersonSchema, data)).toThrowError(
      /Schema validation failed/
    );
  });

  it('includes the Zod issues in the thrown error message', () => {
    try {
      SchemaValidator.assertValid(PersonSchema, { name: 'x', age: 'bad' });
      // If we reach this line, the test should fail
      expect.unreachable('assertValid should have thrown');
    } catch (e) {
      const msg = (e as Error).message;
      expect(msg).toMatch(/Schema validation failed/);
      expect(msg).toContain('age');
    }
  });

  it('throws for null input', () => {
    expect(() => SchemaValidator.assertValid(PersonSchema, null)).toThrowError(
      /Schema validation failed/
    );
  });

  it('throws for undefined input', () => {
    expect(() => SchemaValidator.assertValid(PersonSchema, undefined)).toThrowError(
      /Schema validation failed/
    );
  });

  it('preserves extra fields with .passthrough()', () => {
    const data = {
      id: '123e4567-e89b-42d3-a456-426614174000',
      name: 'x',
      extra: 'kept',
    };
    const out = SchemaValidator.assertValid(LooseSchema, data);

    expect(out).toEqual(data);
    expect(out.extra).toBe('kept');
  });
});
