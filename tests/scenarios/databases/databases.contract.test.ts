// tests/scenarios/databases/databases.contract.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { SearchAPI } from '../../../main/api/endpoints/searchAPI';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseContractSoft,
  assertDatabaseQueryListContractSoft,
  assertSearchListContractSoft,
  assertStrictDatabaseErrorContract,
  createDatabaseTracker,
  DEFAULT_DATABASE_COVER_URL,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();
const searchAPI = new SearchAPI();

describe(
  'Databases & Search API — Strict Schema & Soft Assertion Contracts',
  { tags: ['databases', 'search'] },
  () => {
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
      'TC_DB_CONTRACT_001 - [Contract] [Regression] [P2] Verify strict Database, Query and Search schemas with soft assertions',
      { tags: ['contract', 'p2'] },
      async () => {
        const title = DataFactory.title('Strict Contract DB');
        const description = `Contract description ${DataFactory.text(10)}`;
        const coverUrl = DEFAULT_DATABASE_COVER_URL;

        const createRes = await databasesAPI.createDatabase({
          parent: { type: 'page_id', page_id: parentPageId },
          title: [{ type: 'text', text: { content: title } }],
          description: [{ type: 'text', text: { content: description } }],
          is_inline: false,
          icon: { type: 'emoji', emoji: '📘' },
          cover: { type: 'external', external: { url: coverUrl } },
          initial_data_source: { properties: { Name: { title: {} } } },
        });

        // Precondition remains hard: without 200 and an ID, the remaining checks cannot run meaningfully.
        expect(createRes.status, JSON.stringify(createRes.data)).toBe(200);
        assertDatabaseCommonHeadersAndSla(createRes);

        const createdId = String((createRes.data as Record<string, unknown>).id ?? '');
        expect(createdId).toBeTruthy();
        dbTracker.track(createdId);

        // Independent contract & metadata assertions run softly in a single pass.
        assertDatabaseContractSoft(createRes.data, {
          id: createdId,
          parentPageId,
          title,
          description,
          isInline: false,
          archived: false,
          inTrash: false,
          iconEmoji: '📘',
          coverUrl,
        });

        await throttleDatabasesRequest();
        const getRes = await databasesAPI.getDatabase(createdId);
        expect(getRes.status).toBe(200);
        assertDatabaseContractSoft(getRes.data, {
          id: createdId,
          parentPageId,
          title,
          description,
          isInline: false,
          archived: false,
          inTrash: false,
          iconEmoji: '📘',
          coverUrl,
        });

        await throttleDatabasesRequest();
        const queryRes = await databasesAPI.queryDatabase(createdId, {});
        expect(queryRes.status).toBe(200);
        assertDatabaseQueryListContractSoft(queryRes.data, 0);

        await throttleDatabasesRequest();
        const searchRes = await searchAPI.search({
          filter: { value: 'data_source', property: 'object' },
          page_size: 5,
        });
        expect(searchRes.status).toBe(200);
        assertSearchListContractSoft(searchRes.data, 'data_source');
      }
    );

    it(
      'TC_DB_CONTRACT_002 - [Contract] [Negative] [P2] Enforce per-status Notion error code enums on Databases and Search',
      { tags: ['contract', 'negative', 'p2'] },
      async () => {
        const missingVersionRes = await databasesAPI.createDatabase(
          {
            parent: { type: 'page_id', page_id: parentPageId },
            initial_data_source: { properties: { Name: { title: {} } } },
          },
          { omitNotionVersion: true }
        );
        assertStrictDatabaseErrorContract(missingVersionRes, 400, 'missing_version');

        await throttleDatabasesRequest();
        const unauthorizedRes = await searchAPI.search({}, { authType: 'none' });
        assertStrictDatabaseErrorContract(unauthorizedRes, 401, 'unauthorized');

        await throttleDatabasesRequest();
        const notFoundRes = await databasesAPI.getDatabase(DataFactory.uuid());
        assertStrictDatabaseErrorContract(notFoundRes, 404, 'object_not_found');

        await throttleDatabasesRequest();
        const invalidJsonRes = await searchAPI.search('{');
        assertStrictDatabaseErrorContract(invalidJsonRes, 400, 'invalid_json');
      }
    );
  }
);
