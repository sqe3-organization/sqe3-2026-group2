// core/utils/schemaValidator.ts
import { expect } from 'vitest';
import { z } from 'zod';

export class SchemaValidator {
  static validate<T>(
    schema: z.ZodSchema<T>,
    data: unknown
  ): { success: boolean; data?: T; error?: string } {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    }
    return { success: false, error: JSON.stringify(result.error.issues) };
  }

  static assertValid<T>(schema: z.ZodSchema<T>, data: unknown): T {
    const result = schema.safeParse(data);
    if (!result.success) {
      throw new Error(`Schema validation failed: ${JSON.stringify(result.error.issues)}`);
    }
    return result.data;
  }

  /**
   * Returns human-readable `path: message` entries for every schema violation.
   */
  static issues(schema: z.ZodType, data: unknown): string[] {
    const result = schema.safeParse(data);
    if (result.success) {
      return [];
    }
    return result.error.issues.map(
      (issue) => `${issue.path.length ? issue.path.join('.') : '(root)'}: ${issue.message}`
    );
  }

  /**
   * Soft schema assertion: records one `expect.soft` failure per violated path
   * without aborting the test so all contract mismatches surface in a single run.
   */
  static assertValidSoft<T>(
    schema: z.ZodSchema<T>,
    data: unknown,
    label = 'response'
  ): { success: boolean; data?: T; error?: string } {
    const result = schema.safeParse(data);
    if (result.success) {
      return { success: true, data: result.data };
    }

    for (const issue of result.error.issues) {
      const pathStr = issue.path.length ? issue.path.join('.') : '(root)';
      expect.soft(false, `Schema violation in ${label} -> ${pathStr}: ${issue.message}`).toBe(true);
    }

    return { success: false, error: JSON.stringify(result.error.issues) };
  }
}
