import { z } from 'zod';
import { UUIDv4Regex } from '../../../../core/utils/assertions';

/**
 * Zod schemas for the Data Sources module (Notion-Version: 2025-09-03).
 *
 * A data source is the queryable schema behind a database. Endpoints:
 *   POST   /v1/data_sources              -> create
 *   GET    /v1/data_sources/{id}         -> get
 *   PATCH  /v1/data_sources/{id}         -> update (title, properties)
 *   POST   /v1/data_sources/{id}/query   -> query rows
 */

export const DataSourceParentSchema = z.union([
  z.object({ type: z.literal('page_id'), page_id: z.string().regex(UUIDv4Regex) }),
  z.object({ type: z.literal('database_id'), database_id: z.string().regex(UUIDv4Regex) }),
]);

export const DataSourceObjectSchema = z
  .object({
    object: z.literal('data_source'),
    id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
    created_time: z.string().min(1),
    last_edited_time: z.string().min(1),
    title: z.array(z.record(z.string(), z.unknown())),
    description: z.array(z.record(z.string(), z.unknown())).optional(),
    icon: z.record(z.string(), z.unknown()).nullable().optional(),
    cover: z.record(z.string(), z.unknown()).nullable().optional(),
    properties: z.record(z.string(), z.unknown()),
    parent: z.record(z.string(), z.unknown()),
    url: z.string().url().optional(),
    public_url: z.string().nullable().optional(),
    archived: z.boolean().optional(),
    in_trash: z.boolean().optional(),
    request_id: z.string().optional(),
  })
  .passthrough();

export const PaginatedQuerySchema = z.object({
  object: z.literal('list'),
  results: z.array(z.record(z.string(), z.unknown())),
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
  type: z.string().optional(),
  page_or_data_source: z.record(z.string(), z.unknown()).optional(),
  request_id: z.string().optional(),
});

export type DataSourceObject = z.infer<typeof DataSourceObjectSchema>;
export type PaginatedQuery = z.infer<typeof PaginatedQuerySchema>;
