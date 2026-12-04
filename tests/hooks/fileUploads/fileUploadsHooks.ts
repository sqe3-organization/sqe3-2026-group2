import FormData from 'form-data';
import { AxiosResponse } from 'axios';
import { FileUploadsAPI, FileUploadRequestOptions } from '../../../main/api/endpoints/fileUploadsAPI';
import { PagesAPI } from '../../../main/api/endpoints/pagesAPI';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import {
  assertCommonHeadersAndSla,
  assertNotionErrorContract,
} from '../../../core/utils/assertions';
import { FileUploadObjectSchema } from '../../../main/api/resources/schemas/fileUploadsSchemas';
import {
  CASE_TIMEOUT_MS,
  ENV_MAP,
  FILE_UPLOADS_SLA_MS,
  ROOT_PAGE_ENV_NAMES,
} from './fileUploadsConstants';
import { check, cv, track, useCase, type CaseContext, type NotionJson } from './fileUploadsContext';

const fileUploadsAPI = new FileUploadsAPI();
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

export interface SendOptions extends FileUploadRequestOptions {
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
      Logger.error('[FileUploadsHooks] Request failed', String(e));
      return { code: 0, json: null, error: String(e), headers: { get: () => null }, ms: 0 };
    }
    const ms = (res as TimedAxiosResponse).durationMs ?? Date.now() - started;
    if (res.status === 429 && attempt < 6) {
      const ra = parseFloat(String(res.headers['retry-after'] ?? '')) || 1;
      Logger.warn(`[FileUploadsHooks] 429 rate_limited, retry ${attempt + 1} in ${ra}s`);
      await sleep(Math.min(ra, 20) * 1000 + 200);
      continue;
    }
    return toResult(res, ms);
  }
}

// ---------------------------------------------------------------------------
// Preconditions
// ---------------------------------------------------------------------------

export async function createParentPage(titleText?: string): Promise<string> {
  const title = titleText ?? `QA fileUploads parent ${Date.now()}`;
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

export async function createParentDatabaseWithFiles(parentPageId: string): Promise<{
  databaseId: string;
  rowId: string;
}> {
  const dbBody = {
    parent: { type: 'page_id' as const, page_id: parentPageId },
    title: [{ type: 'text' as const, text: { content: `QA files db ${Date.now()}` } }],
    initial_data_source: {
      properties: {
        Name: { title: {} },
        Files: { files: {} },
      },
    },
  };

  const dbRes = await withRetry(() => databasesAPI.createDatabase(dbBody));
  const dbJson = dbRes.json ?? {};

  if (!dbJson.id) {
    Logger.error('[FileUploadsHooks] createDatabase failed', {
      code: dbRes.code,
      notion_message: dbJson?.message,
      notion_code: dbJson?.code,
      request_id: dbJson?.request_id,
      sent_body: JSON.stringify(dbBody, null, 2),
    });
    throw new Error(
      `Precondition failed: could not create database (code ${dbRes.code}): ${dbJson?.message ?? 'no message'}`
    );
  }

  const dsId = dbJson.data_sources?.[0]?.id;
  if (!dsId) {
    Logger.error('[FileUploadsHooks] createDatabase succeeded but no data_source returned', dbJson);
    throw new Error('Precondition failed: database has no data_source');
  }

  const rowRes = await withRetry(() =>
    pagesAPI.createPage({
      parent: { type: 'data_source_id', data_source_id: dsId },
      properties: {
        Name: { title: [{ type: 'text', text: { content: 'QA row with files' } }] },
      },
    })
  );
  const rowJson = rowRes.json ?? {};
  if (!rowJson.id) {
    Logger.error('[FileUploadsHooks] createRow failed', {
      code: rowRes.code,
      body: rowJson,
    });
    throw new Error(
      `Precondition failed: could not create row (code ${rowRes.code}): ${rowJson?.message ?? 'no message'}`
    );
  }

  cv.set('databaseId', dbJson.id);
  cv.set('rowId', rowJson.id);
  track(dbJson.id);
  track(rowJson.id);

  return { databaseId: dbJson.id as string, rowId: rowJson.id as string };
}

/**
 * Creates a file_upload entry. Always sends `filename` (Notion requires it for
 * multi_part and accepts it for single_part), plus content_type and mode.
 */
export async function createFileUpload(
  filename: string,
  contentType: string,
  mode: 'single_part' | 'multi_part' = 'single_part',
  numberOfParts?: number,
  options?: SendOptions
): Promise<NotionJson> {
  const body: Record<string, unknown> = {
    filename,
    content_type: contentType,
    mode,
  };
  if (mode === 'multi_part' && numberOfParts) body.number_of_parts = numberOfParts;
  const r = await withRetry(
    () => fileUploadsAPI.createFileUpload(body, toUploadOptions(options)),
    options
  );
  if (r.code !== 200)
    Logger.error('[FileUploadsHooks] createFileUpload failed', { code: r.code, body: r.json });
  if (r.json?.id) cv.set('fileUploadId', r.json.id);
  return r.json ?? {};
}

export async function sendSinglePart(
  fileUploadId: string,
  content: Buffer,
  filename: string,
  options?: SendOptions
): Promise<SendResult> {
  const form = new FormData();
  form.append('file', content, { filename, contentType: 'text/plain' });

  const r = await withRetry(
    () =>
      fileUploadsAPI.sendFile(
        fileUploadId,
        form as unknown as FormData,
        toUploadOptions(options)
      ),
    options
  );
  return r;
}

export function toUploadOptions(o?: SendOptions): FileUploadRequestOptions | undefined {
  if (!o) return undefined;
  const { fast: _fast, ...rest } = o;
  return rest;
}

export async function cleanupCase(c?: CaseContext): Promise<void> {
  if (c) useCase(c);
  const ids = JSON.parse(cv.get('tracked') || '[]') as string[];
  for (const id of ids) {
    try {
      await pagesAPI.trashPage(id);
    } catch (e) {
      Logger.error(`[FileUploadsHooks] Could not trash page ${id}`, String(e));
    }
  }
  cv.set('tracked', '[]');
  Logger.debug(`[FileUploadsHooks] Cleanup trashed ${ids.length} pages`);
}

// ---------------------------------------------------------------------------
// Adapter: SendResult -> TimedAxiosResponse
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

export function commonChecks(res: TimedAxiosResponse, maxMs = FILE_UPLOADS_SLA_MS): void {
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

export function expectFileUploadSchema(body: unknown): void {
  SchemaValidator.assertValid(FileUploadObjectSchema, body);
}

export { fileUploadsAPI, pagesAPI, databasesAPI, check, cv, track, useCase };
export type { CaseContext, NotionJson };
export { CASE_TIMEOUT_MS, FILE_UPLOADS_SLA_MS };