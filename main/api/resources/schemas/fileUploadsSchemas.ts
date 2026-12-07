import { z } from 'zod';
import { UUIDv4Regex } from '../../../../core/utils/assertions';

/**
 * Zod schemas for the File Uploads module (Notion-Version: 2025-09-03).
 *
 * Lifecycle: create (pending) → send (uploaded) → attach to page/block.
 * There is no delete endpoint; file uploads expire if never attached.
 */

export const FileUploadStatusSchema = z.enum(['pending', 'uploaded', 'expired', 'failed']);

export const FileUploadObjectSchema = z
  .object({
    object: z.literal('file_upload'),
    id: z.string().regex(UUIDv4Regex, 'Expected canonical 36-char hyphenated UUIDv4'),
    created_time: z.string().min(1),
    status: FileUploadStatusSchema,
    filename: z.string().nullable().optional(),
    content_type: z.string().nullable().optional(),
    content_length: z.number().int().nullable().optional(),
    upload_url: z.string().url().optional(),
    complete_url: z.string().url().optional(),
    expiry_time: z.string().nullable().optional(),
  })
  .passthrough();

export type FileUploadObject = z.infer<typeof FileUploadObjectSchema>;
