// tests/scenarios/oauth/oauth.e2e.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { OAuthAPI } from '../../../main/api/endpoints/oauthAPI';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  OAuthTokenResponseSchema,
  OAuthIntrospectResponseSchema,
  OAuthRevokeResponseSchema,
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
import { assertNotionErrorContract } from '../../hooks/users/usersHooks';

interface OAuthFlowState {
  failedStep?: string;
}

/**
 * Flow-level fail-fast guard (Lab 06, Activity 3).
 * Records the first failed step with `onTestFailed` and skips remaining dependent steps
 * in the same flow via `ctx.skip()` while still allowing `afterAll` teardown to revoke
 * any disposable tokens minted earlier in the flow.
 */
function useOAuthFlow(oauthApi: OAuthAPI, context: OAuthTestContext): OAuthFlowState {
  const flowState: OAuthFlowState = {};

  beforeAll(() => {
    initializeOAuthContext(context);
  });

  beforeEach(async (ctx) => {
    if (flowState.failedStep) {
      ctx.skip(`${flowState.failedStep} failed and the next steps depend on it`);
      return;
    }
    ctx.onTestFailed(() => {
      flowState.failedStep ??= ctx.task.name.split(' - ')[0];
    });
    resetPerTestOAuthState(context);
    await throttleOAuthRequest();
  });

  afterEach((ctx) => {
    recordOAuthTelemetry(context, ctx.task.name);
  });

  afterAll(async () => {
    await teardownOAuthContext(oauthApi, context);
  });

  return flowState;
}

describe('OAuth Module — Chained E2E Workflows (Lab 06 Activity 1.3)', { tags: ['oauth'] }, () => {
  describe('TC_OAUTH_E2E_001 — Chained OAuth 2.0 contract-resilience and token-lifecycle flow across all 3 OAuth endpoints', () => {
    const oauthApi = new OAuthAPI();
    const usersApi = new UsersAPI();
    const context: OAuthTestContext = createOAuthTestContext();
    useOAuthFlow(oauthApi, context);

    const probeToken = dataset.oauthIntrospectTokenEdgeCases[0].token!;
    const forgedBasicAuth = {
      authType: 'basic' as const,
      basicClientId: 'e2e_forged_client_id',
      basicClientSecret: 'e2e_forged_client_secret',
    };

    const state = {
      probeVerifiedInactive: false,
      liveAccessToken: '',
    };

    it(
      'TC_OAUTH_E2E_001_Step1 - [E2E] @smoke @P1 Reject forged Basic Auth with 401 invalid_client across POST /v1/oauth/token, /revoke, and /introspect [Smoke] [P1] [Regression]',
      { tags: ['e2e', 'p1'] },
      async () => {
        const tokenUnauth = await oauthApi.createToken(
          {
            grant_type: 'authorization_code',
            code: 'e2e_invalid_auth_code',
            redirect_uri: context.redirectUri,
          },
          forgedBasicAuth
        );
        assertOAuthErrorContract(tokenUnauth, 401, ['invalid_client', 'unauthorized']);

        await throttleOAuthRequest();
        const revokeUnauth = await oauthApi.revokeToken({ token: probeToken }, forgedBasicAuth);
        assertOAuthErrorContract(revokeUnauth, 401, ['invalid_client', 'unauthorized']);

        await throttleOAuthRequest();
        const introspectUnauth = await oauthApi.introspectToken(
          { token: probeToken },
          forgedBasicAuth
        );
        context.lastResponse = introspectUnauth;
        assertOAuthErrorContract(introspectUnauth, 401, ['invalid_client', 'unauthorized']);
      }
    );

    it(
      'TC_OAUTH_E2E_001_Step2 - [E2E] @P2 Reject invalid grant and missing-field payloads with 400 across all 3 OAuth endpoints [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        const badGrantRes = await oauthApi.createToken({
          grant_type: 'client_credentials',
        });
        assertOAuthErrorContract(badGrantRes, 400, [
          'unsupported_grant_type',
          'invalid_request',
          'validation_error',
        ]);

        await throttleOAuthRequest();
        const forgedCodeRes = await oauthApi.createToken({
          grant_type: 'authorization_code',
          code: '00000000-e2e-forged-code',
          redirect_uri: context.redirectUri,
        });
        assertOAuthErrorContract(forgedCodeRes, 400, [
          'invalid_grant',
          'invalid_request',
          'validation_error',
        ]);

        await throttleOAuthRequest();
        const revokeMissingTokenRes = await oauthApi.revokeToken({});
        assertOAuthErrorContract(revokeMissingTokenRes, 400, [
          'validation_error',
          'invalid_request',
        ]);

        await throttleOAuthRequest();
        const introspectMissingTokenRes = await oauthApi.introspectToken({});
        context.lastResponse = introspectMissingTokenRes;
        assertOAuthErrorContract(introspectMissingTokenRes, 400, [
          'validation_error',
          'invalid_request',
        ]);
      }
    );

    it(
      'TC_OAUTH_E2E_001_Step3 - [E2E] @P2 Verify RFC 7662 introspection (200 active: false) and RFC 7009 idempotent revocation (200 OK) chain on unknown token [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        const preIntrospectRes = await oauthApi.introspectToken({ token: probeToken });
        const preIntrospect = assertOAuthSuccessContract(
          preIntrospectRes,
          OAuthIntrospectResponseSchema
        );
        expect(preIntrospect.active).toBe(false);

        await throttleOAuthRequest();
        const revokeRes = await oauthApi.revokeToken({ token: probeToken });
        assertOAuthSuccessContract(revokeRes, OAuthRevokeResponseSchema);

        await throttleOAuthRequest();
        const postIntrospectRes = await oauthApi.introspectToken({ token: probeToken });
        context.lastResponse = postIntrospectRes;
        const postIntrospect = assertOAuthSuccessContract(
          postIntrospectRes,
          OAuthIntrospectResponseSchema
        );
        expect(postIntrospect.active).toBe(false);
        state.probeVerifiedInactive = true;
      }
    );

    it(
      'TC_OAUTH_E2E_001_Step4 - [E2E] @P2 Execute live OAuth token lifecycle when env credentials are provisioned, or verify cross-module 401/200 session isolation [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        expect(state.probeVerifiedInactive, 'Step 3 must confirm inactive probe token').toBe(true);

        if (context.hasLiveAuthCode || context.hasLiveRefreshToken) {
          const exchangeBody = context.hasLiveAuthCode
            ? {
                grant_type: 'authorization_code',
                code: context.authCode,
                redirect_uri: context.redirectUri,
              }
            : {
                grant_type: 'refresh_token',
                refresh_token: context.refreshToken,
              };

          const tokenRes = await oauthApi.createToken(exchangeBody);
          const minted = assertOAuthSuccessContract(tokenRes, OAuthTokenResponseSchema);
          expect(minted.token_type).toBe('bearer');
          expect(minted.bot_id).toMatch(UUIDv4Regex);

          state.liveAccessToken = minted.access_token;
          registerDisposableToken(context, minted.access_token);

          await throttleOAuthRequest();
          const activeIntrospectRes = await oauthApi.introspectToken({
            token: state.liveAccessToken,
          });
          const activeIntrospect = assertOAuthSuccessContract(
            activeIntrospectRes,
            OAuthIntrospectResponseSchema
          );
          expect(activeIntrospect.active).toBe(true);

          await throttleOAuthRequest();
          const liveRevokeRes = await oauthApi.revokeToken({ token: state.liveAccessToken });
          assertOAuthSuccessContract(liveRevokeRes, OAuthRevokeResponseSchema);

          await throttleOAuthRequest();
          const revokedCheckRes = await oauthApi.introspectToken({ token: state.liveAccessToken });
          context.lastResponse = revokedCheckRes;
          const revokedCheck = assertOAuthSuccessContract(
            revokedCheckRes,
            OAuthIntrospectResponseSchema
          );
          expect(revokedCheck.active).toBe(false);
        } else {
          // Deterministic cross-module isolation verification when single-use interactive OAuth code is absent
          const deniedRes = await usersApi.getMe({
            authType: 'bearer',
            bearerToken: probeToken,
          });
          assertNotionErrorContract(deniedRes, 401, 'unauthorized');

          await throttleOAuthRequest();
          const healthyMeRes = await usersApi.getMe();
          context.lastResponse = healthyMeRes;
          const botUser = assertOAuthSuccessContract(healthyMeRes, UserObjectSchema);
          expect(botUser.object).toBe('user');
          expect(botUser.type).toBe('bot');
          expect(botUser.id).toMatch(UUIDv4Regex);
        }
      }
    );
  });
});
