import { expect } from 'vitest';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NotionJson = any;
export type DataSourceResponse = TimedAxiosResponse<NotionJson>;

interface CheckResult {
  name: string;
  error?: string;
}

export interface CaseContext {
  id: string;
  vars: Map<string, string>;
  checks: CheckResult[];
}

let current: CaseContext | null = null;

function makeContext(id: string): CaseContext {
  return {
    id,
    vars: new Map<string, string>([['tracked', '[]']]),
    checks: [],
  };
}

export function startCase(id: string): CaseContext {
  current = makeContext(id);
  return current;
}

export function useCase(c: CaseContext): void {
  current = c;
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

export function check(name: string, fn: () => void): void {
  try {
    fn();
    ctx().checks.push({ name });
  } catch (e) {
    ctx().checks.push({ name, error: (e as Error)?.message ?? String(e) });
  }
}

export function assertChecks(): void {
  const c = ctx();
  const failed = c.checks.filter((x) => x.error);
  const summary = failed.map((f) => `  ✗ ${f.name}: ${f.error}`).join('\n');
  if (failed.length) {
    Logger.warn(
      `[DataSourcesContext] ${c.id}: ${failed.length} of ${c.checks.length} checks failed`
    );
  } else {
    Logger.debug(`[DataSourcesContext] ${c.id}: ${c.checks.length} checks passed`);
  }
  expect(c.checks.length, `${c.id} ran no checks`).toBeGreaterThan(0);
  expect(
    failed.length,
    `${c.id}: ${failed.length} of ${c.checks.length} checks failed\n${summary}`
  ).toBe(0);
}

export function track(id: string): void {
  const arr = JSON.parse(cv.get('tracked') || '[]') as string[];
  arr.push(id);
  cv.set('tracked', JSON.stringify(arr));
}
