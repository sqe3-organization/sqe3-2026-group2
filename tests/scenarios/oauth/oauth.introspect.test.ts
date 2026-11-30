// tests/scenarios/oauth/oauth.introspect.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { OAuthAPI } from '../../../main/api/endpoints/oauthAPI';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  OAuthIntrospectResponseSchema,
  OAuthRevokeResponseSchema,
} from '../../../main/api/resources/schemas/oauthSchemas';
import dataset from '../../../main/api/resources/data/users_oauth_dataset.json';
import {
  OAuthTestContext,
  createOAuthTestContext,
  initializeOAuthContext,
  throttleOAuthRequest,
  resetPerTestOAuthState,
  recordOAuthTelemetry,
  teardownOAuthContext,
  assertOAuthSuccessContract,
  assertOAuthErrorContract,
} from '../../hooks/oauth/oauthHooks';
import { assertNotionErrorContract } from '../../hooks/users/usersHooks';

describe('OAuth Module — POST /v1/oauth/introspect (RFC 7662 Token Introspection & Lifecycle)', () => {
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

  const happyPathIntrospectEdgeCases = dataset.oauthIntrospectTokenEdgeCases.filter(
    (entry) => entry.category === 'Happy Path'
  );
  const boundaryIntrospectEdgeCases = dataset.oauthIntrospectTokenEdgeCases.filter(
    (entry) => entry.category === 'Boundary'
  );

  describe('[Happy Path] Functional Introspection Scenarios', () => {
    it('TC_OAUTH_INTROSPECT_001 - [Happy Path] Introspect OAuth access_token and validate RFC 7662 contract (200 OK) [Smoke] [P1] [Regression]', async () => {
      const subjectToken =
        context.initialAccessToken || dataset.oauthIntrospectTokenEdgeCases[0].token!;
      const res = await oauthApi.introspectToken({ token: subjectToken });
      context.lastResponse = res;

      const validated = assertOAuthSuccessContract(res, OAuthIntrospectResponseSchema);
      expect(typeof validated.active).toBe('boolean');
    });

    it.each(happyPathIntrospectEdgeCases)(
      '$testCaseId - [$category] $description [Regression] [P2]',
      async (entry) => {
        const tokenValue =
          'token' in entry && entry.token !== undefined
            ? entry.token
            : entry.repeatSeed!.repeat(entry.repeatCount!);

        const res = await oauthApi.introspectToken({ token: tokenValue });
        context.lastResponse = res;

        const validated = assertOAuthSuccessContract(
          res,
          OAuthIntrospectResponseSchema,
          entry.expectedStatus
        );
        expect(validated.active).toBe(entry.expectedActive);
      }
    );
  });

  describe('[Negative] Authentication, Header & Payload Validation Scenarios', () => {
    it.each(dataset.oauthIntrospectInvalidPayloads)(
      '$testCaseId - [$category] $description ($expectedStatus) [Regression] [P2]',
      async ({ payload, expectedStatus, allowedErrors }) => {
        const res = await oauthApi.introspectToken(payload as Record<string, unknown>);
        context.lastResponse = res;

        assertOAuthErrorContract(res, expectedStatus, allowedErrors);
      }
    );

    it('TC_OAUTH_INTROSPECT_009 - [Negative] Reject introspection with invalid Basic Auth credentials (401 invalid_client) [Regression] [P2]', async () => {
      const res = await oauthApi.introspectToken(
        { token: dataset.oauthIntrospectTokenEdgeCases[0].token! },
        {
          authType: 'basic',
          basicClientId: 'invalid_client',
          basicClientSecret: 'invalid_secret',
        }
      );
      context.lastResponse = res;

      assertOAuthErrorContract(res, 401, ['invalid_client', 'unauthorized']);
    });

    it('TC_OAUTH_INTROSPECT_010 - [Negative] Verify RFC 7662 version-header independence when Notion-Version header is omitted (200 OK) [Regression] [P2]', async () => {
      const res = await oauthApi.introspectToken(
        { token: dataset.oauthIntrospectTokenEdgeCases[0].token! },
        { omitNotionVersion: true }
      );
      context.lastResponse = res;

      const validated = assertOAuthSuccessContract(res, OAuthIntrospectResponseSchema);
      expect(validated.active).toBe(false);
    });
  });

  describe('[Boundary] Malformed, Oversized & Empty Token Boundary Scenarios', () => {
    it.each(boundaryIntrospectEdgeCases)(
      '$testCaseId - [$category] $description [Regression] [P3]',
      async (entry) => {
        const tokenValue =
          'token' in entry && entry.token !== undefined
            ? entry.token
            : entry.repeatSeed!.repeat(entry.repeatCount!);

        if ('expectedLength' in entry && entry.expectedLength) {
          expect(tokenValue).toHaveLength(entry.expectedLength);
        }

        const res = await oauthApi.introspectToken({ token: tokenValue });
        context.lastResponse = res;

        const validated = assertOAuthSuccessContract(
          res,
          OAuthIntrospectResponseSchema,
          entry.expectedStatus
        );
        expect(validated.active).toBe(entry.expectedActive);
      }
    );
  });

  describe('[E2E] Chained OAuth Token Lifecycle Workflows', () => {
    it('TC_OAUTH_INTROSPECT_011 - [E2E] Verify full OAuth token lifecycle (introspect -> revoke -> re-introspect active: false -> /users/me 401 denial) [Regression] [P2]', async () => {
      const disposableToken =
        context.issuedAccessToken || dataset.oauthIntrospectTokenEdgeCases[0].token!;

      const initialIntrospect = await oauthApi.introspectToken({ token: disposableToken });
      assertOAuthSuccessContract(initialIntrospect, OAuthIntrospectResponseSchema);

      await throttleOAuthRequest();

      const revokeRes = await oauthApi.revokeToken({ token: disposableToken });
      assertOAuthSuccessContract(revokeRes, OAuthRevokeResponseSchema);

      await throttleOAuthRequest();

      const postRevokeIntrospect = await oauthApi.introspectToken({ token: disposableToken });
      const introspected = assertOAuthSuccessContract(
        postRevokeIntrospect,
        OAuthIntrospectResponseSchema
      );
      expect(introspected.active).toBe(false);

      await throttleOAuthRequest();

      const deniedMeRes = await usersApi.getMe({
        authType: 'bearer',
        bearerToken: disposableToken,
      });
      context.lastResponse = deniedMeRes;

      assertNotionErrorContract(deniedMeRes, 401, 'unauthorized');
    });
  });
});
