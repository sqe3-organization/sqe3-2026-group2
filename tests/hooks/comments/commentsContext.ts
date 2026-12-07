import { expect } from 'vitest';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';

/**
 * Per-case context for the Comments suite.
 *
 * Deliberately narrower than pagesContext.ts: comments only need a map of
 * variables, a list of tracked ids, and a small check() helper. Keeping it
 * local avoids coupling this module to the Pages context.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NotionJson = any;

export type CommentResponse = TimedAxiosResponse<NotionJson>;

interface CheckResult {
  name: string;
  error?: string;
}

export interface CaseContext {
  id: string;
  vars: Map<string, string>;
  checks: CheckResult[];
  requestBody: unknown;
}

let current: CaseContext | null = null;

function makeContext(id: string, requestBody?: unknown): CaseContext {
  return {
    id,
    vars: new Map<string, string>([['tracked', '[]']]),
    checks: [],
    requestBody: requestBody ?? null,
  };
}

/** Starts a new case with a unique id (used for reporting). */
export function startCase(id: string, requestBody?: unknown): CaseContext {
  current = makeContext(id, requestBody);
  return current;
}

/** Switches the active case (used when a helper needs to run against it). */
export function useCase(c: CaseContext): void {
  current = c;
}

/** Resets the active case before a chained step. */
export function beginStep(flow: CaseContext, stepId: string): void {
  current = flow;
  flow.id = stepId;
  flow.checks = [];
}

function ctx(): CaseContext {
  if (!current) throw new Error('startCase() must be called before using the context');
  return current;
}

export const cv = {
  get: (key: string): string => ctx().vars.get(key) ?? '',
  set: (key: string, value: unknown): void => {
    ctx().vars.set(key, value === undefined || value === null ? '' : String(value));
  },
};

/** Records a check so it appears in the assertion report, passing or failing. */
export function check(name: string, fn: () => void): void {
  try {
    fn();
    ctx().checks.push({ name });
  } catch (e) {
    ctx().checks.push({ name, error: (e as Error)?.message ?? String(e) });
  }
}

/** Fails the test if any check recorded for the active case failed. */
export function assertChecks(): void {
  const c = ctx();
  const failed = c.checks.filter((x) => x.error);
  const summary = failed.map((f) => `  ✗ ${f.name}: ${f.error}`).join('\n');
  if (failed.length) {
    Logger.warn(`[CommentsContext] ${c.id}: ${failed.length} of ${c.checks.length} checks failed`);
  } else {
    Logger.debug(`[CommentsContext] ${c.id}: ${c.checks.length} checks passed`);
  }
  expect(c.checks.length, `${c.id} ran no checks`).toBeGreaterThan(0);
  expect(
    failed.length,
    `${c.id}: ${failed.length} of ${c.checks.length} checks failed\n${summary}`
  ).toBe(0);
}

/** Records an id so the cleanup step can trash it later. */
export function track(id: string): void {
  const arr = JSON.parse(cv.get('tracked') || '[]') as string[];
  arr.push(id);
  cv.set('tracked', JSON.stringify(arr));
}
