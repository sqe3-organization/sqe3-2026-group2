// tests/scenarios/users/users.e2e.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  UserObjectSchema,
  PaginatedUsersListSchema,
  UUIDv4Regex,
  CompactHex32Regex,
} from '../../../main/api/resources/schemas/usersSchemas';
import dataset from '../../../main/api/resources/data/users_oauth_dataset.json';
import {
  UsersTestContext,
  createUsersTestContext,
  throttleUsersRequest,
  resetPerTestUsersState,
  recordUsersTelemetry,
  cleanupUsersContext,
  getRestrictedIntegrationToken,
  isPlaceholderSecret,
  assertSchemaSuccessContract,
  assertNotionErrorContract,
} from '../../hooks/users/usersHooks';

interface UsersFlowState {
  failedStep?: string;
}

/**
 * Flow-level fail-fast guard (Lab 06, Activity 3).
 * Mirrors `useFlow()` in `pages.e2e.test.ts`: records the first failed step with `onTestFailed`
 * and skips remaining dependent steps in the same flow via `ctx.skip()` instead of failing in cascade.
 */
function useUsersFlow(context: UsersTestContext): UsersFlowState {
  const flowState: UsersFlowState = {};

  beforeAll(() => {
    resetPerTestUsersState(context);
  });

  beforeEach(async (ctx) => {
    if (flowState.failedStep) {
      ctx.skip(`${flowState.failedStep} failed and the next steps depend on it`);
      return;
    }
    ctx.onTestFailed(() => {
      flowState.failedStep ??= ctx.task.name.split(' - ')[0];
    });
    resetPerTestUsersState(context);
    await throttleUsersRequest();
  });

  afterEach((ctx) => {
    recordUsersTelemetry(context, ctx.task.name);
  });

  afterAll(() => {
    cleanupUsersContext(context);
  });

  return flowState;
}

/**
 * Derives a valid UUIDv4-formatted ID guaranteed to differ from a real workspace user ID
 * by flipping the final hexadecimal character.
 */
function deriveNonExistentUuid(existingId: string): string {
  const lastChar = existingId.slice(-1).toLowerCase();
  const replacement = lastChar === '0' ? '1' : '0';
  return `${existingId.slice(0, -1)}${replacement}`;
}

describe('Users Module — Chained E2E Workflows (Lab 06 Activity 1.3)', { tags: ['users'] }, () => {
  describe('TC_USERS_E2E_001 — Full read-only discovery, error-resilience, and integrity flow across all 3 Users endpoints', () => {
    const usersApi = new UsersAPI();
    const context: UsersTestContext = createUsersTestContext();
    useUsersFlow(context);

    const state = {
      botUserId: '',
      botName: null as string | null,
      discoveredUserId: '',
      discoveredUserType: '' as 'person' | 'bot' | '',
      discoveredUserName: null as string | null,
      discoveredCompactId: '',
      nonExistentUserId: '',
    };

    const invalidBearerOptions = {
      authType: 'bearer' as const,
      bearerToken: dataset.invalidBearerTokens[0].token,
    };

    it(
      'TC_USERS_E2E_001_Step1 - [E2E] @smoke @P1 GET /v1/users/me returns authenticated bot user and stores botUserId [Smoke] [P1] [Regression]',
      { tags: ['e2e', 'p1'] },
      async () => {
        const meRes = await usersApi.getMe();
        context.lastResponse = meRes;

        const bot = assertSchemaSuccessContract(meRes, UserObjectSchema);
        expect(bot.object).toBe('user');
        expect(bot.type).toBe('bot');
        expect(bot.id).toMatch(UUIDv4Regex);

        state.botUserId = bot.id;
        state.botName = bot.name ?? null;
        context.botUserId = bot.id;
      }
    );

    it(
      'TC_USERS_E2E_001_Step2 - [E2E] @P2 Paginate GET /v1/users?page_size=1, follow start_cursor, and lookup discovered user by canonical and compact UUID [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        expect(state.botUserId, 'Step 1 must populate botUserId').toMatch(UUIDv4Regex);

        const page1Res = await usersApi.listUsers({ page_size: 1 });
        const page1 = assertSchemaSuccessContract(page1Res, PaginatedUsersListSchema);
        expect(page1.results).toHaveLength(1);

        const firstUser = page1.results[0];
        state.discoveredUserId = firstUser.id;
        state.discoveredUserType = firstUser.type;
        state.discoveredUserName = firstUser.name ?? null;
        state.discoveredCompactId = firstUser.id.replace(/-/g, '');
        state.nonExistentUserId = deriveNonExistentUuid(firstUser.id);

        expect(state.discoveredUserId).toMatch(UUIDv4Regex);
        expect(state.discoveredCompactId).toMatch(CompactHex32Regex);

        if (page1.has_more && page1.next_cursor) {
          await throttleUsersRequest();
          const page2Res = await usersApi.listUsers({
            page_size: 1,
            start_cursor: page1.next_cursor,
          });
          const page2 = assertSchemaSuccessContract(page2Res, PaginatedUsersListSchema);
          expect(page2.results.length).toBeGreaterThan(0);
          expect(page2.results[0].id).not.toBe(state.discoveredUserId);
        }

        await throttleUsersRequest();
        const canonicalRes = await usersApi.getUser(state.discoveredUserId);
        const canonicalUser = assertSchemaSuccessContract(canonicalRes, UserObjectSchema);
        expect(canonicalUser.id).toBe(state.discoveredUserId);
        expect(canonicalUser.type).toBe(state.discoveredUserType);

        await throttleUsersRequest();
        const compactRes = await usersApi.getUser(state.discoveredCompactId);
        context.lastResponse = compactRes;
        const compactUser = assertSchemaSuccessContract(compactRes, UserObjectSchema);
        expect(compactUser.id).toBe(canonicalUser.id);
        expect(compactUser.type).toBe(canonicalUser.type);
        expect(compactUser.name ?? null).toBe(canonicalUser.name ?? null);
      }
    );

    it(
      'TC_USERS_E2E_001_Step3 - [E2E] @P2 Exercise 401 unauthorized across all 3 Users endpoints (and 403 restricted_resource when RESTRICTED_TOKEN is configured) [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        expect(state.discoveredUserId, 'Step 2 must populate discoveredUserId').toMatch(
          UUIDv4Regex
        );

        const unauthMe = await usersApi.getMe(invalidBearerOptions);
        assertNotionErrorContract(unauthMe, 401, 'unauthorized');

        await throttleUsersRequest();
        const unauthGet = await usersApi.getUser(state.discoveredUserId, invalidBearerOptions);
        assertNotionErrorContract(unauthGet, 401, 'unauthorized');

        await throttleUsersRequest();
        const unauthList = await usersApi.listUsers({ page_size: 1 }, invalidBearerOptions);
        context.lastResponse = unauthList;
        assertNotionErrorContract(unauthList, 401, 'unauthorized');

        const restrictedToken = getRestrictedIntegrationToken();
        if (!isPlaceholderSecret(restrictedToken)) {
          await throttleUsersRequest();
          const forbiddenGet = await usersApi.getUser(state.discoveredUserId, {
            authType: 'bearer',
            bearerToken: restrictedToken,
          });
          assertNotionErrorContract(forbiddenGet, 403, 'restricted_resource');

          await throttleUsersRequest();
          const forbiddenList = await usersApi.listUsers(
            { page_size: 1 },
            {
              authType: 'bearer',
              bearerToken: restrictedToken,
            }
          );
          context.lastResponse = forbiddenList;
          assertNotionErrorContract(forbiddenList, 403, 'restricted_resource');
        }
      }
    );

    it(
      'TC_USERS_E2E_001_Step4 - [E2E] @P2 Exercise 404 object_not_found and 400 validation/missing_version errors across Users endpoints [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        expect(state.nonExistentUserId, 'Step 2 must derive nonExistentUserId').toMatch(
          UUIDv4Regex
        );

        // 404 object_not_found on GET /v1/users/{user_id} with derived non-existent UUID
        const notFoundRes = await usersApi.getUser(state.nonExistentUserId);
        assertNotionErrorContract(notFoundRes, 404, 'object_not_found');

        // 400 validation_error on GET /v1/users/{user_id} with malformed ID
        await throttleUsersRequest();
        const badIdRes = await usersApi.getUser('malformed-e2e-user-id');
        assertNotionErrorContract(badIdRes, 400, 'validation_error');

        // 400 validation_error on GET /v1/users with invalid start_cursor and non-numeric page_size
        await throttleUsersRequest();
        const badCursorRes = await usersApi.listUsers({ start_cursor: 'invalid-e2e-cursor' });
        assertNotionErrorContract(badCursorRes, 400, 'validation_error');

        await throttleUsersRequest();
        const badPageSizeRes = await usersApi.listUsers({ page_size: 'abc' });
        assertNotionErrorContract(badPageSizeRes, 400, 'validation_error');

        // 400 missing_version on GET /v1/users/me when Notion-Version header is omitted
        await throttleUsersRequest();
        const missingVersionMeRes = await usersApi.getMe({ omitNotionVersion: true });
        context.lastResponse = missingVersionMeRes;
        assertNotionErrorContract(missingVersionMeRes, 400, 'missing_version');
      }
    );

    it(
      'TC_USERS_E2E_001_Step5 - [E2E] @P2 Re-read original discovered user and bot user to confirm read-only integrity and zero side effects [Regression] [P2]',
      { tags: ['e2e', 'p2'] },
      async () => {
        expect(state.discoveredUserId).toMatch(UUIDv4Regex);
        expect(state.botUserId).toMatch(UUIDv4Regex);

        const rereadUserRes = await usersApi.getUser(state.discoveredUserId);
        const rereadUser = assertSchemaSuccessContract(rereadUserRes, UserObjectSchema);
        expect(rereadUser.id).toBe(state.discoveredUserId);
        expect(rereadUser.type).toBe(state.discoveredUserType);
        expect(rereadUser.name ?? null).toBe(state.discoveredUserName);

        await throttleUsersRequest();
        const rereadBotRes = await usersApi.getMe();
        context.lastResponse = rereadBotRes;
        const rereadBot = assertSchemaSuccessContract(rereadBotRes, UserObjectSchema);
        expect(rereadBot.id).toBe(state.botUserId);
        expect(rereadBot.name ?? null).toBe(state.botName);
      }
    );
  });
});
