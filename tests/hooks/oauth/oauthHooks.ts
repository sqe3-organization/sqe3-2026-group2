// tests/hooks/oauth/oauthHooks.ts
import { expect } from 'vitest';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { OAuthAPI } from '../../../main/api/endpoints/oauthAPI';
import { OAuthErrorSchema } from '../../../main/api/resources/schemas/oauthSchemas';
import {
  assertCommonHeadersAndSla,
  assertSchemaSuccessContract,
  formatResponseDiagnostics,
  isPlaceholderSecret,
  throttleUsersRequest,
} from '../users/usersHooks';

export { assertSchemaSuccessContract as assertOAuthSuccessContract };

export interface OAuthTelemetryEntry {
  testName: string;
  status: number;
  durationMs: number;
}

/**
 * Isolated per-suite Test Context for OAuth 2.0 scenarios.
 * Tracks dynamically issued/rotated tokens, distinguishes live credentials from
 * template `.env` placeholders, and guarantees isolated revocation in teardown.
 */
export interface OAuthTestContext {
  clientCredentialsConfigured: boolean;
  hasLiveAuthCode: boolean;
  hasLiveRefreshToken: boolean;
  hasLiveAccessToken: boolean;
  redirectUri: string;
  authCode: string;
  refreshToken: string;
  initialAccessToken: string;
  issuedAccessToken: string;
  rotatedAccessToken: string;
  issuedBotId: string;
  disposableTokensToRevoke: string[];
  telemetry: OAuthTelemetryEntry[];
  lastResponse: TimedAxiosResponse | null;
}

export function createOAuthTestContext(): OAuthTestContext {
  return {
    clientCredentialsConfigured: false,
    hasLiveAuthCode: false,
    hasLiveRefreshToken: false,
    hasLiveAccessToken: false,
    redirectUri: '',
    authCode: '',
    refreshToken: '',
    initialAccessToken: '',
    issuedAccessToken: '',
    rotatedAccessToken: '',
    issuedBotId: '',
    disposableTokensToRevoke: [],
    telemetry: [],
    lastResponse: null,
  };
}

/**
 * Rate-limit guard aligned with Notion API's ~3 requests/second threshold.
 * Delegates to the shared Users/OAuth throttle primitive to avoid duplication.
 */
export const throttleOAuthRequest = (ms = 350): Promise<void> => throttleUsersRequest(ms);

function sanitizeOAuthEnvSecret(rawValue?: string): string {
  return isPlaceholderSecret(rawValue) ? '' : (rawValue || '').trim();
}

/**
 * Precondition hook (beforeAll): hydrates OAuth runtime parameters from environment
 * configuration into the typed context while filtering out `.env.example` placeholders
 * so conditional skip guards and fallback flows behave deterministically.
 */
export function initializeOAuthContext(context: OAuthTestContext): OAuthTestContext {
  const clientId = sanitizeOAuthEnvSecret(process.env.OAUTH_CLIENT_ID);
  const clientSecret = sanitizeOAuthEnvSecret(process.env.OAUTH_CLIENT_SECRET);

  context.clientCredentialsConfigured = Boolean(clientId && clientSecret);
  context.redirectUri =
    process.env.OAUTH_REDIRECT_URI || 'https://localhost:3000/auth/notion/callback';
  context.authCode = sanitizeOAuthEnvSecret(process.env.OAUTH_AUTH_CODE);
  context.refreshToken = sanitizeOAuthEnvSecret(process.env.OAUTH_REFRESH_TOKEN);
  context.initialAccessToken = sanitizeOAuthEnvSecret(process.env.OAUTH_ACCESS_TOKEN);

  context.hasLiveAuthCode = Boolean(context.authCode);
  context.hasLiveRefreshToken = Boolean(context.refreshToken);
  context.hasLiveAccessToken = Boolean(context.initialAccessToken);

  Logger.info('Initialized OAuthTestContext preconditions', {
    clientCredentialsConfigured: context.clientCredentialsConfigured,
    hasLiveAuthCode: context.hasLiveAuthCode,
    hasLiveRefreshToken: context.hasLiveRefreshToken,
    hasLiveAccessToken: context.hasLiveAccessToken,
  });

  return context;
}

/**
 * Registers a disposable OAuth token for guaranteed postcondition revocation during teardown.
 * Explicitly guards against registering the shared internal workspace NOTION_TOKEN.
 */
export function registerDisposableToken(context: OAuthTestContext, token: string): void {
  const workspaceToken = process.env.NOTION_TOKEN || '';
  if (!token || token === workspaceToken) {
    return;
  }
  if (!context.disposableTokensToRevoke.includes(token)) {
    context.disposableTokensToRevoke.push(token);
  }
}

/**
 * Per-test reset hook (beforeEach).
 */
export function resetPerTestOAuthState(context: OAuthTestContext): void {
  context.lastResponse = null;
}

/**
 * Per-test telemetry hook (afterEach).
 */
export function recordOAuthTelemetry(context: OAuthTestContext, testName: string): void {
  if (!context.lastResponse) {
    return;
  }

  const entry: OAuthTelemetryEntry = {
    testName,
    status: context.lastResponse.status,
    durationMs: context.lastResponse.durationMs,
  };
  context.telemetry.push(entry);
  Logger.debug(`OAuth telemetry recorded: ${entry.testName}`, entry);
}

/**
 * Postcondition hook (afterAll): revokes any isolated disposable tokens created during
 * test execution (RFC 7009 idempotent cleanup) and wipes sensitive credentials from memory.
 */
export async function teardownOAuthContext(
  oauthApi: OAuthAPI,
  context: OAuthTestContext
): Promise<void> {
  for (const token of context.disposableTokensToRevoke) {
    try {
      await throttleOAuthRequest();
      await oauthApi.revokeToken({ token });
    } catch (error) {
      Logger.warn('Failed to revoke disposable OAuth token during teardown', { error });
    }
  }

  Logger.info('Completed OAuthTestContext postcondition teardown', {
    revokedDisposableTokens: context.disposableTokensToRevoke.length,
    executedRequests: context.telemetry.length,
  });

  context.hasLiveAuthCode = false;
  context.hasLiveRefreshToken = false;
  context.hasLiveAccessToken = false;
  context.authCode = '';
  context.refreshToken = '';
  context.initialAccessToken = '';
  context.issuedAccessToken = '';
  context.rotatedAccessToken = '';
  context.issuedBotId = '';
  context.disposableTokensToRevoke.length = 0;
  context.telemetry.length = 0;
  context.lastResponse = null;
}

/**
 * Verifies common HTTP response headers, traceability identifier, and latency SLA.
 * Delegates to the shared assertion primitive in usersHooks to eliminate duplication.
 */
export function assertOAuthHeadersAndSla(response: TimedAxiosResponse, maxSlaMs = 5000): void {
  assertCommonHeadersAndSla(response, maxSlaMs);
}

/**
 * Verifies OAuth 2.0 error responses (both RFC 6749 {"error"} and Notion gateway {"code"})
 * via the Core SchemaValidator with enriched status/payload failure diagnostics.
 */
export function assertOAuthErrorContract(
  response: TimedAxiosResponse,
  expectedStatus: number,
  expectedErrors: string | string[]
): void {
  const allowed = Array.isArray(expectedErrors) ? expectedErrors : [expectedErrors];
  expect(
    response.status,
    `Expected HTTP ${expectedStatus} (${allowed.join('|')}), received ${formatResponseDiagnostics(response)}`
  ).toBe(expectedStatus);
  assertOAuthHeadersAndSla(response);

  const validated = SchemaValidator.assertValid(OAuthErrorSchema, response.data);
  const actualErrorCode = 'error' in validated ? validated.error : validated.code;
  expect(
    allowed,
    `Expected OAuth error in [${allowed.join(', ')}], received ${formatResponseDiagnostics(response)}`
  ).toContain(actualErrorCode);
}
