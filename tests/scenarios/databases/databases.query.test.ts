// tests/scenarios/databases/databases.query.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { PagesAPI } from '../../../main/api/endpoints/pagesAPI';
import {
  DatabaseObjectSchema,
  PaginatedListSchema,
} from '../../../main/api/resources/schemas/databasesSchemas';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  createDatabaseFixture,
  createDatabaseTracker,
  createTestDatabase,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();
const pagesAPI = new PagesAPI();

describe(
  'Databases API — POST /data_sources/:data_source_id/query',
  { tags: ['databases'] },
  () => {
    const dbTracker = createDatabaseTracker();
    let parentPageId = '';
    let testDatabaseId = '';

    beforeAll(async () => {
      parentPageId = await resolveParentPageId();
      testDatabaseId = await createTestDatabase(parentPageId, dbTracker);
    });

    beforeEach(async () => {
      await throttleDatabasesRequest();
    });

    afterAll(async () => {
      await dbTracker.archiveAll();
    });

    it(
      'TC_DB_QUERY_001 - [Happy Path] [Smoke] [P1] Query empty database returns 200 with empty paginated list',
      { tags: ['happy-path', 'p1'] },
      async () => {
        const response = await databasesAPI.queryDatabase(testDatabaseId, {});

        expect(response.status).toBe(200);
        assertDatabaseCommonHeadersAndSla(response);

        const list = SchemaValidator.assertValid(PaginatedListSchema, response.data);
        expect(list.object).toBe('list');
        expect(list.results).toEqual([]);
        expect(list.has_more).toBe(false);
        expect(list.next_cursor).toBeNull();
      }
    );

    it(
      'TC_DB_QUERY_002 - [Boundary] [Regression] [P2] Query with page_size=1 returns at most 1 result',
      { tags: ['boundary', 'p2'] },
      async () => {
        const response = await databasesAPI.queryDatabase(testDatabaseId, { page_size: 1 });

        expect(response.status).toBe(200);
        assertDatabaseCommonHeadersAndSla(response);

        const list = SchemaValidator.assertValid(PaginatedListSchema, response.data);
        expect(list.results.length).toBeLessThanOrEqual(1);
        expect(typeof list.has_more).toBe('boolean');
      }
    );

    it(
      'TC_DB_QUERY_003 - [Negative] [Regression] [P1] Query non-existent data source directly returns 404 object_not_found',
      { tags: ['negative', 'p1'] },
      async () => {
        const response = await databasesAPI.queryDataSource(DataFactory.uuid(), {});
        assertDatabaseErrorContract(response, 404, 'object_not_found');
      }
    );

    it(
      'TC_DB_QUERY_004 - [Negative] [Regression] [P1] Query malformed data source ID directly returns 400 validation_error',
      { tags: ['negative', 'p1'] },
      async () => {
        const response = await databasesAPI.queryDataSource('not-a-valid-uuid', {});
        assertDatabaseErrorContract(response, 400, 'validation_error');
      }
    );

    it(
      'TC_DB_QUERY_005 - [Negative] [Regression] [P1] Query data source directly without Authorization returns 401 unauthorized',
      { tags: ['negative', 'p1'] },
      async () => {
        const dbRes = await databasesAPI.getDatabase(testDatabaseId);
        expect(dbRes.status).toBe(200);
        const db = SchemaValidator.assertValid(DatabaseObjectSchema, dbRes.data);
        const dataSourceId = String(
          (db.data_sources?.[0] as { id?: string } | undefined)?.id ?? ''
        );
        expect(dataSourceId).toBeTruthy();

        await throttleDatabasesRequest();
        const response = await databasesAPI.queryDataSource(dataSourceId, {}, { authType: 'none' });
        assertDatabaseErrorContract(response, 401, 'unauthorized');
      }
    );

    it(
      'TC_DB_QUERY_006 - [Boundary] [Regression] [P2] Query data source with 20 seeded rows contrasts response size and latency vs page_size=1',
      { tags: ['boundary', 'p2'], timeout: 120_000 },
      async () => {
        const rowCount = 20;
        const fixture = await createDatabaseFixture(
          parentPageId,
          { title: DataFactory.title('Volume Contrast DB') },
          dbTracker
        );
        const dataSourceId = String(
          (fixture.data.data_sources as Array<{ id?: string }> | undefined)?.[0]?.id ?? ''
        );
        expect(dataSourceId).toBeTruthy();

        for (let i = 1; i <= rowCount; i += 1) {
          await throttleDatabasesRequest();
          const rowRes = await pagesAPI.createPage({
            parent: { type: 'data_source_id', data_source_id: dataSourceId },
            properties: {
              Name: { title: [{ text: { content: DataFactory.title(`Row ${i}`) } }] },
            },
          });
          expect(rowRes.status).toBe(200);
        }

        await throttleDatabasesRequest();
        const fullRes = await databasesAPI.queryDataSource(dataSourceId, { page_size: 100 });
        expect(fullRes.status).toBe(200);
        const fullList = SchemaValidator.assertValid(PaginatedListSchema, fullRes.data);
        expect(fullList.object).toBe('list');
        expect(fullList.results).toHaveLength(rowCount);
        expect(typeof fullList.has_more).toBe('boolean');

        await throttleDatabasesRequest();
        const singleRes = await databasesAPI.queryDataSource(dataSourceId, { page_size: 1 });
        expect(singleRes.status).toBe(200);
        const singleList = SchemaValidator.assertValid(PaginatedListSchema, singleRes.data);
        expect(singleList.object).toBe('list');
        expect(singleList.results).toHaveLength(1);
        expect(singleList.has_more).toBe(true);

        const fullBytes = Buffer.byteLength(JSON.stringify(fullRes.data), 'utf8');
        const singleBytes = Buffer.byteLength(JSON.stringify(singleRes.data), 'utf8');

        Logger.info('[TC_DB_QUERY_006] Volume contrast', {
          fullItems: fullList.results.length,
          fullKb: Number((fullBytes / 1024).toFixed(2)),
          fullDurationMs: fullRes.durationMs,
          singleItems: singleList.results.length,
          singleKb: Number((singleBytes / 1024).toFixed(2)),
          singleDurationMs: singleRes.durationMs,
        });
      }
    );
  }
);
