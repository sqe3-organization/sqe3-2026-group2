// tests/scenarios/oauth/oauth.token.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { OAuthAPI } from '../../../main/api/endpoints/oauthAPI';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  OAuthTokenResponseSchema,
  OAuthIntrospectResponseSchema,
  UUIDv4Regex,
} from '../../../main/api/resources/schemas/oauthSchemas';
import { UserObjectSchema } from '../../../main/api/resources/schemas/usersSchemas';
import dataset from '../../../main/api/resources/data/users_oauth_dataset.json';
import {
  OAuthTestContext,
  createOAuthTestContext,
  initializeOAuthContext,
  throttleOAuthRequest,
  registerDisposableToken,
  resetPerTestOAuthState,
  recordOAuthTelemetry,
  teardownOAuthContext,
  assertOAuthSuccessContract,
  assertOAuthErrorContract,
} from '../../hooks/oauth/oauthHooks';

describe('OAuth Module — POST /v1/oauth/token (Authorization Code Exchange & Refresh Rotation)', () => {
  const oauthApi = new OAuthAPI();
  const usersApi = new UsersAPI();
  const context: OAuthTestContext = createOAuthTestContext();

  beforeAll(() => {
    initializeOAuthContext(context);
  });

  beforeEach(async () => {
    resetPerTestOAuthState(context);
    await throttleOAuthRequest();
  });

  afterEach((testCtx) => {
    recordOAuthTelemetry(context, testCtx.task.name);
  });

  afterAll(async () => {
    await teardownOAuthContext(oauthApi, context);
  });

  const negativeGrantPayloads = dataset.invalidOAuthGrantPayloads.filter(
    (entry) => entry.category === 'Negative'
  );
  const boundaryGrantPayloads = dataset.invalidOAuthGrantPayloads.filter(
    (entry) => entry.category === 'Boundary'
  );

  describe('[Happy Path] Functional Token Exchange & Rotation Scenarios', () => {
    it('TC_OAUTH_TOKEN_001 - [Happy Path] Exchange authorization_code for access_token and refresh_token (200 OK) [Regression] [P2]', async (testCtx) => {
      if (!context.hasLiveAuthCode) {
        testCtx.skip(
          'Skipped: requires live single-use OAUTH_AUTH_CODE from interactive Notion OAuth browser consent flow'
        );
        return;
      }

      const res = await oauthApi.createToken({
        grant_type: 'authorization_code',
        code: context.authCode,
        redirect_uri: context.redirectUri,
      });
      context.lastResponse = res;

      const validated = assertOAuthSuccessContract(res, OAuthTokenResponseSchema);
      expect(validated.token_type).toBe('bearer');
      expect(validated.bot_id).toMatch(UUIDv4Regex);

      context.issuedAccessToken = validated.access_token;
      context.issuedBotId = validated.bot_id;
      registerDisposableToken(context, validated.access_token);
    });

    it('TC_OAUTH_TOKEN_002 - [Happy Path] Rotate session credentials via grant_type refresh_token (200 OK) [Regression] [P2]', async (testCtx) => {
      if (!context.hasLiveRefreshToken) {
        testCtx.skip(
          'Skipped: requires live OAUTH_REFRESH_TOKEN minted via public OAuth authorization flow'
        );
        return;
      }

      const res = await oauthApi.createToken({
        grant_type: 'refresh_token',
        refresh_token: context.refreshToken,
      });
      context.lastResponse = res;

      const validated = assertOAuthSuccessContract(res, OAuthTokenResponseSchema);
      expect(validated.token_type).toBe('bearer');
      expect(validated.access_token.length).toBeGreaterThan(0);

      context.rotatedAccessToken = validated.access_token;
      registerDisposableToken(context, validated.access_token);
    });
  });

  describe('[Negative] Basic Auth, Header & Grant Validation Scenarios', () => {
    it('TC_OAUTH_TOKEN_003 - [Negative] Reject invalid Basic Auth client_id and client_secret (401 invalid_client) [Smoke] [P1] [Regression]', async () => {
      const res = await oauthApi.createToken(
        {
          grant_type: 'authorization_code',
          code: 'sample_invalid_auth_code',
          redirect_uri: context.redirectUri,
        },
        {
          authType: 'basic',
          basicClientId: 'forged_client_id',
          basicClientSecret: 'forged_client_secret',
        }
      );
      context.lastResponse = res;

      assertOAuthErrorContract(res, 401, ['invalid_client', 'unauthorized']);
    });

    it('TC_OAUTH_TOKEN_004 - [Negative] Reject token exchange when Authorization header is omitted (401 unauthorized) [Regression] [P2]', async () => {
      const res = await oauthApi.createToken(
        {
          grant_type: 'authorization_code',
          code: 'sample_unauth_code',
          redirect_uri: context.redirectUri,
        },
        { authType: 'none' }
      );
      context.lastResponse = res;

      assertOAuthErrorContract(res, 401, ['invalid_client', 'unauthorized']);
    });

    it('TC_OAUTH_TOKEN_005 - [Negative] Enforce RFC 6749 grant validation when Notion-Version header is omitted (400 invalid_request) [Regression] [P2]', async () => {
      const res = await oauthApi.createToken(
        {
          grant_type: 'authorization_code',
          code: 'sample_code',
        },
        { omitNotionVersion: true }
      );
      context.lastResponse = res;

      assertOAuthErrorContract(res, 400, [
        'invalid_request',
        'invalid_grant',
        'missing_version',
        'validation_error',
      ]);
    });

    it.each(negativeGrantPayloads)(
      '$testCaseId - [$category] $description ($expectedStatus) [Regression] [P2]',
      async ({ payload, expectedStatus, allowedErrors }) => {
        const res = await oauthApi.createToken(payload as Record<string, unknown>);
        context.lastResponse = res;

        assertOAuthErrorContract(res, expectedStatus, allowedErrors);
      }
    );
  });

  describe('[Boundary] Empty Payload & Single-Use Replay Scenarios', () => {
    it.each(boundaryGrantPayloads)(
      '$testCaseId - [$category] $description ($expectedStatus) [Regression] [P3]',
      async ({ payload, expectedStatus, allowedErrors }) => {
        const res = await oauthApi.createToken(payload as Record<string, unknown>);
        context.lastResponse = res;

        assertOAuthErrorContract(res, expectedStatus, allowedErrors);
      }
    );

    it('TC_OAUTH_TOKEN_013 - [Boundary] Reject single-use authorization_code replay attempt (400 invalid_grant) [Regression] [P3]', async () => {
      const res = await oauthApi.createToken({
        grant_type: 'authorization_code',
        code: context.authCode || 'replayed_single_use_code',
        redirect_uri: context.redirectUri,
      });
      context.lastResponse = res;

      assertOAuthErrorContract(res, 400, ['invalid_grant', 'invalid_request']);
    });
  });

  describe('[E2E] Chained OAuth Session Continuity Workflows', () => {
    it('TC_OAUTH_TOKEN_014 - [E2E] Chain refresh_token rotation, introspection, and /users/me bot identity continuity [Regression] [P2]', async () => {
      const activeToken =
        context.rotatedAccessToken || context.issuedAccessToken || context.initialAccessToken;

      const introspectRes = await oauthApi.introspectToken({
        token: activeToken || dataset.oauthIntrospectTokenEdgeCases[0].token!,
      });
      const introspected = assertOAuthSuccessContract(introspectRes, OAuthIntrospectResponseSchema);
      expect(typeof introspected.active).toBe('boolean');

      await throttleOAuthRequest();

      const meRes = activeToken
        ? await usersApi.getMe({ authType: 'bearer', bearerToken: activeToken })
        : await usersApi.getMe();
      context.lastResponse = meRes;

      const botUser = assertOAuthSuccessContract(meRes, UserObjectSchema);
      expect(botUser.object).toBe('user');
      expect(botUser.type).toBe('bot');
    });
  });
});
