export const ENV_MAP: Record<string, string> = {
  notionToken: 'NOTION_TOKEN',
  notionVersion: 'NOTION_VERSION',
};

export const ROOT_PAGE_ENV_NAMES = [
  'NOTION_ROOT_PAGE_ID',
  'NOTION_PAGE_ID',
  'PARENT_PAGE_ID',
] as const;

export const FILE_UPLOADS_SLA_MS = Number(process.env.FILE_UPLOADS_SLA_MS) || 5000;
export const CASE_TIMEOUT_MS = 120_000;

/** Notion's hard limit for filename length (bytes, not characters). */
export const MAX_FILENAME_BYTES = 900;

/** Files ≤ 20 MiB go through single_part. */
export const MAX_SINGLE_PART_BYTES = 20 * 1024 * 1024;

/** Supported MIME types used in tests (subset from the Notion guide). */
export const VALID_CONTENT_TYPES = {
  txt: 'text/plain',
  pdf: 'application/pdf',
  png: 'image/png',
} as const;
