import { z } from 'zod';
import { UUIDv4Regex } from '../../../../core/utils/assertions';

/**
 * Zod schemas for the Comments module (Notion-Version: 2025-09-03).
 *
 * Notion comments are flat: a comment can live on a page or on a block, and
 * "replies" are comments whose parent is another comment's discussion.
 * The public API exposes:
 *   POST /v1/comments            -> create
 *   GET  /v1/comments?block_id=  -> list
 *   GET  /v1/comments/{id}       -> retrieve
 *
 * There is no DELETE endpoint; cleanup happens by trashing the parent page.
 */

/** Rich text item as produced by Notion in a comment body. */
export const RichTextItemSchema = z
  .object({
    type: z.string().min(1),
    plain_text: z.string(),
    href: z.string().nullable().optional(),
    annotations: z
      .object({
        bold: z.boolean(),
        italic: z.boolean(),
        strikethrough: z.boolean(),
        underline: z.boolean(),
        code: z.boolean(),
        color: z.string().min(1),
      })
      .optional(),
  })
  .passthrough();

/** Parent of a comment: either a page or a block (for inline discussions). */
export const CommentParentSchema = z.union([
  z.object({ type: z.literal('page_id'), page_id: z.string().regex(UUIDv4Regex) }),
  z.object({ type: z.literal('block_id'), block_id: z.string().regex(UUIDv4Regex) }),
]);

/** Single comment object. */
export const CommentObjectSchema = z
  .object({
    object: z.literal('comment'),
    id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
    parent_id: z.string().regex(UUIDv4Regex).optional(),
    discussion_id: z.string().regex(UUIDv4Regex),
    created_time: z.string().min(1),
    last_edited_time: z.string().min(1),
    created_by: z.object({
      object: z.literal('user'),
      id: z.string().regex(UUIDv4Regex),
    }),
    rich_text: z.array(RichTextItemSchema),
  })
  .passthrough();

/** Paginated list envelope returned by GET /v1/comments. */
export const PaginatedCommentsSchema = z.object({
  object: z.literal('list'),
  results: z.array(CommentObjectSchema),
  next_cursor: z.string().nullable(),
  has_more: z.boolean(),
  type: z.literal('comment').optional(),
  comment: z.record(z.string(), z.unknown()).optional(),
  request_id: z.string().optional(),
});

export type CommentObject = z.infer<typeof CommentObjectSchema>;
export type PaginatedComments = z.infer<typeof PaginatedCommentsSchema>;
