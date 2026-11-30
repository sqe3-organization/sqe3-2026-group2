// main/api/resources/schemas/databasesSchemas.ts
import { z } from 'zod';
import { NotionErrorSchema, PaginatedListSchema, UUIDv4Regex } from './notionSchemas';

export { NotionErrorSchema, PaginatedListSchema, UUIDv4Regex };

export const CompactHex32Regex = /^[0-9a-f]{32}$/i;

/**
 * Zod v4 schema for Notion Database parent references (Notion-Version: 2025-09-03).
 */
export const DatabaseParentSchema = z
  .object({
    type: z.enum(['page_id', 'workspace', 'block_id', 'database_id', 'data_source_id']),
    page_id: z.string().regex(UUIDv4Regex).optional(),
    block_id: z.string().regex(UUIDv4Regex).optional(),
    database_id: z.string().regex(UUIDv4Regex).optional(),
    data_source_id: z.string().regex(UUIDv4Regex).optional(),
    workspace: z.boolean().optional(),
  })
  .passthrough();

/**
 * Zod v4 schema for Notion Database container objects (Notion-Version: 2025-09-03).
 * Both `properties` and `data_sources` are optional because 2025-09-03 decouples
 * container metadata from tabular data source schemas.
 */
export const DatabaseObjectSchema = z
  .object({
    object: z.literal('database'),
    id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
    title: z.array(z.record(z.string(), z.unknown())),
    description: z.array(z.record(z.string(), z.unknown())).optional(),
    parent: DatabaseParentSchema,
    created_time: z.string().min(1),
    last_edited_time: z.string().min(1),
    archived: z.boolean(),
    in_trash: z.boolean(),
    is_inline: z.boolean().optional(),
    url: z.string().url().optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
    data_sources: z.array(z.record(z.string(), z.unknown())).optional(),
    icon: z.record(z.string(), z.unknown()).nullable().optional(),
    cover: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .passthrough();

/**
 * Zod v4 schema for Notion Search API paginated list responses (POST /v1/search).
 */
export const SearchListSchema = z
  .object({
    object: z.literal('list'),
    results: z.array(z.record(z.string(), z.unknown())),
    next_cursor: z.string().nullable(),
    has_more: z.boolean(),
    type: z.string().optional(),
    page_or_database: z.record(z.string(), z.unknown()).optional(),
    page_or_data_source: z.record(z.string(), z.unknown()).optional(),
    request_id: z.string().optional(),
  })
  .passthrough();

export type DatabaseObject = z.infer<typeof DatabaseObjectSchema>;
export type SearchList = z.infer<typeof SearchListSchema>;
