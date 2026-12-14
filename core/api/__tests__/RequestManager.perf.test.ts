// core/api/__tests__/RequestManager.perf.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { EnvConfig } from '../../utils/envConfig';
import { Logger } from '../../utils/logger';
import { RequestManager, TimedAxiosResponse } from '../RequestManager';

vi.mock('axios', () => ({
  default: {
    create: vi.fn(),
  },
}));

type ReqInterceptor = (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
type ResFulfilled = (res: AxiosResponse) => AxiosResponse | Promise<TimedAxiosResponse>;
type ResRejected = (err: unknown) => Promise<never>;

function setupMockAxios() {
  let onReq: ReqInterceptor | undefined;
  let onRes: ResFulfilled | undefined;
  let onErr: ResRejected | undefined;

  const requestFn = vi.fn(async (config: InternalAxiosRequestConfig) => {
    const stamped = onReq ? onReq(config) : config;
    const rawRes = await queuedResponses.shift()!(stamped);
    return onRes ? await onRes(rawRes) : rawRes;
  });

  const queuedResponses: Array<(cfg: InternalAxiosRequestConfig) => Promise<AxiosResponse>> = [];

  const instance = {
    interceptors: {
      request: {
        use: vi.fn((fn: ReqInterceptor) => {
          onReq = fn;
          return 0;
        }),
      },
      response: {
        use: vi.fn((fulfilled: ResFulfilled, rejected?: ResRejected) => {
          onRes = fulfilled;
          onErr = rejected;
          return 0;
        }),
      },
    },
    defaults: { headers: { common: {} as Record<string, unknown> } },
    request: requestFn,
  } as unknown as AxiosInstance;

  return {
    instance,
    requestFn,
    queueResponse: (res: Partial<AxiosResponse>) => {
      queuedResponses.push(async (cfg) => ({
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {},
        config: cfg,
        ...res,
      }));
    },
    getReq: () => onReq!,
    getRes: () => onRes!,
    getErr: () => onErr!,
  };
}

const MOCK_ENV = {
  baseUrl: 'https://api.notion.com/v1',
  notionVersion: '2025-09-03',
  token: 'ntn_mock_perf_token',
  timeoutMs: 15000,
} as EnvConfig;

describe('RequestManager — Opt-in Metrics & 429 Retry', { tags: ['unit'] }, () => {
  const mockedAxiosCreate = vi.mocked(axios.create);
  let loggerDebugSpy: ReturnType<typeof vi.spyOn>;
  let loggerErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    Reflect.set(RequestManager, 'instance', undefined);
    vi.spyOn(EnvConfig, 'load').mockReturnValue(MOCK_ENV);
    loggerDebugSpy = vi.spyOn(Logger, 'debug').mockImplementation(() => undefined);
    loggerErrorSpy = vi.spyOn(Logger, 'error').mockImplementation(() => undefined);
    delete process.env.PERF_METRICS_ENABLED;
    delete process.env.RETRY_ON_429;
    delete process.env.RETRY_429_MAX_RETRIES;
    delete process.env.RETRY_429_MAX_WAIT_MS;
    delete process.env.RETRY_429_BASE_BACKOFF_MS;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete process.env.PERF_METRICS_ENABLED;
    delete process.env.RETRY_ON_429;
    delete process.env.RETRY_429_MAX_RETRIES;
    delete process.env.RETRY_429_MAX_WAIT_MS;
    delete process.env.RETRY_429_BASE_BACKOFF_MS;
  });

  it('UT_REQ_PERF_001 - non-429 flow with opt-in flags off keeps log shape and omits responseBytes', () => {
    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    const manager = RequestManager.getInstance();
    manager.getDefaultClient();

    const cfg = handle.getReq()({
      method: 'get',
      url: '/databases/123',
      headers: {},
    } as InternalAxiosRequestConfig);
    const res = handle.getRes()({
      status: 200,
      statusText: 'OK',
      headers: {},
      data: { ok: true },
      config: cfg,
    } as AxiosResponse) as TimedAxiosResponse;

    expect(res.status).toBe(200);
    expect(res.responseBytes).toBeUndefined();
    expect(res.attempts).toBeUndefined();
    expect(manager.getRateLimit429Count()).toBe(0);
    expect(loggerDebugSpy).toHaveBeenCalledTimes(2);
  });

  it('UT_REQ_PERF_002 - 429 without retry counts occurrence and preserves flow without waiting', () => {
    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    const manager = RequestManager.getInstance();
    manager.getDefaultClient();

    const cfg = handle.getReq()({
      method: 'post',
      url: '/search',
      headers: {},
    } as InternalAxiosRequestConfig);
    const res = handle.getRes()({
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '2' },
      data: { object: 'error', code: 'rate_limited' },
      config: cfg,
    } as AxiosResponse) as TimedAxiosResponse;

    expect(res.status).toBe(429);
    expect(res.retryAfterMs).toBe(2000);
    expect(manager.getRateLimit429Count()).toBe(1);
    expect(handle.requestFn).not.toHaveBeenCalled();

    manager.resetRateLimit429Count();
    expect(manager.getRateLimit429Count()).toBe(0);
  });

  it('UT_REQ_PERF_003 - 429 with retryOn429 respects numeric and HTTP-date Retry-After using fake timers', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-13T00:00:00.000Z'));

    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    handle.queueResponse({
      status: 429,
      headers: { 'retry-after': '1.5' },
      data: { code: 'rate_limited' },
    });
    handle.queueResponse({
      status: 429,
      headers: { 'retry-after': 'Sun, 13 Dec 2026 00:00:04 GMT' },
      data: { code: 'rate_limited' },
    });
    handle.queueResponse({
      status: 200,
      headers: {},
      data: { results: [1, 2] },
    });

    const manager = RequestManager.getInstance();
    const client = manager.getClient({
      authType: 'bearer',
      bearerToken: 'secret',
      retryOn429: true,
      maxRetries429: 3,
      maxRetryWaitMs: 5000,
    });

    const promise = client.request({
      method: 'POST',
      url: '/data_sources/ds/query',
    } as InternalAxiosRequestConfig) as Promise<TimedAxiosResponse>;
    await vi.advanceTimersByTimeAsync(1500);
    await vi.advanceTimersByTimeAsync(2500);
    const finalRes = await promise;

    expect(finalRes.status).toBe(200);
    expect(finalRes.attempts).toBe(3);
    expect(finalRes.waitedMs).toBe(4000);
    expect(finalRes.durationMs).toBeLessThan(500);
    expect(manager.getRateLimit429Count()).toBe(2);
    expect(handle.requestFn).toHaveBeenCalledTimes(3);
  });

  it('UT_REQ_PERF_004 - uses exponential backoff when Retry-After is missing or invalid and returns 429 when retries exhaust', async () => {
    vi.useFakeTimers();
    process.env.RETRY_ON_429 = 'true';
    process.env.RETRY_429_MAX_RETRIES = '2';
    process.env.RETRY_429_MAX_WAIT_MS = '900';
    process.env.RETRY_429_BASE_BACKOFF_MS = '500';

    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    handle.queueResponse({ status: 429, headers: {}, data: { code: 'rate_limited' } });
    handle.queueResponse({
      status: 429,
      headers: { 'retry-after': '   ' },
      data: { code: 'rate_limited' },
    });
    handle.queueResponse({
      status: 429,
      headers: { 'retry-after': 'not-a-date' },
      data: { code: 'rate_limited' },
    });

    const manager = RequestManager.getInstance();
    const client = manager.getDefaultClient();

    const promise = client.request({
      method: 'GET',
      url: '/databases/id',
    } as InternalAxiosRequestConfig) as Promise<TimedAxiosResponse>;
    // attempt 0 -> 500ms, attempt 1 -> min(500*2, 900) = 900ms, attempt 2 -> exhausted
    await vi.advanceTimersByTimeAsync(500);
    await vi.advanceTimersByTimeAsync(900);
    const exhaustedRes = await promise;

    expect(exhaustedRes.status).toBe(429);
    expect(exhaustedRes.attempts).toBe(3);
    expect(exhaustedRes.waitedMs).toBe(1400);
    expect(exhaustedRes.retryAfterMs).toBeNull();
    expect(manager.getRateLimit429Count()).toBe(3);
  });

  it('UT_REQ_PERF_005 - measures responseBytes with and without content-length when PERF_METRICS_ENABLED=true', () => {
    process.env.PERF_METRICS_ENABLED = 'true';
    process.env.RETRY_429_MAX_RETRIES = 'invalid';

    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    const manager = RequestManager.getInstance();
    manager.getDefaultClient();

    const req = handle.getReq();
    const res = handle.getRes();

    const cfg1 = req({
      method: 'get',
      url: '/databases/1',
      headers: {},
    } as InternalAxiosRequestConfig);
    const payloadObj = { object: 'database', title: 'Ábaco' };
    const r1 = res({
      status: 200,
      statusText: 'OK',
      headers: { 'content-length': '999' },
      data: payloadObj,
      config: cfg1,
    } as AxiosResponse) as TimedAxiosResponse;
    expect(r1.responseBytes).toBe(Buffer.byteLength(JSON.stringify(payloadObj), 'utf8'));

    const cfg2 = req({
      method: 'get',
      url: '/databases/2',
      headers: {},
    } as InternalAxiosRequestConfig);
    const r2 = res({
      status: 200,
      statusText: 'OK',
      headers: {},
      data: 'plain-text-body',
      config: cfg2,
    } as AxiosResponse) as TimedAxiosResponse;
    expect(r2.responseBytes).toBe(Buffer.byteLength('plain-text-body', 'utf8'));

    const cfg3 = req({
      method: 'get',
      url: '/databases/3',
      headers: {},
    } as InternalAxiosRequestConfig);
    const buf = Buffer.from('binary-payload');
    const r3 = res({
      status: 200,
      statusText: 'OK',
      headers: {},
      data: buf,
      config: cfg3,
    } as AxiosResponse) as TimedAxiosResponse;
    expect(r3.responseBytes).toBe(buf.byteLength);

    const cfg4 = req({
      method: 'get',
      url: '/databases/4',
      headers: {},
    } as InternalAxiosRequestConfig);
    const r4 = res({
      status: 204,
      statusText: 'No Content',
      headers: {},
      data: undefined,
      config: cfg4,
    } as AxiosResponse) as TimedAxiosResponse;
    expect(r4.responseBytes).toBe(0);

    // Confirm Authorization header is never logged in Response metrics
    const metricsCalls = loggerDebugSpy.mock.calls.filter(
      (c: unknown[]) => c[0] === 'Response metrics'
    );
    expect(metricsCalls.length).toBe(4);
    expect(JSON.stringify(metricsCalls)).not.toContain('Authorization');
  });

  it('UT_REQ_PERF_006 - error interceptor logs Request failed only when PERF_METRICS_ENABLED=true without Authorization', async () => {
    const handle = setupMockAxios();
    mockedAxiosCreate.mockReturnValue(handle.instance);

    const manager = RequestManager.getInstance();
    manager.getDefaultClient();
    const errFn = handle.getErr();

    await expect(errFn(new Error('socket hang up'))).rejects.toThrow('socket hang up');
    expect(loggerErrorSpy).not.toHaveBeenCalled();

    process.env.PERF_METRICS_ENABLED = '1';
    await expect(
      errFn({
        config: { method: 'post', url: '/search', headers: { Authorization: 'Bearer secret' } },
        message: 'timeout of 15000ms exceeded',
      })
    ).rejects.toBeDefined();
    await expect(errFn('raw failure')).rejects.toBe('raw failure');

    expect(loggerErrorSpy).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(loggerErrorSpy.mock.calls)).not.toContain('secret');
  });
});
