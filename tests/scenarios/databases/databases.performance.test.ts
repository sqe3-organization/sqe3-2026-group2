// tests/scenarios/databases/databases.performance.test.ts
import fs from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CustomClientOptions, TimedAxiosResponse } from '../../../core/api/RequestManager';
import { DataFactory } from '../../../core/utils/dataFactory';
import { EnvConfig } from '../../../core/utils/envConfig';
import { Logger } from '../../../core/utils/logger';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { SearchAPI } from '../../../main/api/endpoints/searchAPI';
import {
  createDatabaseFixture,
  createDatabaseTracker,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

interface EndpointPerfSummary {
  testCaseId: string;
  endpoint: string;
  totalCalls: number;
  successCount: number;
  rateLimit429Count: number;
  errorCount: number;
  avgMs: number | null;
  p90Ms: number | null;
  p95Ms: number | null;
  maxMs: number | null;
  minMs: number | null;
  avgResponseKb: number | null;
  totalWaitedMs: number;
}

const perfFlag = (process.env.RUN_DATABASES_PERF ?? '').trim().toLowerCase();
const perfEnabled =
  perfFlag === 'true' ||
  perfFlag === '1' ||
  process.env.npm_lifecycle_event === 'test:databases:performance';

function parsePosInt(raw: string | undefined, fallback: number): number {
  const n = Number.parseInt((raw ?? '').trim(), 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

const sampleCount = Math.min(parsePosInt(process.env.PERF_SAMPLES, 5), 20);
const delayMs = parsePosInt(process.env.PERF_DELAY_MS, 350);
const maxAvgMs = process.env.PERF_AVG_MS ? parsePosInt(process.env.PERF_AVG_MS, 0) : null;
const maxP95Ms = process.env.PERF_P95_MS ? parsePosInt(process.env.PERF_P95_MS, 0) : null;

const databasesAPI = new DatabasesAPI();
const searchAPI = new SearchAPI();
const perfClientOptions: CustomClientOptions = {
  authType: 'bearer',
  bearerToken: EnvConfig.load().token,
  retryOn429: true,
  maxRetries429: 3,
  maxRetryWaitMs: 10_000,
};

function measureBytes(res: TimedAxiosResponse): number {
  if (typeof res.responseBytes === 'number') return res.responseBytes;
  if (res.data === undefined || res.data === null) return 0;
  return Buffer.byteLength(
    typeof res.data === 'string' ? res.data : JSON.stringify(res.data),
    'utf8'
  );
}

// Nearest-rank percentile: returns null when fewer than 2 samples exist.
function percentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length <= 1) return null;
  const rank = Math.max(1, Math.ceil((p / 100) * sortedAsc.length));
  return sortedAsc[Math.min(rank - 1, sortedAsc.length - 1)];
}

async function measureEndpoint(
  testCaseId: string,
  endpoint: string,
  fn: () => Promise<TimedAxiosResponse>
): Promise<EndpointPerfSummary> {
  const records: Array<{ status: number; durationMs: number; bytes: number; waitedMs: number }> =
    [];
  for (let i = 0; i < sampleCount; i += 1) {
    if (i > 0) await throttleDatabasesRequest(delayMs);
    const startedAt = Date.now();
    try {
      const res = await fn();
      records.push({
        status: res.status,
        durationMs: res.durationMs,
        bytes: measureBytes(res),
        waitedMs: res.waitedMs ?? 0,
      });
    } catch (err) {
      Logger.warn(`[DatabasesPerf] ${testCaseId} sample ${i + 1} failed`, {
        message: err instanceof Error ? err.message : String(err),
      });
      records.push({ status: 0, durationMs: Date.now() - startedAt, bytes: 0, waitedMs: 0 });
    }
  }

  const ok = records.filter((r) => r.status >= 200 && r.status < 300);
  const latencies = ok.map((r) => r.durationMs).sort((a, b) => a - b);
  return {
    testCaseId,
    endpoint,
    totalCalls: records.length,
    successCount: ok.length,
    rateLimit429Count: records.filter((r) => r.status === 429).length,
    errorCount: records.filter((r) => r.status < 200 || r.status >= 300).length,
    avgMs:
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : null,
    p90Ms: percentile(latencies, 90),
    p95Ms: percentile(latencies, 95),
    maxMs: latencies.length > 0 ? latencies[latencies.length - 1] : null,
    minMs: latencies.length > 0 ? latencies[0] : null,
    avgResponseKb:
      ok.length > 0
        ? Number((ok.reduce((a, r) => a + r.bytes, 0) / ok.length / 1024).toFixed(2))
        : null,
    totalWaitedMs: records.reduce((a, r) => a + r.waitedMs, 0),
  };
}

function assertSla(summary: EndpointPerfSummary): void {
  expect(summary.successCount).toBeGreaterThan(0);
  if (maxAvgMs && summary.avgMs !== null) expect(summary.avgMs).toBeLessThanOrEqual(maxAvgMs);
  if (maxP95Ms && summary.p95Ms !== null) expect(summary.p95Ms).toBeLessThanOrEqual(maxP95Ms);
}

describe.skipIf(!perfEnabled)(
  'Databases & Search API — Opt-in Vitest Performance Checks',
  { tags: ['databases', 'search', 'p3'] },
  () => {
    const dbTracker = createDatabaseTracker();
    const summaries: EndpointPerfSummary[] = [];
    let parentPageId = '';
    let testDatabaseId = '';
    let testDataSourceId = '';

    beforeAll(async () => {
      parentPageId = await resolveParentPageId();
      const fixture = await createDatabaseFixture(
        parentPageId,
        { title: DataFactory.title('Vitest Perf DB') },
        dbTracker
      );
      testDatabaseId = fixture.id;
      const ds = fixture.data.data_sources as Array<{ id?: string }> | undefined;
      testDataSourceId = String(ds?.[0]?.id ?? '');
    });

    afterAll(async () => {
      await dbTracker.archiveAll();
      if (summaries.length > 0) {
        const reportsDir = path.resolve(process.cwd(), 'reports');
        fs.mkdirSync(reportsDir, { recursive: true });
        const outFile = path.join(reportsDir, 'databases-performance.json');
        fs.writeFileSync(
          outFile,
          JSON.stringify(
            { generatedAt: new Date().toISOString(), sampleCount, delayMs, endpoints: summaries },
            null,
            2
          ),
          'utf-8'
        );
        Logger.info('[DatabasesPerf] Summary written', { outFile, endpoints: summaries });
      }
    });

    it(
      'TC_DB_PERF_001 - [Boundary] [Regression] [P3] Sequential latency & payload baseline for POST /v1/search',
      { timeout: 60_000 },
      async () => {
        const summary = await measureEndpoint('TC_DB_PERF_001', 'POST /v1/search', () =>
          searchAPI.search(
            { filter: { value: 'data_source', property: 'object' }, page_size: 10 },
            perfClientOptions
          )
        );
        summaries.push(summary);
        assertSla(summary);
      }
    );

    it(
      'TC_DB_PERF_002 - [Boundary] [Regression] [P3] Sequential latency & payload baseline for GET /v1/databases/:id',
      { timeout: 60_000 },
      async () => {
        const summary = await measureEndpoint(
          'TC_DB_PERF_002',
          'GET /v1/databases/{database_id}',
          () => databasesAPI.getDatabase(testDatabaseId, perfClientOptions)
        );
        summaries.push(summary);
        assertSla(summary);
      }
    );

    it(
      'TC_DB_PERF_003 - [Boundary] [Regression] [P3] Sequential latency & payload baseline for PATCH /v1/databases/:id',
      { timeout: 60_000 },
      async () => {
        const summary = await measureEndpoint(
          'TC_DB_PERF_003',
          'PATCH /v1/databases/{database_id}',
          () =>
            databasesAPI.updateDatabase(
              testDatabaseId,
              { title: [{ type: 'text', text: { content: DataFactory.title('Perf Update') } }] },
              perfClientOptions
            )
        );
        summaries.push(summary);
        assertSla(summary);
      }
    );

    it(
      'TC_DB_PERF_004 - [Boundary] [Regression] [P3] Sequential latency & payload baseline for POST /v1/data_sources/:id/query',
      { timeout: 60_000 },
      async () => {
        expect(testDataSourceId).toBeTruthy();
        const summary = await measureEndpoint(
          'TC_DB_PERF_004',
          'POST /v1/data_sources/{data_source_id}/query',
          () => databasesAPI.queryDataSource(testDataSourceId, { page_size: 10 }, perfClientOptions)
        );
        summaries.push(summary);
        assertSla(summary);
      }
    );
  }
);
