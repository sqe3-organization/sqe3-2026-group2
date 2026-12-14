import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import {
  startFlow,
  useCase,
  cv,
  check,
  assertChecks,
  type CaseContext,
} from '../../hooks/pages/pagesContext';
import {
  pagesAPI,
  env,
  CASE_TIMEOUT_MS,
  sleep,
  uniq,
  createParentPage,
  mkPage,
  fullRow,
  propIds,
  cleanupCase,
  expectPageSchema,
  PARENT,
} from '../../hooks/pages/pagesHooks';

/**
 * Activity #3 (Lab 07) — Performance tests of the Pages module with the tools the framework already has.
 *
 *  - Vitest runs the cases and the checks
 *  - RequestManager (Axios interceptors) measures `durationMs` of every response
 *  - The response size is measured from the decoded body (same rule as RequestManager.responseBytes)
 *
 * Each endpoint is called PERF_SAMPLES times in sequence with PERF_THROTTLE_MS between calls, so the
 * run stays under the Notion limit (~3 req/s per integration). A 429 is not a sample: it is counted
 * apart, the case waits `Retry-After` and sends the request again. Only the 200 answers feed the
 * statistics (avg, min, max, P90, P95 and average size).
 *
 * It is a sequential latency check, not a load generator. Concurrent virtual users stay in Postman.
 *
 * Run: npm run test:perf:pages
 * Settings (.env, optional): PERF_SAMPLES (8), PERF_THROTTLE_MS (400), PERF_AVG_MS (1500), PERF_P95_MS (3000)
 */

const num = (key: string, fallback: number) => {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};
const PERF_SAMPLES = num('PERF_SAMPLES', 8);
const PERF_THROTTLE_MS = num('PERF_THROTTLE_MS', 400);
const PERF_AVG_MS = num('PERF_AVG_MS', 1500);
const PERF_P95_MS = num('PERF_P95_MS', 3000);
const MAX_429_RETRIES = 6;
// The cases count and wait the 429 themselves, so the automatic retry of PagesAPI is turned off
const NO_RETRY = { retry429: false };
const BURST_SIZE = 15;

interface PerfStats {
  id: string;
  endpoint: string;
  samples: number;
  ok: number;
  otherStatus: number[];
  rateLimited: number;
  avgMs: number;
  minMs: number;
  maxMs: number;
  p90Ms: number;
  p95Ms: number;
  avgBytes: number;
}

const results: PerfStats[] = [];

/** Size of the decoded JSON body in bytes (independent of Content-Length and compression). */
const bodyBytes = (data: unknown): number =>
  data === undefined || data === null
    ? 0
    : Buffer.byteLength(typeof data === 'string' ? data : JSON.stringify(data), 'utf8');

/** Nearest-rank percentile of an ascending list. */
const percentile = (sorted: number[], p: number): number =>
  sorted.length === 0
    ? 0
    : sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

const retryAfterMs = (res: TimedAxiosResponse) =>
  (parseFloat(String(res.headers['retry-after'] ?? '')) || 1) * 1000 + 200;

/**
 * Sends `call` PERF_SAMPLES times and returns the statistics of the 200 answers.
 * `call` receives the sample index, so a case can change the body or the target on every call.
 */
async function measure(
  id: string,
  endpoint: string,
  call: (i: number) => Promise<TimedAxiosResponse>,
  onSample?: (res: TimedAxiosResponse, i: number) => void
): Promise<PerfStats> {
  const times: number[] = [];
  const sizes: number[] = [];
  const otherStatus: number[] = [];
  let rateLimited = 0;

  for (let i = 0; i < PERF_SAMPLES; i++) {
    let res = await call(i);
    for (let retry = 0; res.status === 429 && retry < MAX_429_RETRIES; retry++) {
      rateLimited++;
      const wait = retryAfterMs(res);
      Logger.warn(`[PagesPerf] ${id} sample ${i + 1}: 429 rate_limited, waiting ${wait} ms`);
      await sleep(wait);
      res = await call(i);
    }
    if (res.status === 200) {
      times.push(res.durationMs);
      sizes.push(bodyBytes(res.data));
      onSample?.(res, i);
    } else {
      otherStatus.push(res.status);
    }
    await sleep(PERF_THROTTLE_MS);
  }

  const sorted = [...times].sort((a, b) => a - b);
  const avg = (list: number[]) =>
    list.length === 0 ? 0 : Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  const stats: PerfStats = {
    id,
    endpoint,
    samples: PERF_SAMPLES,
    ok: times.length,
    otherStatus,
    rateLimited,
    avgMs: avg(times),
    minMs: sorted[0] ?? 0,
    maxMs: sorted[sorted.length - 1] ?? 0,
    p90Ms: percentile(sorted, 90),
    p95Ms: percentile(sorted, 95),
    avgBytes: avg(sizes),
  };
  results.push(stats);
  Logger.info(
    `[PagesPerf] ${id} ${endpoint}: ok ${stats.ok}/${stats.samples}, avg ${stats.avgMs} ms, ` +
      `P95 ${stats.p95Ms} ms, max ${stats.maxMs} ms, ${stats.avgBytes} B, 429 ${stats.rateLimited}`
  );
  return stats;
}

/** Checks shared by every latency case: all samples answered 200 and the SLA thresholds hold. */
function latencyChecks(s: PerfStats) {
  check(`All ${s.samples} samples should return 200 (429 retried apart)`, () => {
    expect(s.otherStatus, `other status codes: ${s.otherStatus.join(', ')}`).to.eql([]);
    expect(s.ok).to.eql(s.samples);
  });
  check(`Average response time should be <= ${PERF_AVG_MS} ms`, () => {
    expect(s.avgMs).to.be.at.most(PERF_AVG_MS);
  });
  check(`P95 response time should be <= ${PERF_P95_MS} ms`, () => {
    expect(s.p95Ms).to.be.at.most(PERF_P95_MS);
  });
}

describe(
  'Activity #3 (Lab 07) — Pages performance: latency, response size and rate limit',
  { tags: ['pages', 'p3'] },
  () => {
    // Shared test data, created once for the whole file
    let setup: CaseContext;
    let parentA = '';
    let parentB = '';
    let smallPageId = '';
    let rowId = '';
    let titlePropId = '';

    beforeAll(async () => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();

      setup = startFlow('TC_PAGES_PERF_SETUP');
      parentA = await createParentPage(uniq('QA perf parent A'));
      const b = await mkPage(
        { page_id: env('rootPageId') },
        { title: { title: [{ text: { content: uniq('QA perf parent B') } }] } }
      );
      parentB = b.id;
      cv.set('parent2Id', parentB);

      // Small page: only the title property
      const small = await mkPage(PARENT(parentA), {
        title: { title: [{ text: { content: uniq('QA perf small') } }] },
      });
      smallPageId = small.id;

      // Big page: a data source row with every writable property type (same builder as the functional suites)
      const full = await fullRow(parentA);
      rowId = full.row.id;
      titlePropId = (await propIds(smallPageId)).title ?? 'title';

      expect(smallPageId && rowId, 'performance preconditions should be created').toBeTruthy();
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      // Postcondition: the two parent pages go to the trash, and every page created below them with them
      if (setup) await cleanupCase(setup);

      const reportDir = path.resolve(process.cwd(), 'reports');
      mkdirSync(reportDir, { recursive: true });
      writeFileSync(
        path.join(reportDir, 'pages-performance.json'),
        JSON.stringify(
          {
            generatedAt: new Date().toISOString(),
            settings: { PERF_SAMPLES, PERF_THROTTLE_MS, PERF_AVG_MS, PERF_P95_MS },
            results,
          },
          null,
          2
        )
      );
      Logger.info('[PagesPerf] Summary', {
        results: results.map((r) => ({
          id: r.id,
          endpoint: r.endpoint,
          avgMs: r.avgMs,
          p95Ms: r.p95Ms,
          maxMs: r.maxMs,
          avgBytes: r.avgBytes,
          rateLimited: r.rateLimited,
        })),
      });
    }, CASE_TIMEOUT_MS);

    it(
      'TC_PAGES_PERF_001 - [Performance] @P3 Verify that GET /v1/pages/{page_id} answers within the SLA',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_001');
        const s = await measure('TC_PAGES_PERF_001', 'GET /v1/pages/{id}', () =>
          pagesAPI.getPage(rowId, undefined, NO_RETRY)
        );
        latencyChecks(s);
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_002 - [Performance] @P3 Verify that GET /v1/pages/{page_id}/properties/{property_id} answers within the SLA',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_002');
        const s = await measure(
          'TC_PAGES_PERF_002',
          'GET /v1/pages/{id}/properties/{property_id}',
          () => pagesAPI.getPageProperty(smallPageId, titlePropId, undefined, NO_RETRY)
        );
        latencyChecks(s);
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_003 - [Performance] @P3 Verify that POST /v1/pages creates pages within the SLA',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_003');
        let lastBody: unknown = null;
        const s = await measure(
          'TC_PAGES_PERF_003',
          'POST /v1/pages',
          (i) =>
            pagesAPI.createPage(
              {
                parent: PARENT(parentA),
                properties: {
                  title: { title: [{ text: { content: uniq(`QA perf create ${i + 1}`) } }] },
                },
              },
              NO_RETRY
            ),
          (res) => {
            lastBody = res.data;
          }
        );
        latencyChecks(s);
        check('The last created page should match the POST schema', () => {
          expectPageSchema(lastBody, 'post');
        });
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_004 - [Performance] @P3 Verify that PATCH /v1/pages/{page_id} updates the title within the SLA',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_004');
        let lastTitle = '';
        const s = await measure('TC_PAGES_PERF_004', 'PATCH /v1/pages/{id}', (i) => {
          lastTitle = `QA perf title ${i + 1}`;
          return pagesAPI.updatePage(
            smallPageId,
            {
              properties: { title: { title: [{ text: { content: lastTitle } }] } },
            },
            NO_RETRY
          );
        });
        latencyChecks(s);
        // Data integrity: the last update is the stored value
        const g = await pagesAPI.getPage(smallPageId, undefined, NO_RETRY);
        check('The page should keep the title of the last update', () => {
          const t = (g.data?.properties?.title?.title ?? [])
            .map((x: { plain_text: string }) => x.plain_text)
            .join('');
          expect(t).to.eql(lastTitle);
        });
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_005 - [Performance] @P3 Verify that POST /v1/pages/{page_id}/move answers within the SLA',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_005');
        // Alternate between parent B and parent A, so every sample is a real move
        const s = await measure('TC_PAGES_PERF_005', 'POST /v1/pages/{id}/move', (i) =>
          pagesAPI.movePage(
            smallPageId,
            { parent: PARENT(i % 2 === 0 ? parentB : parentA) },
            NO_RETRY
          )
        );
        latencyChecks(s);
        const g = await pagesAPI.getPage(smallPageId, undefined, NO_RETRY);
        const expectedParent = (PERF_SAMPLES - 1) % 2 === 0 ? parentB : parentA;
        check('The page should end under the parent of the last move', () => {
          expect(String(g.data?.parent?.page_id).replace(/-/g, '')).to.eql(
            expectedParent.replace(/-/g, '')
          );
        });
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_006 - [Performance] @P3 Verify the response time of a small page vs a row with every property type',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        startFlow('TC_PAGES_PERF_006');
        const small = await measure('TC_PAGES_PERF_006', 'GET small page (title only)', () =>
          pagesAPI.getPage(smallPageId, undefined, NO_RETRY)
        );
        const big = await measure('TC_PAGES_PERF_006', 'GET row (every property type)', () =>
          pagesAPI.getPage(rowId, undefined, NO_RETRY)
        );
        latencyChecks(small);
        latencyChecks(big);
        check('The row should return more data than the small page', () => {
          expect(big.avgBytes).to.be.greaterThan(small.avgBytes);
        });
        Logger.info(
          `[PagesPerf] Data size: small ${small.avgBytes} B / ${small.avgMs} ms, ` +
            `row ${big.avgBytes} B / ${big.avgMs} ms ` +
            `(x${(big.avgBytes / Math.max(1, small.avgBytes)).toFixed(1)} data, ` +
            `x${(big.avgMs / Math.max(1, small.avgMs)).toFixed(2)} time)`
        );
        assertChecks();
      }
    );

    it(
      'TC_PAGES_PERF_007 - [Performance] @P3 Verify that a burst above the rate limit returns 429 with Retry-After and recovers',
      { tags: ['p3'], timeout: CASE_TIMEOUT_MS },
      async ({ skip }) => {
        const c = startFlow('TC_PAGES_PERF_007');
        // BURST_SIZE parallel reads, without throttle or retry, on purpose above ~3 req/s
        const burst = await Promise.all(
          Array.from({ length: BURST_SIZE }, () =>
            pagesAPI.getPage(smallPageId, undefined, NO_RETRY)
          )
        );
        const limited = burst.filter((r) => r.status === 429);
        Logger.info(`[PagesPerf] Burst of ${BURST_SIZE}: ${limited.length} answered 429`);
        results.push({
          id: 'TC_PAGES_PERF_007',
          endpoint: `GET /v1/pages/{id} x${BURST_SIZE} in parallel`,
          samples: BURST_SIZE,
          ok: burst.filter((r) => r.status === 200).length,
          otherStatus: burst
            .filter((r) => r.status !== 200 && r.status !== 429)
            .map((r) => r.status),
          rateLimited: limited.length,
          avgMs: 0,
          minMs: 0,
          maxMs: 0,
          p90Ms: 0,
          p95Ms: 0,
          avgBytes: 0,
        });

        // Notion allows short bursts above the average, so a 429 is not guaranteed
        if (limited.length === 0) {
          skip(`The burst of ${BURST_SIZE} requests did not reach the Notion rate limit`);
          return;
        }

        useCase(c);
        check('Only 200 or 429 should be returned (no 5xx)', () => {
          expect(burst.every((r) => r.status === 200 || r.status === 429)).toBe(true);
        });
        check('Every 429 should have code rate_limited and a Retry-After header', () => {
          for (const r of limited) {
            expect(r.data?.object).to.eql('error');
            expect(r.data?.code).to.eql('rate_limited');
            expect(Number(r.headers['retry-after'])).to.be.greaterThan(0);
          }
        });
        // Recovery: after waiting Retry-After the same request is accepted again
        await sleep(Math.max(...limited.map(retryAfterMs)));
        const after = await pagesAPI.getPage(smallPageId, undefined, NO_RETRY);
        check('After Retry-After the same request should return 200', () => {
          expect(after.status).to.eql(200);
        });
        assertChecks();
      }
    );
  }
);
