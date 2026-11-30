// main/api/endpoints/oauthAPI.ts
import {
  RequestManager,
  TimedAxiosResponse,
  CustomClientOptions,
} from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';

const MAX_RATE_LIMIT_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 3000;

/**
 * Business Layer endpoint wrapper for the Notion OAuth 2.0 API (Notion-Version: 2025-09-03).
 * Uses HTTP Basic authentication via the RequestManager Singleton by default, allows
 * CustomClientOptions overrides for negative/boundary contract tests, and provides
 * bounded Retry-After-aware recovery for transient HTTP 429 rate-limit responses.
 */
export class OAuthAPI {
  private readonly requestManager: RequestManager;

  constructor() {
    this.requestManager = RequestManager.getInstance();
  }

  private resolveClient(options?: CustomClientOptions) {
    const effectiveOptions: CustomClientOptions = {
      authType: 'basic',
      ...options,
    };

    return this.requestManager.getClient(effectiveOptions);
  }

  private async executeWithRateLimitRetry(
    operation: () => Promise<TimedAxiosResponse>,
    endpointLabel: string
  ): Promise<TimedAxiosResponse> {
    let response = await operation();

    for (let attempt = 1; attempt <= MAX_RATE_LIMIT_RETRIES && response.status === 429; attempt++) {
      const retryAfterHeader = Number(response.headers?.['retry-after']);
      const delayMs =
        Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
          ? Math.min(retryAfterHeader * 1000, MAX_RETRY_DELAY_MS)
          : Math.min(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1), MAX_RETRY_DELAY_MS);

      Logger.warn(`HTTP 429 received on ${endpointLabel}; retrying after ${delayMs}ms`, {
        attempt,
        maxRetries: MAX_RATE_LIMIT_RETRIES,
        delayMs,
      });

      await new Promise((resolve) => setTimeout(resolve, delayMs));
      response = await operation();
    }

    return response;
  }

  /**
   * POST /v1/oauth/token — Exchange an authorization_code or refresh_token for an access_token.
   */
  async createToken(
    body: Record<string, unknown>,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    return this.executeWithRateLimitRetry(
      async () => (await client.post('/oauth/token', body)) as TimedAxiosResponse,
      'POST /oauth/token'
    );
  }

  /**
   * POST /v1/oauth/revoke — Revoke an active OAuth 2.0 access token (RFC 7009).
   */
  async revokeToken(
    body: Record<string, unknown>,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    return this.executeWithRateLimitRetry(
      async () => (await client.post('/oauth/revoke', body)) as TimedAxiosResponse,
      'POST /oauth/revoke'
    );
  }

  /**
   * POST /v1/oauth/revoke (raw string body) — Supports malformed JSON negative contract tests
   * without leaking Axios transport logic into the Test Layer.
   */
  async revokeTokenRaw(
    rawPayload: string,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const client = this.resolveClient({
      ...options,
      extraHeaders: {
        'Content-Type': 'application/json',
        ...options?.extraHeaders,
      },
    });
    return this.executeWithRateLimitRetry(
      async () => (await client.post('/oauth/revoke', rawPayload)) as TimedAxiosResponse,
      'POST /oauth/revoke (raw)'
    );
  }

  /**
   * POST /v1/oauth/introspect — Inspect active state and metadata of an OAuth token (RFC 7662).
   */
  async introspectToken(
    body: Record<string, unknown>,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    return this.executeWithRateLimitRetry(
      async () => (await client.post('/oauth/introspect', body)) as TimedAxiosResponse,
      'POST /oauth/introspect'
    );
  }
}
