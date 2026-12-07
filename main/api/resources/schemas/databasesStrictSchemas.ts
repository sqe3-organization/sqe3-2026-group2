// main/api/resources/schemas/databasesStrictSchemas.ts
import { z } from 'zod';
import { UUIDv4Regex } from './notionSchemas';

const IsoDateTimeRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

export const StrictIsoDateTimeSchema = z
  .string()
  .regex(IsoDateTimeRegex, 'Expected ISO-8601 date-time string')
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Expected parseable ISO-8601 timestamp');

export const NOTION_COLORS = [
  'default',
  'gray',
  'brown',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'pink',
  'red',
  'default_background',
  'gray_background',
  'brown_background',
  'orange_background',
  'yellow_background',
  'green_background',
  'blue_background',
  'purple_background',
  'pink_background',
  'red_background',
] as const;

export const StrictAnnotationsSchema = z.object({
  bold: z.boolean(),
  italic: z.boolean(),
  strikethrough: z.boolean(),
  underline: z.boolean(),
  code: z.boolean(),
  color: z.enum(NOTION_COLORS),
});

export const StrictRichTextItemSchema = z
  .object({
    type: z.enum(['text', 'mention', 'equation']),
    plain_text: z.string(),
    href: z.string().nullable().optional(),
    annotations: StrictAnnotationsSchema.optional(),
    text: z
      .object({
        content: z.string().max(2000),
        link: z.object({ url: z.string().url() }).nullable().optional(),
      })
      .optional(),
    mention: z.record(z.string(), z.unknown()).optional(),
    equation: z.object({ expression: z.string() }).optional(),
  })
  .superRefine((item, ctx) => {
    if (item[item.type] === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: [item.type],
        message: `Missing payload object "${item.type}" matching rich_text type`,
      });
    }
  });

export const StrictUserRefSchema = z.object({
  object: z.literal('user'),
  id: z.string().regex(UUIDv4Regex, 'Expected canonical UUIDv4 for user reference'),
});

export const StrictParentSchema = z
  .object({
    type: z.enum(['page_id', 'block_id', 'database_id', 'data_source_id', 'workspace']),
    page_id: z.string().regex(UUIDv4Regex).optional(),
    block_id: z.string().regex(UUIDv4Regex).optional(),
    database_id: z.string().regex(UUIDv4Regex).optional(),
    data_source_id: z.string().regex(UUIDv4Regex).optional(),
    workspace: z.boolean().optional(),
  })
  .superRefine((parent, ctx) => {
    if (parent.type === 'workspace') {
      if (parent.workspace !== true) {
        ctx.addIssue({
          code: 'custom',
          path: ['workspace'],
          message: 'Expected workspace: true when parent.type is "workspace"',
        });
      }
      return;
    }

    if (!parent[parent.type]) {
      ctx.addIssue({
        code: 'custom',
        path: [parent.type],
        message: `Expected "${parent.type}" UUID when parent.type is "${parent.type}"`,
      });
    }
  });

export const StrictIconSchema = z
  .object({
    type: z.enum(['emoji', 'external', 'file', 'custom_emoji']),
    emoji: z.string().min(1).optional(),
    external: z.object({ url: z.string().url() }).optional(),
    file: z.object({ url: z.string().url(), expiry_time: StrictIsoDateTimeSchema }).optional(),
    custom_emoji: z
      .object({ id: z.string().regex(UUIDv4Regex), name: z.string(), url: z.string().url() })
      .optional(),
  })
  .superRefine((icon, ctx) => {
    if (!icon[icon.type]) {
      ctx.addIssue({
        code: 'custom',
        path: [icon.type],
        message: `Missing icon payload "${icon.type}"`,
      });
    }
  });

export const StrictCoverSchema = z
  .object({
    type: z.enum(['external', 'file']),
    external: z.object({ url: z.string().url() }).optional(),
    file: z.object({ url: z.string().url(), expiry_time: StrictIsoDateTimeSchema }).optional(),
  })
  .superRefine((cover, ctx) => {
    if (!cover[cover.type]) {
      ctx.addIssue({
        code: 'custom',
        path: [cover.type],
        message: `Missing cover payload "${cover.type}"`,
      });
    }
  });

export const StrictDataSourceRefSchema = z.object({
  id: z.string().regex(UUIDv4Regex),
  name: z.string(),
});

/**
 * Strict Notion Database container schema aligned with Notion-Version 2025-09-03.
 */
export const StrictDatabaseObjectSchema = z.object({
  object: z.literal('database'),
  id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
  title: z.array(StrictRichTextItemSchema),
  description: z.array(StrictRichTextItemSchema).optional(),
  parent: StrictParentSchema,
  created_time: StrictIsoDateTimeSchema,
  last_edited_time: StrictIsoDateTimeSchema,
  created_by: StrictUserRefSchema.optional(),
  last_edited_by: StrictUserRefSchema.optional(),
  archived: z.boolean().optional(),
  in_trash: z.boolean(),
  is_inline: z.boolean(),
  url: z.string().url(),
  public_url: z.string().url().nullable().optional(),
  icon: StrictIconSchema.nullable().optional(),
  cover: StrictCoverSchema.nullable().optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
  data_sources: z.array(StrictDataSourceRefSchema).min(1).optional(),
  request_id: z.string().regex(UUIDv4Regex).optional(),
});

export const StrictQueryRowItemSchema = z
  .object({
    object: z.enum(['page', 'data_source']),
    id: z.string().regex(UUIDv4Regex),
    created_time: StrictIsoDateTimeSchema,
    last_edited_time: StrictIsoDateTimeSchema,
    in_trash: z.boolean().optional(),
    archived: z.boolean().optional(),
    parent: StrictParentSchema.optional(),
    url: z.string().url().optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export const StrictDatabaseQueryListSchema = z.object({
  object: z.literal('list'),
  results: z.array(StrictQueryRowItemSchema),
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
  type: z.enum(['page_or_data_source', 'page_or_database']).optional(),
  page_or_data_source: z.record(z.string(), z.unknown()).optional(),
  request_id: z.string().regex(UUIDv4Regex).optional(),
});

export const StrictSearchResultItemSchema = z
  .object({
    object: z.enum(['page', 'data_source', 'database']),
    id: z.string().regex(UUIDv4Regex),
    created_time: StrictIsoDateTimeSchema,
    last_edited_time: StrictIsoDateTimeSchema,
    parent: StrictParentSchema,
    in_trash: z.boolean().optional(),
    archived: z.boolean().optional(),
    url: z.string().url().optional(),
  })
  .passthrough();

export const StrictSearchListSchema = z.object({
  object: z.literal('list'),
  results: z.array(StrictSearchResultItemSchema),
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
  type: z.enum(['page_or_data_source', 'page_or_database']).optional(),
  page_or_data_source: z.record(z.string(), z.unknown()).optional(),
  page_or_database: z.record(z.string(), z.unknown()).optional(),
  request_id: z.string().regex(UUIDv4Regex).optional(),
});

export const DATABASES_ERROR_CODES_BY_STATUS = {
  400: [
    'invalid_json',
    'invalid_request_url',
    'invalid_request',
    'missing_version',
    'validation_error',
  ],
  401: ['unauthorized'],
  403: ['restricted_resource'],
  404: ['object_not_found'],
  409: ['conflict_error'],
  422: ['validation_error', 'invalid_request'],
  429: ['rate_limited'],
  500: ['internal_server_error'],
  503: ['service_unavailable'],
  504: ['gateway_timeout'],
} as const;

export type DocumentedDatabaseErrorStatus = keyof typeof DATABASES_ERROR_CODES_BY_STATUS;

export function notionDatabaseErrorSchemaFor<S extends DocumentedDatabaseErrorStatus>(status: S) {
  const allowedCodes = DATABASES_ERROR_CODES_BY_STATUS[status];
  return z.object({
    object: z.literal('error'),
    status: z.literal(status),
    code: z.enum(allowedCodes as unknown as [string, ...string[]]),
    message: z.string().min(1),
    request_id: z.string().regex(UUIDv4Regex).optional(),
  });
}

export type StrictDatabaseObject = z.infer<typeof StrictDatabaseObjectSchema>;
export type StrictDatabaseQueryList = z.infer<typeof StrictDatabaseQueryListSchema>;
export type StrictSearchList = z.infer<typeof StrictSearchListSchema>;
