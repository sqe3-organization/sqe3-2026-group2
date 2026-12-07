// core/api/SchemaValidator.ts
import Ajv2020, { type AnySchema, type ErrorObject, type ValidateFunction } from 'ajv/dist/2020';
import { Logger } from '../utils/logger';

/**
 * JSON Schema validator of the framework, based on Ajv (JSON Schema draft 2020-12).
 *
 * The contracts live as plain JSON files in main/api/resources/schemas/<module>/, so the same
 * schema can be used by Vitest, Postman/Newman or any other JSON Schema tool.
 *
 *  - allErrors     -> every mismatch of a response is reported in one run, not only the first one
 *  - discriminator -> parent.type and object pick the right branch of a oneOf, giving short errors
 *  - formats       -> uuid, date-time and uri are registered below (no extra dependency needed)
 *  - cache         -> each schema is compiled once and reused by every test of the run
 */
export interface SchemaValidationResult {
  valid: boolean;
  errors: string[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i;

function isUri(value: string): boolean {
  try {
    return Boolean(new URL(value).protocol);
  } catch {
    return false;
  }
}

function createAjv(): Ajv2020 {
  const ajv = new Ajv2020({
    allErrors: true,
    discriminator: true,
    strict: true,
    allowUnionTypes: true,
    // `if` blocks inside the Notion contracts check one property only, so they do not repeat `type`
    strictRequired: false,
    strictTypes: false,
  });
  ajv.addFormat('uuid', UUID_RE);
  ajv.addFormat('date-time', {
    type: 'string',
    validate: (s: string) => DATE_TIME_RE.test(s) && !Number.isNaN(Date.parse(s)),
  });
  ajv.addFormat('uri', { type: 'string', validate: isUri });
  return ajv;
}

export class SchemaValidator {
  private static ajv: Ajv2020 = createAjv();
  private static cache = new WeakMap<object, ValidateFunction>();
  private static readonly MAX_ERRORS_IN_MESSAGE = 10;

  /** Returns the compiled validator of a schema, compiling it only the first time. */
  static compile(schema: AnySchema): ValidateFunction {
    if (typeof schema === 'boolean') return this.ajv.compile(schema);

    const cached = this.cache.get(schema);
    if (cached) return cached;

    const id = (schema as { $id?: string }).$id;
    const fn = (id && this.ajv.getSchema(id)) || this.ajv.compile(schema);
    this.cache.set(schema, fn);
    return fn;
  }

  /** Validates data against a schema and returns every error as a readable line. */
  static validate(schema: AnySchema, data: unknown): SchemaValidationResult {
    const fn = this.compile(schema);
    const valid = fn(data) as boolean;
    return { valid, errors: valid ? [] : this.formatErrors(fn.errors) };
  }

  /**
   * Throws when the data does not match the schema. The message lists the JSON path of each
   * error (for example `/parent/page_id must match format "uuid"`), so it can be read in the
   * Vitest output and in the HTML report.
   */
  static assertValid(schema: AnySchema, data: unknown, label?: string): void {
    const { valid, errors } = this.validate(schema, data);
    if (valid) return;

    const name = label ?? this.schemaName(schema);
    const shown = errors.slice(0, this.MAX_ERRORS_IN_MESSAGE);
    const more = errors.length > shown.length ? `\n  ... ${errors.length - shown.length} more` : '';
    const message = `Schema validation failed (${name}), ${errors.length} error(s)\n  - ${shown.join('\n  - ')}${more}`;
    Logger.error('[SchemaValidator] ' + message);
    throw new Error(message);
  }

  /** Turns Ajv errors into lines such as `/properties/Count/number must be number,null`. */
  static formatErrors(errors?: ErrorObject[] | null): string[] {
    if (!errors) return [];
    return errors
      .filter((e) => e.keyword !== 'if') // the real error of an if/then is already in the list
      .map((e) => {
        const path = e.instancePath || '/';
        const extra =
          e.keyword === 'additionalProperties'
            ? ` (${(e.params as { additionalProperty: string }).additionalProperty})`
            : e.keyword === 'enum' || e.keyword === 'const'
              ? ` ${JSON.stringify(e.params)}`
              : '';
        return `${path} ${e.message ?? e.keyword}${extra}`;
      });
  }

  private static schemaName(schema: AnySchema): string {
    if (typeof schema === 'boolean') return String(schema);
    const s = schema as { title?: string; $id?: string };
    return s.title ?? s.$id ?? 'anonymous schema';
  }
}
