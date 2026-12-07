// main/api/resources/schemas/usersSchemas.ts
import { z } from 'zod';
import { NotionErrorSchema, UUIDv4Regex } from './notionSchemas';

export { NotionErrorSchema, UUIDv4Regex };

export const CompactHex32Regex = /^[0-9a-f]{32}$/i;

/**
 * Zod Schema for Notion Person and Bot User objects (Notion-Version: 2025-09-03).
 * Enforces envelope fields, canonical UUIDv4 format, URL/nullability on avatar_url,
 * and discriminated consistency between `type` and nested `person` / `bot` payloads.
 */
export const UserObjectSchema = z
  .object({
    object: z.literal('user'),
    id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
    type: z.enum(['person', 'bot']),
    name: z.string().nullable().optional(),
    avatar_url: z.string().url().nullable().optional(),
    person: z
      .object({
        email: z.string().email().optional(),
      })
      .optional(),
    bot: z
      .object({
        owner: z
          .object({
            type: z.enum(['workspace', 'user']),
            workspace: z.boolean().optional(),
            user: z.record(z.string(), z.unknown()).optional(),
          })
          .optional(),
        workspace_name: z.string().nullable().optional(),
        workspace_id: z.string().min(1).optional(),
        workspace_limits: z
          .object({
            max_file_upload_size_in_bytes: z.number().int().positive(),
          })
          .optional(),
      })
      .optional(),
    request_id: z.string().regex(UUIDv4Regex).optional(),
  })
  .superRefine((user, ctx) => {
    if (user.type === 'person') {
      if (user.person === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['person'],
          message: 'Expected "person" payload object when user.type is "person"',
        });
      }
      if (user.bot !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['bot'],
          message: 'Unexpected "bot" payload object when user.type is "person"',
        });
      }
    } else if (user.type === 'bot') {
      if (user.bot === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['bot'],
          message: 'Expected "bot" payload object when user.type is "bot"',
        });
      }
      if (user.person !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['person'],
          message: 'Unexpected "person" payload object when user.type is "bot"',
        });
      }
    }
  });

/**
 * Zod Schema for Paginated Workspace User Directory responses (GET /v1/users).
 */
export const PaginatedUsersListSchema = z
  .object({
    object: z.literal('list'),
    results: z.array(UserObjectSchema),
    next_cursor: z.string().nullable(),
    has_more: z.boolean(),
    type: z.literal('user'),
    user: z.record(z.string(), z.unknown()).optional(),
    request_id: z.string().regex(UUIDv4Regex).optional(),
  })
  .superRefine((list, ctx) => {
    if (list.has_more && (!list.next_cursor || list.next_cursor.trim().length === 0)) {
      ctx.addIssue({
        code: 'custom',
        path: ['next_cursor'],
        message: 'Expected non-empty next_cursor string when has_more is true',
      });
    }
    if (!list.has_more && list.next_cursor !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['next_cursor'],
        message: 'Expected next_cursor to be null when has_more is false',
      });
    }
  });

export type UserObject = z.infer<typeof UserObjectSchema>;
export type PaginatedUsersList = z.infer<typeof PaginatedUsersListSchema>;
export type NotionError = z.infer<typeof NotionErrorSchema>;
