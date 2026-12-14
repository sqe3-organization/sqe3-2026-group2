// tests/scenarios/users/users.performance.test.ts
import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import { UUIDv4Regex } from '../../../main/api/resources/schemas/usersSchemas';
import {
  UsersTestContext,
  cleanupUsersContext,
  createUsersTestContext,
  seedUsersContext,
  throttleUsersRequest,
} from '../../hooks/users/usersHooks';

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const PERF_SAMPLES = parsePositiveIntEnv('PERF_SAMPLES', 8);
const PERF_AVG_MS = parsePositiveIntEnv('PERF_AVG_MS', 1200);
const PERF_P95_MS = parsePositiveIntEnv('PERF_P95_MS', 2500);
const USERS_PERF_THROTTLE_MS = 350;
const MAX_429_RETRIES = 5;

interface EndpointPerfResult {
  testCaseId: string;
  endpoint: string;
  samplesRequested: number;
  samplesCollected: number;
  rateLimitedCount: number;
  minMs: number;
  avgMs: number;
  p90Ms: number;
  p95Ms: number;
  maxMs: number;
  slaAvgMs: number;
  slaP95Ms: number;
  passedSla: boolean;
  latenciesMs: number[];
}

interface UsersPerformanceReport {
  generatedAt: string;
  module: string;
  config: {
    samplesPerEndpoint: number;
    throttleMs: number;
    max429Retries: number;
    slaAvgMs: number;
    slaP95Ms: number;
  };
  endpoints: EndpointPerfResult[];
}

function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((percentile / 100) * sortedValues.length) - 1)
  );
  return Math.round(sortedValues[index]);
}

function parseRetryAfterMs(response: TimedAxiosResponse, attempt: number): number {
  const rawHeader = response.headers?.['retry-after'];
  const parsedSeconds = Number(Array.isArray(rawHeader) ? rawHeader[0] : rawHeader);
  if (Number.isFinite(parsedSeconds) && parsedSeconds > 0) {
    return Math.ceil(parsedSeconds * 1000);
  }
  return 1000 * attempt;
}

async function measureEndpoint(
  testCaseId: string,
  endpoint: string,
  requestFn: () => Promise<TimedAxiosResponse>
): Promise<EndpointPerfResult> {
  const latencies: number[] = [];
  let rateLimitedCount = 0;

  for (let sampleIndex = 0; sampleIndex < PERF_SAMPLES; sampleIndex++) {
    await throttleUsersRequest(USERS_PERF_THROTTLE_MS);

    let response = await requestFn();
    let retries = 0;

    while (response.status === 429 && retries < MAX_429_RETRIES) {
      rateLimitedCount += 1;
      retries += 1;
      const waitMs = parseRetryAfterMs(response, retries);
      Logger.warn(`[UsersPerf] ${testCaseId} (${endpoint}) received 429; retrying in ${waitMs}ms`, {
        sample: sampleIndex + 1,
        attempt: retries,
        maxRetries: MAX_429_RETRIES,
      });
      await throttleUsersRequest(waitMs);
      response = await requestFn();
    }

    expect(
      response.status,
      `${testCaseId} (${endpoint}) sample #${sampleIndex + 1} expected HTTP 200 OK (received ${response.status})`
    ).toBe(200);

    latencies.push(response.durationMs);
  }

  const sorted = [...latencies].sort((a, b) => a - b);
  const avgMs = Math.round(sorted.reduce((acc, value) => acc + value, 0) / sorted.length);
  const minMs = Math.round(sorted[0]);
  const maxMs = Math.round(sorted[sorted.length - 1]);
  const p90Ms = computePercentile(sorted, 90);
  const p95Ms = computePercentile(sorted, 95);

  return {
    testCaseId,
    endpoint,
    samplesRequested: PERF_SAMPLES,
    samplesCollected: latencies.length,
    rateLimitedCount,
    minMs,
    avgMs,
    p90Ms,
    p95Ms,
    maxMs,
    slaAvgMs: PERF_AVG_MS,
    slaP95Ms: PERF_P95_MS,
    passedSla: avgMs <= PERF_AVG_MS && p95Ms <= PERF_P95_MS,
    latenciesMs: latencies.map((value) => Math.round(value)),
  };
}

function formatSummaryTable(results: EndpointPerfResult[]): string {
  const header =
    'Test Case       | Endpoint                      | Samples | 429s | Min(ms) | Avg(ms) | P90(ms) | P95(ms) | Max(ms) | SLA';
  const separator = '-'.repeat(header.length);
  const rows = results.map(
    (entry) =>
      `${entry.testCaseId.padEnd(15)} | ${entry.endpoint.padEnd(29)} | ${String(entry.samplesCollected).padStart(7)} | ${String(entry.rateLimitedCount).padStart(4)} | ${String(entry.minMs).padStart(7)} | ${String(entry.avgMs).padStart(7)} | ${String(entry.p90Ms).padStart(7)} | ${String(entry.p95Ms).padStart(7)} | ${String(entry.maxMs).padStart(7)} | ${entry.passedSla ? 'PASS' : 'FAIL'}`
  );
  return [header, separator, ...rows].join('\n');
}

describe(
  'Users Module — Sequential Latency Performance Checks (Lab 07 Activity 3.2.3)',
  { tags: ['users', 'p3'] },
  () => {
    const usersApi = new UsersAPI();
    const context: UsersTestContext = createUsersTestContext();
    const results: EndpointPerfResult[] = [];

    beforeAll(async () => {
      await seedUsersContext(usersApi, context);
    });

    afterAll(() => {
      if (results.length > 0) {
        Logger.info(`[UsersPerf] Sequential Latency Summary:\n${formatSummaryTable(results)}`);

        const reportDir = path.resolve(process.cwd(), 'reports');
        fs.mkdirSync(reportDir, { recursive: true });
        const reportPath = path.join(reportDir, 'users-performance.json');

        const report: UsersPerformanceReport = {
          generatedAt: new Date().toISOString(),
          module: 'Users (read-only)',
          config: {
            samplesPerEndpoint: PERF_SAMPLES,
            throttleMs: USERS_PERF_THROTTLE_MS,
            max429Retries: MAX_429_RETRIES,
            slaAvgMs: PERF_AVG_MS,
            slaP95Ms: PERF_P95_MS,
          },
          endpoints: results,
        };

        fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
        Logger.info(`[UsersPerf] JSON performance report written to ${reportPath}`);
      }

      cleanupUsersContext(context);
    });

    it(
      'TC_USR_PERF_001 - [Performance] GET /v1/users/me meets sequential avg and P95 latency SLAs [P3]',
      { timeout: 60_000 },
      async () => {
        const result = await measureEndpoint('TC_USR_PERF_001', 'GET /v1/users/me', () =>
          usersApi.getMe()
        );
        results.push(result);

        expect(result.samplesCollected).toBe(PERF_SAMPLES);
        expect(result.avgMs).toBeLessThanOrEqual(PERF_AVG_MS);
        expect(result.p95Ms).toBeLessThanOrEqual(PERF_P95_MS);
      }
    );

    it(
      'TC_USR_PERF_002 - [Performance] GET /v1/users?page_size=10 meets sequential avg and P95 latency SLAs [P3]',
      { timeout: 60_000 },
      async () => {
        const result = await measureEndpoint('TC_USR_PERF_002', 'GET /v1/users?page_size=10', () =>
          usersApi.listUsers({ page_size: 10 })
        );
        results.push(result);

        expect(result.samplesCollected).toBe(PERF_SAMPLES);
        expect(result.avgMs).toBeLessThanOrEqual(PERF_AVG_MS);
        expect(result.p95Ms).toBeLessThanOrEqual(PERF_P95_MS);
      }
    );

    it(
      'TC_USR_PERF_003 - [Performance] GET /v1/users/{user_id} meets sequential avg and P95 latency SLAs [P3]',
      { timeout: 60_000 },
      async () => {
        const userId = context.targetUserId || context.botUserId;
        expect(userId, 'Seeded userId precondition for TC_USR_PERF_003').toMatch(UUIDv4Regex);

        const result = await measureEndpoint('TC_USR_PERF_003', 'GET /v1/users/{user_id}', () =>
          usersApi.getUser(userId)
        );
        results.push(result);

        expect(result.samplesCollected).toBe(PERF_SAMPLES);
        expect(result.avgMs).toBeLessThanOrEqual(PERF_AVG_MS);
        expect(result.p95Ms).toBeLessThanOrEqual(PERF_P95_MS);
      }
    );
  }
);
