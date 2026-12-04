export const ENV_MAP: Record<string, string> = {
  notionToken: 'NOTION_TOKEN',
  notionVersion: 'NOTION_VERSION',
};

export const ROOT_PAGE_ENV_NAMES = [
  'NOTION_ROOT_PAGE_ID',
  'NOTION_PAGE_ID',
  'PARENT_PAGE_ID',
] as const;

export const DATA_SOURCES_SLA_MS = Number(process.env.DATA_SOURCES_SLA_MS) || 5000;
export const CASE_TIMEOUT_MS = 120_000;

/** Maximum value accepted by page_size on query. */
export const MAX_PAGE_SIZE = 100;

/** Sample property set used when creating a throwaway database for query tests. */
export const SAMPLE_PROPERTIES = {
  Name: { title: {} },
  Count: { number: {} },
  Tags: { multi_select: { options: [{ name: 'A' }, { name: 'B' }] } },
} as const;
