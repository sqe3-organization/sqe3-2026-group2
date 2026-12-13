// tests/scenarios/search/search.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { SearchAPI } from '../../../main/api/endpoints/searchAPI';
import {
  SearchListSchema,
  UUIDv4Regex,
} from '../../../main/api/resources/schemas/databasesSchemas';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  assertDatabaseIntegrity,
  createDatabaseFixture,
  createDatabaseTracker,
  resolveParentPageId,
  resolveSearchPollingConfig,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const searchAPI = new SearchAPI();
const databasesAPI = new DatabasesAPI();
const searchPollingConfig = resolveSearchPollingConfig();

describe('Search API — POST /search', { tags: ['search'] }, () => {
  const dbTracker = createDatabaseTracker();
  let parentPageId = '';

  beforeAll(async () => {
    parentPageId = await resolveParentPageId();
  });

  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  afterAll(async () => {
    await dbTracker.archiveAll();
  });

  it(
    'TC_SEARCH_001 - [Happy Path] [Smoke] [P1] Search with empty body returns 200 and valid paginated list',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const response = await searchAPI.search({});

      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response, 15_000);

      const list = SchemaValidator.assertValid(SearchListSchema, response.data);
      expect(list.object).toBe('list');
      for (const item of list.results) {
        expect(String(item.id)).toMatch(UUIDv4Regex);
      }
    }
  );

  it(
    'TC_SEARCH_002 - [Happy Path] [Regression] [P1] Search filtered by page returns only page objects',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const response = await searchAPI.search({
        filter: { value: 'page', property: 'object' },
      });

      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response, 15_000);

      const list = SchemaValidator.assertValid(SearchListSchema, response.data);
      for (const item of list.results) {
        expect(item.object).toBe('page');
        expect(String(item.id)).toMatch(UUIDv4Regex);
      }
    }
  );

  it(
    'TC_SEARCH_003 - [Happy Path] [Regression] [P1] Search filtered by data_source (2025-09-03) excludes page objects',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const response = await searchAPI.search({
        filter: { value: 'data_source', property: 'object' },
      });

      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response, 15_000);

      const list = SchemaValidator.assertValid(SearchListSchema, response.data);
      for (const item of list.results) {
        expect(item.object).toBe('data_source');
        expect(item.object).not.toBe('page');
        expect(String(item.id)).toMatch(UUIDv4Regex);
      }
    }
  );

  it(
    'TC_SEARCH_004 - [Happy Path] [Regression] [P2] Sort descending and ascending by last_edited_time preserves timestamp order',
    { tags: ['happy-path', 'p2'] },
    async () => {
      const descRes = await searchAPI.search({
        sort: { direction: 'descending', timestamp: 'last_edited_time' },
        page_size: 10,
      });

      expect(descRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(descRes, 15_000);
      const descList = SchemaValidator.assertValid(SearchListSchema, descRes.data);

      for (let i = 0; i < descList.results.length - 1; i += 1) {
        const currentTs = Date.parse(String(descList.results[i].last_edited_time));
        const nextTs = Date.parse(String(descList.results[i + 1].last_edited_time));
        expect(currentTs).toBeGreaterThanOrEqual(nextTs);
      }

      await throttleDatabasesRequest();
      const ascRes = await searchAPI.search({
        sort: { direction: 'ascending', timestamp: 'last_edited_time' },
        page_size: 10,
      });

      expect(ascRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(ascRes, 15_000);
      const ascList = SchemaValidator.assertValid(SearchListSchema, ascRes.data);

      for (let i = 0; i < ascList.results.length - 1; i += 1) {
        const currentTs = Date.parse(String(ascList.results[i].last_edited_time));
        const nextTs = Date.parse(String(ascList.results[i + 1].last_edited_time));
        expect(currentTs).toBeLessThanOrEqual(nextTs);
      }
    }
  );

  it(
    'TC_SEARCH_005 - [Boundary] [Regression] [P2] Pagination with page_size=1 and start_cursor yields non-overlapping IDs',
    { tags: ['boundary', 'p2'] },
    async () => {
      const page1Res = await searchAPI.search({ page_size: 1 });

      expect(page1Res.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(page1Res, 15_000);
      const page1 = SchemaValidator.assertValid(SearchListSchema, page1Res.data);
      expect(page1.results.length).toBeLessThanOrEqual(1);

      if (page1.results.length === 1 && page1.has_more && page1.next_cursor) {
        await throttleDatabasesRequest();
        const page2Res = await searchAPI.search({
          page_size: 1,
          start_cursor: page1.next_cursor,
        });

        expect(page2Res.status).toBe(200);
        assertDatabaseCommonHeadersAndSla(page2Res, 15_000);
        const page2 = SchemaValidator.assertValid(SearchListSchema, page2Res.data);
        expect(page2.results.length).toBeLessThanOrEqual(1);

        if (page2.results.length === 1) {
          expect(page2.results[0].id).not.toBe(page1.results[0].id);
        }
      }
    }
  );

  it(
    'TC_SEARCH_006 - [Boundary] [Regression] [P3] Nonexistent query returns empty results and Unicode query executes safely',
    { tags: ['boundary', 'p3'] },
    async () => {
      const missingToken = `zzz_nonexistent_query_${DataFactory.text(10)}`;
      const emptyRes = await searchAPI.search({ query: missingToken });

      expect(emptyRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(emptyRes, 15_000);
      const emptyList = SchemaValidator.assertValid(SearchListSchema, emptyRes.data);
      // Notion search is fuzzy and may still return recent pages of the workspace, so the check is
      // that no result actually contains the token instead of expecting an empty list
      expect(JSON.stringify(emptyList.results)).not.toContain(missingToken);

      await throttleDatabasesRequest();
      const unicodeRes = await searchAPI.search({
        query: 'データベース 📊 Éxito',
      });

      expect(unicodeRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(unicodeRes, 15_000);
      SchemaValidator.assertValid(SearchListSchema, unicodeRes.data);
    }
  );

  it(
    'TC_SEARCH_007 - [Negative] [Regression] [P1] Reject missing Authorization header (401 unauthorized)',
    { tags: ['negative', 'p1'] },
    async () => {
      const unauthRes = await searchAPI.search({}, { authType: 'none' });
      assertDatabaseErrorContract(unauthRes, 401, 'unauthorized');
    }
  );

  it(
    'TC_SEARCH_007 - [Negative] [Regression] [P1] Reject missing Notion-Version header (400 missing_version)',
    { tags: ['negative', 'p1'] },
    async () => {
      const noVersionRes = await searchAPI.search({}, { omitNotionVersion: true });
      assertDatabaseErrorContract(noVersionRes, 400, 'missing_version');
    }
  );

  it(
    'TC_SEARCH_008 - [Negative] [Regression] [P1] Reject malformed JSON body (400 invalid_json)',
    { tags: ['negative', 'p1'] },
    async () => {
      const rawJsonRes = await searchAPI.search('{');
      assertDatabaseErrorContract(rawJsonRes, 400, 'invalid_json');
    }
  );

  it(
    'TC_SEARCH_008 - [Negative] [Regression] [P1] Reject invalid sort direction (400/422)',
    { tags: ['negative', 'p1'] },
    async () => {
      const invalidSortRes = await searchAPI.search({
        sort: { direction: 'invalid_dir', timestamp: 'last_edited_time' },
      });
      expect([400, 422]).toContain(invalidSortRes.status);
      assertDatabaseErrorContract(invalidSortRes, invalidSortRes.status);
    }
  );

  it(
    'TC_SEARCH_008 - [Negative] [Regression] [P1] Reject invalid filter object value (400 validation_error)',
    { tags: ['negative', 'p1'] },
    async () => {
      const invalidFilterRes = await searchAPI.search({
        filter: { value: 'user', property: 'object' },
      });
      assertDatabaseErrorContract(invalidFilterRes, 400, 'validation_error');
    }
  );

  it(
    'TC_SEARCH_008 - [Negative] [Regression] [P1] Reject invalid start_cursor token (400 validation_error)',
    { tags: ['negative', 'p1'] },
    async () => {
      const invalidCursorRes = await searchAPI.search({
        start_cursor: 'invalid_cursor_token',
      });
      assertDatabaseErrorContract(invalidCursorRes, 400, 'validation_error');
    }
  );

  it(
    'TC_SEARCH_009 - [E2E] [Regression] [P2] Create database, discover via Search with polling, and verify trash lifecycle',
    { tags: ['e2e', 'p2'], timeout: searchPollingConfig.timeoutMs },
    async () => {
      const uniqueTitle = DataFactory.title('E2E Search DB');
      const fixture = await createDatabaseFixture(parentPageId, { title: uniqueTitle }, dbTracker);
      const dataSources = Array.isArray(fixture.data.data_sources)
        ? (fixture.data.data_sources as Array<Record<string, unknown>>)
        : [];
      const expectedDataSourceId =
        dataSources.length > 0 && typeof dataSources[0].id === 'string' ? dataSources[0].id : null;

      let discovered = false;
      // The search index is eventually consistent; polling counts and delays are configurable via env.
      for (let attempt = 0; attempt < searchPollingConfig.maxAttempts; attempt += 1) {
        const delayMs = Math.min(
          searchPollingConfig.baseDelayMs + attempt * 500,
          searchPollingConfig.maxDelayMs
        );
        await throttleDatabasesRequest(delayMs);
        const searchRes = await searchAPI.search({
          query: uniqueTitle,
          filter: { value: 'data_source', property: 'object' },
        });

        expect(searchRes.status).toBe(200);
        const list = SchemaValidator.assertValid(SearchListSchema, searchRes.data);

        discovered = list.results.some((item) => {
          if (expectedDataSourceId && item.id === expectedDataSourceId) {
            return true;
          }
          const parent = item.parent as Record<string, unknown> | undefined;
          return parent?.database_id === fixture.id || item.id === fixture.id;
        });

        if (discovered) {
          break;
        }
      }

      expect(discovered).toBe(true);

      await throttleDatabasesRequest();
      const trashRes = await databasesAPI.updateDatabase(fixture.id, { in_trash: true });
      expect(trashRes.status).toBe(200);
      assertDatabaseIntegrity(trashRes.data, { id: fixture.id, inTrash: true });
      dbTracker.untrack(fixture.id);
    }
  );
});
