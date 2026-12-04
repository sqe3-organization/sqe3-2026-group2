/**
 * Constants and environment lookups for the Comments module.
 *
 * Mirrors the shape of the Pages module so that both suites feel the same
 * to anyone reading them side by side.
 */

/** Environment variable names used by the Comments suite. */
export const ENV_MAP: Record<string, string> = {
  notionToken: 'NOTION_TOKEN',
  notionVersion: 'NOTION_VERSION',
};

/**
 * Notion does not expose a way to create a root page, so the suite needs a
 * page shared with the integration. We accept any of the three names used by
 * the other modules; the first non-empty one wins.
 */
export const ROOT_PAGE_ENV_NAMES = [
  'NOTION_ROOT_PAGE_ID',
  'NOTION_PAGE_ID',
  'PARENT_PAGE_ID',
] as const;

/** Response time limit per request, configurable through COMMENTS_SLA_MS. */
export const COMMENTS_SLA_MS = Number(process.env.COMMENTS_SLA_MS) || 5000;

/** Per-case timeout for slow Notion writes. */
export const CASE_TIMEOUT_MS = 120_000;

/** Notion's maximum length for a single rich_text item's plain text. */
export const MAX_RICH_TEXT_LENGTH = 2000;

/** Maximum value accepted by page_size on list endpoints. */
export const MAX_PAGE_SIZE = 100;
