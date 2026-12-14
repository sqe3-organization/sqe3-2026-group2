// core/utils/__tests__/logReporter.perf.test.ts
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LogReportArtifact, LogReporter } from '../logReporter';

function readJson(outDir: string): LogReportArtifact {
  return JSON.parse(
    fs.readFileSync(path.join(outDir, 'log-report.json'), 'utf-8')
  ) as LogReportArtifact;
}

describe('LogReporter — Performance Metrics', { tags: ['unit'] }, () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'log-reporter-perf-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('UNIT_REP_PERF_001 - returns null percentiles, throughput, and avgResponseKb for 0 or 1 samples', async () => {
    const emptyLog = path.join(tempDir, 'empty.log');
    const emptyOut = path.join(tempDir, 'empty-out');
    await LogReporter.generate(emptyLog, emptyOut);
    expect(readJson(emptyOut).summary.performanceMetrics).toEqual({
      p90LatencyMs: null,
      p95LatencyMs: null,
      maxLatencyMs: null,
      errorRate: null,
      rateLimit429Count: 0,
      networkErrorCount: 0,
      throughputReqPerSec: null,
      avgResponseKb: null,
    });

    const singleLog = path.join(tempDir, 'single.log');
    const singleOut = path.join(tempDir, 'single-out');
    fs.writeFileSync(
      singleLog,
      JSON.stringify({
        level: 20,
        time: '2026-12-13T00:00:00.000Z',
        msg: 'Response: 200 (120ms)',
      }),
      'utf-8'
    );
    await LogReporter.generate(singleLog, singleOut);
    expect(readJson(singleOut).summary.performanceMetrics).toEqual({
      p90LatencyMs: null,
      p95LatencyMs: null,
      maxLatencyMs: 120,
      errorRate: 0,
      rateLimit429Count: 0,
      networkErrorCount: 0,
      throughputReqPerSec: null, // windowDurationMs === 0
      avgResponseKb: null,
    });
  });

  it('UNIT_REP_PERF_002 - computes nearest-rank P90/P95, errorRate (including 429 and network failures), 429 count, req/s, and avgResponseKb', async () => {
    const logPath = path.join(tempDir, 'perf.log');
    const outDir = path.join(tempDir, 'perf-out');

    // 10 latencies: 100..1000 step 100 -> N=10: P90 = index ceil(9)-1 = 900, P95 = index ceil(9.5)-1 = 1000
    const lines: string[] = [];
    for (let i = 1; i <= 10; i += 1) {
      const status = i === 9 ? 429 : i === 10 ? 500 : 200;
      const ts = new Date(Date.UTC(2026, 11, 13, 0, 0, i - 1)).toISOString();
      lines.push(
        JSON.stringify({
          level: 20,
          time: ts,
          msg: `Response: ${status} (${i * 100}ms)`,
        })
      );
      lines.push(
        JSON.stringify({
          level: 20,
          time: ts,
          msg: 'Response metrics',
          meta: { status, responseBytes: i * 1024 },
        })
      );
    }
    // Add 1 network failure without status at +10s -> window = 10s, totalOutcomes = 11, errors = 3 (429 + 500 + network)
    lines.push(
      JSON.stringify({
        level: 50,
        time: new Date(Date.UTC(2026, 11, 13, 0, 0, 10)).toISOString(),
        msg: 'Request failed',
        meta: { method: 'POST', url: '/search', message: 'timeout' },
      })
    );
    fs.writeFileSync(logPath, lines.join('\n'), 'utf-8');

    await LogReporter.generate(logPath, outDir);
    const report = readJson(outDir);

    // Existing httpMetrics must not be polluted by "Response metrics" lines
    expect(report.summary.httpMetrics.responseCount).toBe(10);
    expect(report.summary.httpMetrics.latencySampleCount).toBe(10);
    expect(report.summary.performanceMetrics).toEqual({
      p90LatencyMs: 900,
      p95LatencyMs: 1000,
      maxLatencyMs: 1000,
      errorRate: Number((3 / 11).toFixed(4)),
      rateLimit429Count: 1,
      networkErrorCount: 1,
      throughputReqPerSec: 1, // 10 responses / 10s window
      avgResponseKb: 5.5, // average of 1..10 KB
    });
  });

  it('UNIT_REP_PERF_003 - processes legacy logs without performance metadata cleanly', async () => {
    const legacyLog = path.join(tempDir, 'legacy.log');
    const outDir = path.join(tempDir, 'legacy-out');
    fs.writeFileSync(
      legacyLog,
      [
        JSON.stringify({
          level: 20,
          time: '2026-12-06T10:00:00.000Z',
          msg: 'Request: GET /v1/databases/1',
        }),
        JSON.stringify({
          level: 20,
          time: '2026-12-06T10:00:01.000Z',
          msg: 'Response: 200 (200ms)',
        }),
        JSON.stringify({
          level: 20,
          time: '2026-12-06T10:00:02.000Z',
          msg: 'Response: 404 (400ms)',
        }),
      ].join('\n'),
      'utf-8'
    );

    await LogReporter.generate(legacyLog, outDir);
    const report = readJson(outDir);

    expect(report.summary.performanceMetrics).toEqual({
      p90LatencyMs: 400,
      p95LatencyMs: 400,
      maxLatencyMs: 400,
      errorRate: 0.5,
      rateLimit429Count: 0,
      networkErrorCount: 0,
      throughputReqPerSec: 1,
      avgResponseKb: null,
    });
  });
});
