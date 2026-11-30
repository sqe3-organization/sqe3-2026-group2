// main/api/endpoints/usersAPI.ts
import {
  RequestManager,
  TimedAxiosResponse,
  CustomClientOptions,
} from '../../../core/api/RequestManager';
import { EnvConfig } from '../../../core/utils/envConfig';
import { Logger } from '../../../core/utils/logger';

export interface ListUsersParams {
  page_size?: number | string;
  start_cursor?: string;
}

const MAX_RATE_LIMIT_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 3000;

/**
 * Business Layer endpoint wrapper for the Notion Users API (Notion-Version: 2025-09-03).
 * Delegates all HTTP transport exclusively to the RequestManager Singleton and adds
 * bounded Retry-After-aware recovery for transient HTTP 429 rate-limit responses.
 */
export class UsersAPI {
  private readonly requestManager: RequestManager;

  constructor() {
    this.requestManager = RequestManager.getInstance();
  }

  private resolveClient(options?: CustomClientOptions) {
    if (!options) {
      return this.requestManager.getDefaultClient();
    }

    const effectiveOptions: CustomClientOptions = { ...options };

    if (effectiveOptions.authType === undefined) {
      effectiveOptions.authType = 'bearer';
      effectiveOptions.bearerToken = effectiveOptions.bearerToken ?? EnvConfig.load().token;
    } else if (
      effectiveOptions.authType === 'bearer' &&
      effectiveOptions.bearerToken === undefined
    ) {
      effectiveOptions.bearerToken = EnvConfig.load().token;
    }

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
   * GET /v1/users/me — Retrieve the bot user associated with the active authentication token.
   */
  async getMe(options?: CustomClientOptions): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    return this.executeWithRateLimitRetry(
      async () => (await client.get('/users/me')) as TimedAxiosResponse,
      'GET /users/me'
    );
  }

  /**
   * GET /v1/users/{user_id} — Retrieve a specific workspace user or bot by UUID.
   */
  async getUser(userId: string, options?: CustomClientOptions): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    const encodedUserId = encodeURIComponent(userId);
    return this.executeWithRateLimitRetry(
      async () => (await client.get(`/users/${encodedUserId}`)) as TimedAxiosResponse,
      'GET /users/{user_id}'
    );
  }

  /**
   * GET /v1/users — List all workspace users with optional cursor-based pagination parameters.
   */
  async listUsers(
    params?: ListUsersParams,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const client = this.resolveClient(options);
    return this.executeWithRateLimitRetry(
      async () => (await client.get('/users', { params })) as TimedAxiosResponse,
      'GET /users'
    );
  }
}
