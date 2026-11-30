// tests/scenarios/users/users.list.test.ts
import { describe, it, expect, beforeAll, beforeEach, afterEach, afterAll } from 'vitest';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  PaginatedUsersListSchema,
  UserObjectSchema,
  UUIDv4Regex,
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
  assertSchemaSuccessContract,
  assertNotionErrorContract,
} from '../../hooks/users/usersHooks';

describe('Users Module — GET /v1/users (List Workspace Users & Pagination Boundaries)', () => {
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

  describe('[Happy Path] Functional & Pagination Scenarios', () => {
    it('TC_USERS_LIST_001 - [Happy Path] List workspace users with default pagination (200 OK) [Smoke] [P1] [Regression]', async () => {
      const res = await usersApi.listUsers();
      context.lastResponse = res;

      const validated = assertSchemaSuccessContract(res, PaginatedUsersListSchema);
      expect(validated.results.length).toBeGreaterThan(0);
    });

    it('TC_USERS_LIST_002 - [Happy Path] Traverse cursor-based pagination using context nextCursor (200 OK) [Regression] [P2]', async () => {
      const params: { page_size: number; start_cursor?: string } = { page_size: 1 };
      if (context.nextCursor) {
        params.start_cursor = context.nextCursor;
      }

      const res = await usersApi.listUsers(params);
      context.lastResponse = res;

      const validated = assertSchemaSuccessContract(res, PaginatedUsersListSchema);
      expect(validated.results.length).toBeGreaterThan(0);

      if (context.firstPageUserId && context.nextCursor) {
        expect(validated.results[0].id).not.toBe(context.firstPageUserId);
      }
    });
  });

  describe('[Negative] Query Validation & Authentication Scenarios', () => {
    it.each(dataset.pageSizeInvalidBoundaries)(
      '$testCaseId - [$category] $description ($expectedStatus $expectedCode) [Regression] [P2]',
      async ({ pageSize, expectedStatus, expectedCode }) => {
        const res = await usersApi.listUsers({ page_size: pageSize });
        context.lastResponse = res;

        assertNotionErrorContract(res, expectedStatus, expectedCode);
      }
    );

    it.each(dataset.invalidStartCursors)(
      '$testCaseId - [$category] $description ($expectedStatus $expectedCode) [Regression] [P2]',
      async ({ startCursor, expectedStatus, expectedCode }) => {
        const res = await usersApi.listUsers({ start_cursor: startCursor });
        context.lastResponse = res;

        assertNotionErrorContract(res, expectedStatus, expectedCode);
      }
    );

    it('TC_USERS_LIST_012 - [Negative] Reject listing users with invalid Bearer token (401 unauthorized) [Regression] [P2]', async () => {
      const res = await usersApi.listUsers(undefined, {
        authType: 'bearer',
        bearerToken: dataset.invalidBearerTokens[0].token,
      });
      context.lastResponse = res;

      assertNotionErrorContract(res, 401, 'unauthorized');
    });

    it('TC_USERS_LIST_013 - [Negative] Reject listing users when Notion-Version header is omitted (400 missing_version) [Regression] [P2]', async () => {
      const res = await usersApi.listUsers(undefined, {
        omitNotionVersion: true,
      });
      context.lastResponse = res;

      assertNotionErrorContract(res, 400, 'missing_version');
    });
  });

  describe('[Boundary] Pagination Limit Boundary Scenarios', () => {
    it.each(dataset.pageSizeValidBoundaries)(
      '$testCaseId - [$category] $description ($expectedStatus OK) [Regression] [P3]',
      async ({ pageSize, expectedStatus, maxResultsLength }) => {
        const res = await usersApi.listUsers({ page_size: pageSize });
        context.lastResponse = res;

        const validated = assertSchemaSuccessContract(
          res,
          PaginatedUsersListSchema,
          expectedStatus
        );
        expect(validated.results.length).toBeLessThanOrEqual(maxResultsLength);
        if (pageSize === 1) {
          expect(validated.results.length).toBe(1);
        }
      }
    );

    it.each(dataset.pageSizeClampedBoundaries)(
      '$testCaseId - [$category] $description ($expectedStatus OK) [Regression] [P3]',
      async ({ pageSize, expectedStatus, maxResultsLength }) => {
        const res = await usersApi.listUsers({ page_size: pageSize });
        context.lastResponse = res;

        const validated = assertSchemaSuccessContract(
          res,
          PaginatedUsersListSchema,
          expectedStatus
        );
        expect(validated.results.length).toBeLessThanOrEqual(maxResultsLength);
      }
    );
  });

  describe('[E2E] Chained Directory Traversal Workflows', () => {
    it('TC_USERS_LIST_014 - [E2E] Chain directory page 1 discovery, page 2 cursor traversal, and individual profile lookup [Regression] [P2]', async () => {
      const page1Res = await usersApi.listUsers({ page_size: 1 });
      const page1 = assertSchemaSuccessContract(page1Res, PaginatedUsersListSchema);
      expect(page1.results).toHaveLength(1);

      const discoveredUserId = page1.results[0].id;
      expect(discoveredUserId).toMatch(UUIDv4Regex);

      await throttleUsersRequest();

      if (page1.has_more && page1.next_cursor) {
        const page2Res = await usersApi.listUsers({
          page_size: 1,
          start_cursor: page1.next_cursor,
        });
        const page2 = assertSchemaSuccessContract(page2Res, PaginatedUsersListSchema);
        expect(page2.results.length).toBeGreaterThan(0);
        expect(page2.results[0].id).not.toBe(discoveredUserId);

        await throttleUsersRequest();
      }

      const profileRes = await usersApi.getUser(discoveredUserId);
      context.lastResponse = profileRes;

      const profile = assertSchemaSuccessContract(profileRes, UserObjectSchema);
      expect(profile.id).toBe(discoveredUserId);
    });
  });
});
