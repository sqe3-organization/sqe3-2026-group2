// core/utils/__tests__/logReporter.test.ts
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '../logger';
import { LogReportArtifact, LogReporter } from '../logReporter';

describe('Core Layer — LogReporter Unit Tests (core/utils/logReporter.ts)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'log-reporter-test-'));
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  function readJsonReport(outputDir: string): LogReportArtifact {
    const jsonPath = path.join(outputDir, 'log-report.json');
    return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as LogReportArtifact;
  }

  function readHtmlReport(outputDir: string): string {
    const htmlPath = path.join(outputDir, 'log-report.html');
    return fs.readFileSync(htmlPath, 'utf-8');
  }

  it('UNIT_REP_001 - Parses Pino numeric levels (standard and custom ranges) and falls back to INFO when level is non-numeric', async () => {
    const logPath = path.join(tempDir, 'levels.log');
    const outDir = path.join(tempDir, 'out-levels');

    const lines = [
      JSON.stringify({ level: 10, time: '2026-12-06T10:00:00.000Z', msg: 'trace-debug' }),
      JSON.stringify({ level: 20, time: '2026-12-06T10:00:01.000Z', msg: 'debug-std' }),
      JSON.stringify({ level: 30, time: '2026-12-06T10:00:02.000Z', msg: 'info-std' }),
      JSON.stringify({ level: 40, time: '2026-12-06T10:00:03.000Z', msg: 'warn-std' }),
      JSON.stringify({ level: 50, time: '2026-12-06T10:00:04.000Z', msg: 'error-std' }),
      JSON.stringify({ level: 60, time: '2026-12-06T10:00:05.000Z', msg: 'fatal-error' }),
      // Custom numeric levels outside exact LEVEL_MAP keys
      JSON.stringify({ level: 15, time: 1796551206000, msg: 'custom-debug' }),
      JSON.stringify({ level: 35, time: 1796551207000, msg: 'custom-info' }),
      JSON.stringify({ level: 45, time: 1796551208000, msg: 'custom-warn' }),
      JSON.stringify({ level: 55, time: 1796551209000, msg: 'custom-error' }),
      // Non-numeric level string (defaults to 30 / INFO)
      JSON.stringify({ level: 'INFO', time: '2026-12-06T10:00:10.000Z', msg: 'string-level' }),
    ];
    fs.writeFileSync(logPath, lines.join('\n'), 'utf-8');

    await LogReporter.generate(logPath, outDir);

    const report = readJsonReport(outDir);
    expect(report.summary.totalEntries).toBe(11);
    expect(report.summary.skippedLines).toBe(0);
    expect(report.summary.countsBySeverity).toEqual({
      DEBUG: 3,
      INFO: 3,
      WARN: 2,
      ERROR: 3,
    });
    expect(report.entries[0].index).toBe(1);
    expect(report.entries[10].level).toBe(30);
    expect(report.entries[10].severity).toBe('INFO');
    expect(report.summary.timeWindow.start).toBe('2026-12-06T10:00:00.000Z');
    expect(report.summary.timeWindow.end).toBe('2026-12-06T10:00:10.000Z');
    expect(report.summary.timeWindow.durationMs).toBe(10000);
  });

  it('UNIT_REP_002 - Handles empty files, blank lines, malformed JSON lines, and non-string messages/timestamps gracefully', async () => {
    const logPath = path.join(tempDir, 'resilience.log');
    const outDir = path.join(tempDir, 'out-resilience');

    const rawContent = [
      '',
      '   ',
      '{not-valid-json',
      JSON.stringify({ level: 30, time: 'unparseable-time', msg: 12345 }),
      JSON.stringify({ level: 40, time: '', msg: 'fallback-time-entry' }),
      'truncated-line-here',
    ].join('\r\n');
    fs.writeFileSync(logPath, rawContent, 'utf-8');

    await LogReporter.generate(logPath, outDir);

    const report = readJsonReport(outDir);
    expect(report.summary.totalEntries).toBe(2);
    expect(report.summary.skippedLines).toBe(2);
    expect(report.entries[0].timestamp).toBe('unparseable-time');
    expect(report.entries[0].message).toBe('');
    expect(report.entries[0].meta).toBeNull();
    expect(report.entries[1].timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report.entries[1].message).toBe('fallback-time-entry');
  });

  it('UNIT_REP_003 - Generates valid empty JSON and HTML reports when source log file does not exist or is empty', async () => {
    const missingLogPath = path.join(tempDir, 'does-not-exist.log');
    const outDirMissing = path.join(tempDir, 'nested', 'missing-out');

    await LogReporter.generate(missingLogPath, outDirMissing);

    const missingReport = readJsonReport(outDirMissing);
    const missingHtml = readHtmlReport(outDirMissing);
    expect(fs.existsSync(outDirMissing)).toBe(true);
    expect(missingReport.summary.totalEntries).toBe(0);
    expect(missingReport.summary.skippedLines).toBe(0);
    expect(missingReport.summary.httpMetrics).toEqual({
      requestCount: 0,
      responseCount: 0,
      latencySampleCount: 0,
      avgLatencyMs: 0,
      maxLatencyMs: 0,
      minLatencyMs: 0,
    });
    expect(missingReport.summary.timeWindow).toEqual({
      start: null,
      end: null,
      durationMs: null,
    });
    expect(missingHtml).toContain('No log entries found in');
    expect(missingHtml).toContain('N/A');

    // Empty existing file
    const emptyLogPath = path.join(tempDir, 'empty.log');
    const outDirEmpty = path.join(tempDir, 'empty-out');
    fs.writeFileSync(emptyLogPath, '\n   \n', 'utf-8');

    await LogReporter.generate(emptyLogPath, outDirEmpty);
    const emptyReport = readJsonReport(outDirEmpty);
    expect(emptyReport.summary.totalEntries).toBe(0);
    expect(emptyReport.summary.skippedLines).toBe(0);
  });

  it('UNIT_REP_004 - Extracts HTTP request/response patterns and aggregates avg, min, and max response latencies', async () => {
    const logPath = path.join(tempDir, 'http-metrics.log');
    const outDir = path.join(tempDir, 'out-http');

    const lines = [
      JSON.stringify({
        level: 20,
        time: '2026-12-06T12:00:00.000Z',
        msg: 'Request: GET /v1/users/me',
        meta: { method: 'GET' },
      }),
      JSON.stringify({
        level: 20,
        time: '2026-12-06T12:00:00.200Z',
        msg: 'Response: 200 (150ms)',
        meta: { status: 200, durationMs: 150 },
      }),
      JSON.stringify({
        level: 20,
        time: '2026-12-06T12:00:01.000Z',
        msg: 'Request: POST /v1/oauth/introspect',
      }),
      JSON.stringify({
        level: 20,
        time: '2026-12-06T12:00:01.500Z',
        msg: 'Response: 401 (450.5ms)',
      }),
      JSON.stringify({
        level: 30,
        time: '2026-12-06T12:00:02.000Z',
        msg: 'Users telemetry recorded',
        meta: { status: 200, durationMs: 999 },
      }),
      // Non-object / array meta should be preserved without throwing
      JSON.stringify({
        level: 30,
        time: '2026-12-06T12:00:02.500Z',
        msg: 'Array metadata event',
        meta: ['a', 'b'],
      }),
    ];
    fs.writeFileSync(logPath, lines.join('\n'), 'utf-8');

    await LogReporter.generate(logPath, outDir);

    const report = readJsonReport(outDir);
    expect(report.summary.httpMetrics).toEqual({
      requestCount: 2,
      responseCount: 2,
      latencySampleCount: 2,
      avgLatencyMs: 300, // Math.round((150 + 450.5) / 2) = 300
      maxLatencyMs: 450.5,
      minLatencyMs: 150,
    });
    expect(report.entries[0].httpType).toBe('request');
    expect(report.entries[1].httpType).toBe('response');
    expect(report.entries[1].httpStatus).toBe(200);
    expect(report.entries[1].durationMs).toBe(150);
    expect(report.entries[3].httpStatus).toBe(401);
    expect(report.entries[3].durationMs).toBe(450.5);
    // Telemetry entry populates status and durationMs from meta record
    expect(report.entries[4].httpType).toBeNull();
    expect(report.entries[4].httpStatus).toBe(200);
    expect(report.entries[4].durationMs).toBe(999);

    const html = readHtmlReport(outDir);
    expect(html).toContain('HTTP REQ');
    expect(html).toContain('HTTP 200');
    expect(html).toContain('HTTP 401');
    expect(html).toContain('150 ms');
    expect(html).toContain('300 / 450.5 ms');
  });

  it('UNIT_REP_005 - Falls back to metadata durationMs samples when no HTTP response lines exist', async () => {
    const logPath = path.join(tempDir, 'meta-latency.log');
    const outDir = path.join(tempDir, 'out-meta-latency');

    const lines = [
      JSON.stringify({
        level: 30,
        time: '2026-12-06T13:00:00.000Z',
        msg: 'Telemetry sample 1',
        meta: { status: 200, durationMs: 120 },
      }),
      JSON.stringify({
        level: 30,
        time: '2026-12-06T13:00:01.000Z',
        msg: 'Telemetry sample 2',
        meta: { status: 200, durationMs: 280 },
      }),
    ];
    fs.writeFileSync(logPath, lines.join('\n'), 'utf-8');

    await LogReporter.generate(logPath, outDir);

    const report = readJsonReport(outDir);
    expect(report.summary.httpMetrics).toEqual({
      requestCount: 0,
      responseCount: 0,
      latencySampleCount: 2,
      avgLatencyMs: 200,
      maxLatencyMs: 280,
      minLatencyMs: 120,
    });
  });

  it('UNIT_REP_006 - Escapes HTML special characters in messages and metadata to prevent XSS in log-report.html', async () => {
    const logPath = path.join(tempDir, 'xss.log');
    const outDir = path.join(tempDir, 'out-xss');

    const xssPayload = `<script>alert("xss" & 'probe')</script>`;
    const lines = [
      JSON.stringify({
        level: 50,
        time: '2026-12-06T14:00:00.000Z',
        msg: xssPayload,
        meta: { payload: xssPayload },
      }),
    ];
    fs.writeFileSync(logPath, lines.join('\n'), 'utf-8');

    await LogReporter.generate(logPath, outDir);

    const html = readHtmlReport(outDir);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).not.toContain('<script>alert("xss"');
    expect(html).toContain(
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;probe&#39;)&lt;/script&gt;'
    );
    expect(html).toContain('ERROR (1)');
    expect(html).toContain('ALL (1)');
  });

  it('UNIT_REP_007 - Resolves default Logger path and reports directory when arguments are omitted', async () => {
    const defaultLogPath = path.join(tempDir, 'default-execution.log');
    fs.writeFileSync(
      defaultLogPath,
      JSON.stringify({ level: 30, time: '2026-12-06T15:00:00.000Z', msg: 'default-path-ok' }),
      'utf-8'
    );

    vi.spyOn(Logger, 'getLogFilePath').mockReturnValue(defaultLogPath);
    vi.spyOn(process, 'cwd').mockReturnValue(tempDir);

    await LogReporter.generate();

    const defaultOutDir = path.join(tempDir, 'reports');
    expect(fs.existsSync(path.join(defaultOutDir, 'log-report.json'))).toBe(true);
    expect(fs.existsSync(path.join(defaultOutDir, 'log-report.html'))).toBe(true);

    const report = readJsonReport(defaultOutDir);
    expect(report.summary.sourceLogFile).toBe(defaultLogPath);
    expect(report.summary.totalEntries).toBe(1);
    expect(report.entries[0].message).toBe('default-path-ok');
  });
});
