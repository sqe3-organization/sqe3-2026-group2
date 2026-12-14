// core/api/RequestManager.ts
import axios, { AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { EnvConfig } from '../utils/envConfig';
import { Logger } from '../utils/logger';

export interface TimedAxiosResponse<T = any> extends AxiosResponse<T> {
  durationMs: number;
  responseBytes?: number;
  retryAfterMs?: number | null;
  attempts?: number;
  waitedMs?: number;
}

export interface CustomClientOptions {
  authType?: 'bearer' | 'basic' | 'none';
  bearerToken?: string;
  basicClientId?: string;
  basicClientSecret?: string;
  notionVersion?: string | null;
  omitNotionVersion?: boolean;
  extraHeaders?: Record<string, string>;
  retryOn429?: boolean;
  maxRetries429?: number;
  maxRetryWaitMs?: number;
  baseBackoffMs?: number;
}

interface RetryMetadataConfig extends InternalAxiosRequestConfig {
  _startTime?: number;
  _retryAttempts?: number;
  _waitedMs?: number;
}

const DEFAULT_MAX_RETRIES_429 = 3;
const DEFAULT_MAX_RETRY_WAIT_MS = 10_000;
const DEFAULT_BASE_BACKOFF_MS = 500;

function parseEnvBool(key: string): boolean {
  const val = (process.env[key] ?? '').trim().toLowerCase();
  return val === 'true' || val === '1';
}

function parseEnvPositiveInt(key: string, fallback: number): number {
  const raw = (process.env[key] ?? '').trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export class RequestManager {
  private static instance: RequestManager;
  private clientCache: Map<string, AxiosInstance> = new Map();
  private env: EnvConfig;
  private rateLimit429Count = 0;

  // Private constructor prevents external instantiation.
  private constructor() {
    this.env = EnvConfig.load();
  }

  // Global access point to the Singleton.
  public static getInstance(): RequestManager {
    if (!RequestManager.instance) {
      RequestManager.instance = new RequestManager();
    }
    return RequestManager.instance;
  }

  // Returns a cached Axios client or creates a new one.
  public getClient(options: CustomClientOptions = {}): AxiosInstance {
    const cacheKey = JSON.stringify(options);
    if (this.clientCache.has(cacheKey)) {
      return this.clientCache.get(cacheKey)!;
    }

    const client = this.createClient(options);
    this.clientCache.set(cacheKey, client);
    return client;
  }

  // Default Bearer client.
  public getDefaultClient(): AxiosInstance {
    return this.getClient({
      authType: 'bearer',
      bearerToken: this.env.token,
    });
  }

  /**
   * Client for multipart/form-data uploads.
   * Unlike getDefaultClient(), this client does NOT set a fixed Content-Type,
   * so axios can detect FormData bodies and add the boundary Notion requires.
   * Additive: existing callers of getDefaultClient() are unaffected.
   */
  public getMultipartClient(): AxiosInstance {
    const cacheKey = '__multipart__';
    if (this.clientCache.has(cacheKey)) {
      return this.clientCache.get(cacheKey)!;
    }
    const client = this.createClient({
      authType: 'bearer',
      bearerToken: this.env.token,
    });
    // Remove the fixed Content-Type added by createClient()
    delete (client.defaults.headers.common as Record<string, unknown>)['Content-Type'];
    this.clientCache.set(cacheKey, client);
    return client;
  }

  public getRateLimit429Count(): number {
    return this.rateLimit429Count;
  }

  public resetRateLimit429Count(): void {
    this.rateLimit429Count = 0;
  }

  // Measures UTF-8 byte length of the decoded response body regardless of Content-Length.
  private static measureDecodedBodyBytes(data: unknown): number {
    if (data === undefined || data === null) {
      return 0;
    }
    if (typeof data === 'string') {
      return Buffer.byteLength(data, 'utf8');
    }
    if (Buffer.isBuffer(data)) {
      return data.byteLength;
    }
    return Buffer.byteLength(JSON.stringify(data), 'utf8');
  }

  private static parseRetryAfterMs(
    headerValue: unknown,
    maxWaitMs: number,
    nowMs = Date.now()
  ): number | null {
    if (typeof headerValue !== 'string' && typeof headerValue !== 'number') {
      return null;
    }
    const raw = String(headerValue).trim();
    if (!raw) {
      return null;
    }
    const asSeconds = Number(raw);
    if (Number.isFinite(asSeconds) && asSeconds >= 0) {
      return Math.min(Math.round(asSeconds * 1000), maxWaitMs);
    }
    const asDateMs = Date.parse(raw);
    if (!Number.isNaN(asDateMs)) {
      return Math.min(Math.max(0, asDateMs - nowMs), maxWaitMs);
    }
    return null;
  }

  // Builds the Axios instance with timing and logging interceptors.
  private createClient(options: CustomClientOptions): AxiosInstance {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };

    if (!options.omitNotionVersion) {
      headers['Notion-Version'] =
        options.notionVersion !== undefined && options.notionVersion !== null
          ? options.notionVersion
          : this.env.notionVersion;
    }

    if (options.authType === 'bearer' && options.bearerToken !== undefined) {
      headers['Authorization'] = `Bearer ${options.bearerToken}`;
    } else if (options.authType === 'basic') {
      const clientId = options.basicClientId ?? process.env.OAUTH_CLIENT_ID ?? '';
      const clientSecret = options.basicClientSecret ?? process.env.OAUTH_CLIENT_SECRET ?? '';
      const encoded = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      headers['Authorization'] = `Basic ${encoded}`;
    }

    if (options.extraHeaders) {
      Object.assign(headers, options.extraHeaders);
    }

    const instance = axios.create({
      baseURL: this.env.baseUrl,
      timeout: this.env.timeoutMs,
      validateStatus: () => true,
      headers,
    });

    return this.attachTimingInterceptors(instance, options);
  }

  // Adds latency measurement, debug logging, and opt-in metrics / 429 retry handling.
  private attachTimingInterceptors(
    instance: AxiosInstance,
    options: CustomClientOptions
  ): AxiosInstance {
    instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      (config as RetryMetadataConfig)._startTime = performance.now();
      Logger.debug(`Request: ${config.method?.toUpperCase()} ${config.url}`);
      return config;
    });

    instance.interceptors.response.use(
      (response: AxiosResponse) => {
        const reqConfig = response.config as RetryMetadataConfig;
        const start = reqConfig._startTime ?? performance.now();
        const durationMs = Math.round(performance.now() - start);
        const timedResponse = response as TimedAxiosResponse;
        timedResponse.durationMs = durationMs;
        Logger.debug(`Response: ${response.status} (${durationMs}ms)`);

        const metricsEnabled = parseEnvBool('PERF_METRICS_ENABLED');
        const retryEnabled = options.retryOn429 ?? parseEnvBool('RETRY_ON_429');
        const maxRetries =
          options.maxRetries429 ??
          parseEnvPositiveInt('RETRY_429_MAX_RETRIES', DEFAULT_MAX_RETRIES_429);
        const maxWaitMs =
          options.maxRetryWaitMs ??
          parseEnvPositiveInt('RETRY_429_MAX_WAIT_MS', DEFAULT_MAX_RETRY_WAIT_MS);
        const baseBackoffMs =
          options.baseBackoffMs ??
          parseEnvPositiveInt('RETRY_429_BASE_BACKOFF_MS', DEFAULT_BASE_BACKOFF_MS);

        const prevAttempts = reqConfig._retryAttempts ?? 0;
        const prevWaitedMs = reqConfig._waitedMs ?? 0;
        let retryAfterMs: number | null = null;

        if (response.status === 429) {
          this.rateLimit429Count += 1;
          const headers = response.headers as Record<string, unknown> | undefined;
          retryAfterMs = RequestManager.parseRetryAfterMs(headers?.['retry-after'], maxWaitMs);
          timedResponse.retryAfterMs = retryAfterMs;
        }

        const responseBytes = metricsEnabled
          ? RequestManager.measureDecodedBodyBytes(response.data)
          : undefined;
        if (metricsEnabled) {
          timedResponse.responseBytes = responseBytes;
        }

        if (metricsEnabled || retryEnabled || prevAttempts > 0) {
          timedResponse.attempts = prevAttempts + 1;
          timedResponse.waitedMs = prevWaitedMs;
          Logger.debug('Response metrics', {
            status: response.status,
            responseBytes,
            attempts: timedResponse.attempts,
            waitedMs: timedResponse.waitedMs,
            retryAfterMs,
          });
        }

        if (response.status === 429 && retryEnabled && prevAttempts < maxRetries) {
          const delayMs =
            retryAfterMs !== null
              ? retryAfterMs
              : Math.min(baseBackoffMs * 2 ** prevAttempts, maxWaitMs);
          const nextConfig: RetryMetadataConfig = {
            ...reqConfig,
            _retryAttempts: prevAttempts + 1,
            _waitedMs: prevWaitedMs + delayMs,
          };
          return new Promise<void>((resolve) => setTimeout(resolve, delayMs)).then(
            () => instance.request(nextConfig) as Promise<TimedAxiosResponse>
          ) as unknown as AxiosResponse;
        }

        return response;
      },
      (error: unknown) => {
        if (parseEnvBool('PERF_METRICS_ENABLED')) {
          const errObj = error as { config?: { method?: string; url?: string }; message?: string };
          Logger.error('Request failed', {
            method: errObj?.config?.method?.toUpperCase(),
            url: errObj?.config?.url,
            message: errObj?.message ?? String(error),
          });
        }
        return Promise.reject(error);
      }
    );

    return instance;
  }
}
