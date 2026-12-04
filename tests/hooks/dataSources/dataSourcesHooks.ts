import { AxiosResponse } from 'axios';
import {
  DataSourcesAPI,
  DataSourceRequestOptions,
} from '../../../main/api/endpoints/dataSourcesAPI';
import { PagesAPI } from '../../../main/api/endpoints/pagesAPI';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import {
  assertCommonHeadersAndSla,
  assertNotionErrorContract,
} from '../../../core/utils/assertions';
import {
  DataSourceObjectSchema,
  PaginatedQuerySchema,
} from '../../../main/api/resources/schemas/dataSourcesSchemas';
import {
  CASE_TIMEOUT_MS,
  DATA_SOURCES_SLA_MS,
  ENV_MAP,
  ROOT_PAGE_ENV_NAMES,
  SAMPLE_PROPERTIES,
} from './dataSourcesConstants';
import { check, cv, track, useCase, type CaseContext, type NotionJson } from './dataSourcesContext';

const dataSourcesAPI = new DataSourcesAPI();
const pagesAPI = new PagesAPI();
const databasesAPI = new DatabasesAPI();

export function env(key: string): string {
  if (key === 'notionVersion') return process.env.NOTION_VERSION || '2025-09-03';
  return process.env[ENV_MAP[key] ?? key] || '';
}

export function rootPageId(): string {
  for (const name of ROOT_PAGE_ENV_NAMES) {
    const v = process.env[name];
    if (v && v.trim().length > 0) return v.trim();
  }
  throw new Error(`No root page configured. Set one of: ${ROOT_PAGE_ENV_NAMES.join(', ')} in .env`);
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export interface SendOptions extends DataSourceRequestOptions {
  fast?: boolean;
}

export interface SendResult {
  code: number;
  json: NotionJson;
  error?: string;
  headers: { get: (name: string) => string | null };
  ms: number;
}

const toResult = (res: AxiosResponse, ms: number): SendResult => ({
  code: res.status,
  json: res.data && typeof res.data === 'object' ? res.data : null,
  headers: {
    get: (name: string) => {
      const v = res.headers[name.toLowerCase()];
      return v === undefined || v === null ? null : String(v);
    },
  },
  ms,
});

export async function withRetry(
  fn: () => Promise<AxiosResponse>,
  opts?: SendOptions
): Promise<SendResult> {
  opts = opts ?? {};
  if (!opts.fast) await sleep(350);
  for (let attempt = 0; ; attempt++) {
    let res: AxiosResponse;
    const started = Date.now();
    try {
      res = await fn();
    } catch (e) {
      Logger.error('[DataSourcesHooks] Request failed', String(e));
      return { code: 0, json: null, error: String(e), headers: { get: () => null }, ms: 0 };
    }
    const ms = (res as TimedAxiosResponse).durationMs ?? Date.now() - started;
    if (res.status === 429 && attempt < 6) {
      const ra = parseFloat(String(res.headers['retry-after'] ?? '')) || 1;
      Logger.warn(`[DataSourcesHooks] 429 rate_limited, retry ${attempt + 1} in ${ra}s`);
      await sleep(Math.min(ra, 20) * 1000 + 200);
      continue;
    }
    return toResult(res, ms);
  }
}

function toDataSourceOptions(o?: SendOptions): DataSourceRequestOptions | undefined {
  if (!o) return undefined;
  const { fast: _fast, ...rest } = o;
  return rest;
}

// ---------------------------------------------------------------------------
// Preconditions
// ---------------------------------------------------------------------------

export async function createParentPage(titleText?: string): Promise<string> {
  const title = titleText ?? `QA dataSources parent ${Date.now()}`;
  const r = await withRetry(() =>
    pagesAPI.createPage({
      parent: { page_id: rootPageId() },
      properties: { title: { title: [{ type: 'text', text: { content: title } }] } },
    })
  );
  const j = r.json ?? {};
  if (!j.id) throw new Error(`Precondition failed: could not create parent page (code ${r.code})`);
  cv.set('parentPageId', j.id);
  track(j.id);
  return j.id as string;
}

/** Creates a throwaway database under the parent page and returns its first data source id. */
export async function createSampleDataSource(parentPageId: string): Promise<{
  databaseId: string;
  dataSourceId: string;
}> {
  const dbRes = await withRetry(() =>
    databasesAPI.createDatabase({
      parent: { type: 'page_id', page_id: parentPageId },
      title: [{ type: 'text', text: { content: `QA dataSources db ${Date.now()}` } }],
      initial_data_source: { properties: SAMPLE_PROPERTIES },
    })
  );
  const dbJson = dbRes.json ?? {};
  if (!dbJson.id) {
    Logger.error('[DataSourcesHooks] createDatabase failed', {
      code: dbRes.code,
      body: dbJson,
    });
    throw new Error(
      `Precondition failed: could not create database (code ${dbRes.code}): ${dbJson?.message ?? 'no message'}`
    );
  }
  const dsId = dbJson.data_sources?.[0]?.id;
  if (!dsId) throw new Error('Precondition failed: database has no data_source');
  cv.set('databaseId', dbJson.id);
  cv.set('dataSourceId', dsId);
  track(dbJson.id);
  return { databaseId: dbJson.id as string, dataSourceId: dsId as string };
}

export async function createDataSource(
  body: Record<string, unknown>,
  options?: SendOptions
): Promise<NotionJson> {
  const r = await withRetry(
    () => dataSourcesAPI.createDataSource(body, toDataSourceOptions(options)),
    options
  );
  if (r.code !== 200)
    Logger.error('[DataSourcesHooks] createDataSource failed', { code: r.code, body: r.json });
  if (r.json?.id) cv.set('dataSourceId', r.json.id);
  return r.json ?? {};
}

// ---------------------------------------------------------------------------
// Postcondition
// ---------------------------------------------------------------------------

export async function cleanupCase(c?: CaseContext): Promise<void> {
  if (c) useCase(c);
  const ids = JSON.parse(cv.get('tracked') || '[]') as string[];
  for (const id of ids) {
    try {
      await pagesAPI.trashPage(id);
    } catch (e) {
      Logger.error(`[DataSourcesHooks] Could not trash page ${id}`, String(e));
    }
  }
  cv.set('tracked', '[]');
  Logger.debug(`[DataSourcesHooks] Cleanup trashed ${ids.length} pages`);
}

// ---------------------------------------------------------------------------
// Adapter
// ---------------------------------------------------------------------------

export function toTimedAxiosResponse(r: SendResult): TimedAxiosResponse {
  const headers: Record<string, string> = {};
  for (const name of ['content-type', 'x-notion-request-id', 'x-request-id', 'cf-ray']) {
    const v = r.headers.get(name);
    if (v !== null) headers[name] = v;
  }
  return {
    status: r.code,
    statusText: '',
    data: r.json,
    headers: headers as unknown as TimedAxiosResponse['headers'],
    config: {} as TimedAxiosResponse['config'],
    durationMs: r.ms,
  } as TimedAxiosResponse;
}

export function assertNotionErrorFromSendResult(
  r: SendResult,
  expectedStatus: number,
  expectedCode: string
): void {
  if (r.error) throw new Error(`Transport error before reaching Notion: ${r.error}`);
  assertNotionErrorContract(toTimedAxiosResponse(r), expectedStatus, expectedCode);
}

// ---------------------------------------------------------------------------
// Shared checks
// ---------------------------------------------------------------------------

export function commonChecks(res: TimedAxiosResponse, maxMs = DATA_SOURCES_SLA_MS): void {
  check(`Response time should be less than ${maxMs}ms`, () => {
    const duration = res.durationMs;
    if (typeof duration !== 'number' || duration >= maxMs) {
      throw new Error(`Response took ${duration}ms, expected < ${maxMs}ms`);
    }
  });
  check('Common headers and SLA (team contract)', () => {
    assertCommonHeadersAndSla(res, maxMs);
  });
}

export function expectDataSourceSchema(body: unknown): void {
  SchemaValidator.assertValid(DataSourceObjectSchema, body);
}

export function expectQuerySchema(body: unknown): void {
  SchemaValidator.assertValid(PaginatedQuerySchema, body);
}

export { dataSourcesAPI, pagesAPI, databasesAPI, check, cv, track, useCase };
export type { CaseContext, NotionJson };
export { CASE_TIMEOUT_MS, DATA_SOURCES_SLA_MS };
