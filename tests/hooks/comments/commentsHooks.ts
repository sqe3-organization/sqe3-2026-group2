import { AxiosResponse } from 'axios';
import { CommentsAPI, CommentRequestOptions } from '../../../main/api/endpoints/commentsAPI';
import { PagesAPI } from '../../../main/api/endpoints/pagesAPI';
import { RequestManager, TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { assertCommonHeadersAndSla, assertNotionErrorContract } from '../../../core/utils/assertions';
import {
  CommentObjectSchema,
  PaginatedCommentsSchema,
} from '../../../main/api/resources/schemas/commentsSchemas';
import {
  COMMENTS_SLA_MS,
  ENV_MAP,
  ROOT_PAGE_ENV_NAMES,
} from './commentsConstants';
import {
  CaseContext,
  CommentResponse,
  NotionJson,
  check,
  cv,
  track,
  useCase,
} from './commentsContext';

const commentsAPI = new CommentsAPI();
const pagesAPI = new PagesAPI();

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------
export function env(key: string): string {
  if (key === 'notionVersion') return process.env.NOTION_VERSION || '2025-09-03';
  return process.env[ENV_MAP[key] ?? key] || '';
}

/** Returns the id of the page shared with the integration, or throws a clear error. */
export function rootPageId(): string {
  for (const name of ROOT_PAGE_ENV_NAMES) {
    const v = process.env[name];
    if (v && v.trim().length > 0) return v.trim();
  }
  throw new Error(
    `No root page configured. Set one of: ${ROOT_PAGE_ENV_NAMES.join(', ')} in .env`
  );
}

// ---------------------------------------------------------------------------
// Transport with 429-aware retry
// ---------------------------------------------------------------------------
export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export interface SendOptions extends CommentRequestOptions {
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
      Logger.error('[CommentsHooks] Request failed', String(e));
      return { code: 0, json: null, error: String(e), headers: { get: () => null }, ms: 0 };
    }
    const ms = (res as TimedAxiosResponse).durationMs ?? Date.now() - started;
    if (res.status === 429 && attempt < 6) {
      const ra = parseFloat(String(res.headers['retry-after'] ?? '')) || 1;
      Logger.warn(`[CommentsHooks] 429 rate_limited, retry ${attempt + 1} in ${ra}s`);
      await sleep(Math.min(ra, 20) * 1000 + 200);
      continue;
    }
    return toResult(res, ms);
  }
}

// ---------------------------------------------------------------------------
// Preconditions
// ---------------------------------------------------------------------------

/**
 * Standard precondition: a page under the shared root page.
 * Every case that needs a comment target creates one of these first.
 */
export async function createParentPage(titleText?: string): Promise<string> {
  const title = titleText ?? `QA comments parent ${Date.now()}`;
  const r = await withRetry(() =>
    pagesAPI.createPage({
      parent: { page_id: rootPageId() },
      properties: {
        title: { title: [{ type: 'text', text: { content: title } }] },
      },
    })
  );
  const j = r.json ?? {};
  if (!j.id) throw new Error(`Precondition failed: could not create parent page (code ${r.code})`);
  cv.set('parentPageId', j.id);
  track(j.id);
  return j.id as string;
}

/**
 * Creates a comment on the given page (or block) and returns the parsed body.
 * Records the comment id in the context so downstream tests can read it.
 */
export async function createComment(
  pageId: string,
  text: string,
  options?: SendOptions
): Promise<NotionJson> {
  const r = await withRetry(
    () =>
      commentsAPI.createComment(
        {
          parent: { page_id: pageId },
          rich_text: [{ type: 'text', text: { content: text } }],
        },
        toCommentOptions(options)
      ),
    options
  );
  if (r.code !== 200) Logger.error('[CommentsHooks] createComment failed', { code: r.code, body: r.json });
  if (r.json?.id) cv.set('commentId', r.json.id);
  return r.json ?? {};
}

/** Posts a reply under the same discussion as an existing comment. */
export async function replyToComment(
  comment: NotionJson,
  text: string,
  options?: SendOptions
): Promise<NotionJson> {
  // Reply targets the existing discussion thread, not the original parent.
  // Notion requires `discussion_id` at the top level, not nested inside `parent`.
  if (!comment.discussion_id) {
    throw new Error('Cannot reply: the comment has no discussion_id');
  }
  const r = await withRetry(
    () =>
      commentsAPI.createComment(
        {
          discussion_id: comment.discussion_id,
          rich_text: [{ type: 'text', text: { content: text } }],
        },
        toCommentOptions(options)
      ),
    options
  );
  if (r.code !== 200) Logger.error('[CommentsHooks] replyToComment failed', { code: r.code, body: r.json });
  return r.json ?? {};
}

function toCommentOptions(o?: SendOptions): CommentRequestOptions | undefined {
  if (!o) return undefined;
  const { fast: _fast, ...rest } = o;
  return rest;
}

// ---------------------------------------------------------------------------
// Postcondition
// ---------------------------------------------------------------------------

/**
 * Trashes every page tracked for the current case.
 * Notion does not expose DELETE for comments; the comments disappear along
 * with their parent page once it is moved to the trash.
 */
export async function cleanupCase(c?: CaseContext): Promise<void> {
  if (c) useCase(c);
  const ids = JSON.parse(cv.get('tracked') || '[]') as string[];
  for (const id of ids) {
    try {
      await pagesAPI.trashPage(id);
    } catch (e) {
      Logger.error(`[CommentsHooks] Could not trash page ${id}`, String(e));
    }
  }
  cv.set('tracked', '[]');
  Logger.debug(`[CommentsHooks] Cleanup trashed ${ids.length} pages`);
}

// ---------------------------------------------------------------------------
// Polling helper for eventual consistency (Notion indexes async)
// ---------------------------------------------------------------------------
export async function waitFor(
  fn: () => Promise<boolean>,
  tries = 8,
  ms = 1500
): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await fn()) return true;
    await sleep(ms);
  }
  return false;
}

// ---------------------------------------------------------------------------
// Shared checks
// ---------------------------------------------------------------------------

/** Reuses the team-wide transport contract (Content-Type + SLA + trace header). */
export function commonChecks(res: CommentResponse, maxMs = COMMENTS_SLA_MS): void {
  check(`Response time should be less than ${maxMs}ms`, () => {
    const duration = (res as TimedAxiosResponse).durationMs;
    if (typeof duration !== 'number' || duration >= maxMs) {
      throw new Error(`Response took ${duration}ms, expected < ${maxMs}ms`);
    }
  });
  check('Common headers and SLA (team contract)', () => {
    assertCommonHeadersAndSla(res, maxMs);
  });
}

/** Validates a comment body against CommentObjectSchema. */
export function expectCommentSchema(body: unknown): void {
  SchemaValidator.assertValid(CommentObjectSchema, body);
}

/** Validates a list response against PaginatedCommentsSchema. */
export function expectCommentListSchema(body: unknown): void {
  SchemaValidator.assertValid(PaginatedCommentsSchema, body);
}

// ---------------------------------------------------------------------------
// Adapter: SendResult -> TimedAxiosResponse
// ---------------------------------------------------------------------------

/**
 * Adapts the SendResult returned by withRetry() to a TimedAxiosResponse so it
 * can be validated with the team-wide assertion helpers (assertCommonHeadersAndSla,
 * assertNotionErrorContract). Those helpers were written for direct Axios
 * responses (.status, .data, .headers); withRetry wraps them into a lighter
 * shape (.code, .json, .headers.get) for retry logic, so a bridge is needed.
 */
export function toTimedAxiosResponse(
  r: SendResult
): TimedAxiosResponse {
  const headers: Record<string, string> = {};
  for (const name of [
    'content-type',
    'x-notion-request-id',
    'x-request-id',
    'cf-ray',
  ]) {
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

/** Validates a Notion error contract against a SendResult (retry-aware). */
export function assertNotionErrorFromSendResult(
  r: SendResult,
  expectedStatus: number,
  expectedCode: string
): void {
  if (r.error) throw new Error(`Transport error before reaching Notion: ${r.error}`);
  assertNotionErrorContract(toTimedAxiosResponse(r), expectedStatus, expectedCode);
}

// Re-exports so test files can import everything from one place.
export {
  commentsAPI,
  pagesAPI,
  check,
  cv,
  track,
  useCase,
};
export type { CaseContext, CommentResponse, NotionJson };
export { RequestManager };
