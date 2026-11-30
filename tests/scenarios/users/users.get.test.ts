// tests/scenarios/users/users.get.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  UserObjectSchema,
  UUIDv4Regex,
  CompactHex32Regex,
} from '../../../main/api/resources/schemas/usersSchemas';
import dataset from '../../../main/api/resources/data/users_oauth_dataset.json';
import {
  UsersTestContext,
  createUsersTestContext,
  seedUsersContext,
  throttleUsersRequest,
  resetPerTestUsersState,
  recordUsersTelemetry,
  cleanupUsersContext,
  getRestrictedIntegrationToken,
  assertSchemaSuccessContract,
  assertNotionErrorContract,
} from '../../hooks/users/usersHooks';

describe('Users Module — GET /v1/users/{user_id} (Retrieve a Specific User)', () => {
  const usersApi = new UsersAPI();
  const context: UsersTestContext = createUsersTestContext();

  beforeAll(async () => {
    await seedUsersContext(usersApi, context);
  });

  beforeEach(async () => {
    resetPerTestUsersState(context);
    await throttleUsersRequest();
  });

  afterEach((testCtx) => {
    recordUsersTelemetry(context, testCtx.task.name);
  });

  afterAll(() => {
    cleanupUsersContext(context);
  });

  const negativeUserIds = dataset.invalidUserIds.filter((entry) => entry.category === 'Negative');
  const boundaryUserIds = dataset.invalidUserIds.filter((entry) => entry.category === 'Boundary');

  describe('[Happy Path] Functional Scenarios', () => {
    it('TC_USERS_GET_001 - [Happy Path] Retrieve workspace user profile via seeded canonical UUIDv4 (200 OK) [Smoke] [P1] [Regression]', async () => {
      expect(context.targetUserId).toMatch(UUIDv4Regex);

      const res = await usersApi.getUser(context.targetUserId);
      context.lastResponse = res;

      const validated = assertSchemaSuccessContract(res, UserObjectSchema);
      expect(validated.id).toBe(context.targetUserId);
      expect(['person', 'bot']).toContain(validated.type);
    });

    it('TC_USERS_GET_002 - [Happy Path] Retrieve bot user profile via seeded botUserId (200 OK) [Regression] [P2]', async () => {
      expect(context.botUserId).toMatch(UUIDv4Regex);

      const res = await usersApi.getUser(context.botUserId);
      context.lastResponse = res;

      const validated = assertSchemaSuccessContract(res, UserObjectSchema);
      expect(validated.id).toBe(context.botUserId);
      expect(validated.type).toBe('bot');
    });
  });

  describe('[Negative] Validation, Authentication & Capability Scenarios', () => {
    it.each(negativeUserIds)(
      '$testCaseId - [$category] $description ($expectedStatus $expectedCode) [Regression] [P2]',
      async ({ userId, expectedStatus, expectedCode }) => {
        const res = await usersApi.getUser(userId);
        context.lastResponse = res;

        assertNotionErrorContract(res, expectedStatus, expectedCode);
      }
    );

    it('TC_USERS_GET_012 - [Negative] Reject query with invalid Bearer token (401 unauthorized) [Regression] [P2]', async () => {
      const res = await usersApi.getUser(context.targetUserId, {
        authType: 'bearer',
        bearerToken: dataset.invalidBearerTokens[0].token,
      });
      context.lastResponse = res;

      assertNotionErrorContract(res, 401, 'unauthorized');
    });

    it('TC_USERS_GET_013 - [Negative] Reject query when Notion-Version header is omitted (400 missing_version) [Regression] [P2]', async () => {
      const res = await usersApi.getUser(context.targetUserId, {
        omitNotionVersion: true,
      });
      context.lastResponse = res;

      assertNotionErrorContract(res, 400, 'missing_version');
    });

    it('TC_USERS_GET_014 - [Negative] Reject query when token lacks Read User Information capability (403 restricted_resource) [Regression] [P2]', async () => {
      const res = await usersApi.getUser(context.targetUserId, {
        authType: 'bearer',
        bearerToken: getRestrictedIntegrationToken(),
      });
      context.lastResponse = res;

      assertNotionErrorContract(res, 403, 'restricted_resource');
    });
  });

  describe('[Boundary] UUID Format & Length Boundary Scenarios', () => {
    it('TC_USERS_GET_003 - [Boundary] Accept compact 32-char hex UUID and normalize response to 36-char UUIDv4 (200 OK) [Regression] [P3]', async () => {
      expect(context.compactUserId).toMatch(CompactHex32Regex);

      const res = await usersApi.getUser(context.compactUserId);
      context.lastResponse = res;

      const validated = assertSchemaSuccessContract(res, UserObjectSchema);
      expect(validated.id).toHaveLength(36);
      expect(validated.id).toMatch(UUIDv4Regex);
      expect(validated.id.replace(/-/g, '').toLowerCase()).toBe(
        context.compactUserId.toLowerCase()
      );
      expect(validated.id).toBe(context.targetUserId);
    });

    it.each(boundaryUserIds)(
      '$testCaseId - [$category] $description ($expectedStatus $expectedCode) [Regression] [P3]',
      async ({ userId, expectedStatus, expectedCode }) => {
        const res = await usersApi.getUser(userId);
        context.lastResponse = res;

        assertNotionErrorContract(res, expectedStatus, expectedCode);
      }
    );
  });

  describe('[E2E] Chained User Lookup Workflows', () => {
    it('TC_USERS_GET_015 - [E2E] Verify hyphenated vs compact UUID profile equivalence and 401 denial on discovered user [Regression] [P2]', async () => {
      const hyphenatedRes = await usersApi.getUser(context.targetUserId);
      const baseline = assertSchemaSuccessContract(hyphenatedRes, UserObjectSchema);

      await throttleUsersRequest();

      const compactRes = await usersApi.getUser(context.compactUserId);
      const normalized = assertSchemaSuccessContract(compactRes, UserObjectSchema);

      expect(normalized.id).toBe(baseline.id);
      expect(normalized.name).toBe(baseline.name);
      expect(normalized.type).toBe(baseline.type);

      await throttleUsersRequest();

      const deniedRes = await usersApi.getUser(context.targetUserId, {
        authType: 'bearer',
        bearerToken: dataset.invalidBearerTokens[0].token,
      });
      context.lastResponse = deniedRes;

      assertNotionErrorContract(deniedRes, 401, 'unauthorized');
    });
  });
});
