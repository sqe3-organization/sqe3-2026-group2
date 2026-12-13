// tests/scenarios/databases/databases.get.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  CompactHex32Regex,
  UUIDv4Regex,
} from '../../../main/api/resources/schemas/databasesSchemas';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  assertDatabaseIntegrity,
  createDatabaseFixture,
  createDatabaseTracker,
  normalizeUuid,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();

describe('Databases API — GET /databases/:id', { tags: ['databases'] }, () => {
  const dbTracker = createDatabaseTracker();
  let parentPageId = '';
  let testDatabaseId = '';
  let testDatabaseTitle = '';

  beforeAll(async () => {
    parentPageId = await resolveParentPageId();
    const fixture = await createDatabaseFixture(
      parentPageId,
      {
        iconEmoji: '🗄️',
      },
      dbTracker
    );
    testDatabaseId = fixture.id;
    testDatabaseTitle = fixture.title;
  });

  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  afterAll(async () => {
    await dbTracker.archiveAll();
  });

  it(
    'TC_DB_GET_001 - [Happy Path] [Smoke] [P1] Retrieve existing database by canonical UUIDv4 with full integrity',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const response = await databasesAPI.getDatabase(testDatabaseId);

      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response);

      const retrieved = assertDatabaseIntegrity(response.data, {
        id: testDatabaseId,
        parentPageId,
        title: testDatabaseTitle,
        archived: false,
        inTrash: false,
      });

      expect(retrieved.icon).toMatchObject({ type: 'emoji', emoji: '🗄️' });
    }
  );

  it(
    'TC_DB_GET_002 - [Boundary] [Regression] [P2] Retrieve database via compact 32-char hex ID and verify canonical UUIDv4 normalization',
    { tags: ['boundary', 'p2'] },
    async () => {
      const compactId = normalizeUuid(testDatabaseId);
      expect(compactId).toMatch(CompactHex32Regex);

      const response = await databasesAPI.getDatabase(compactId);

      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response);

      const retrieved = assertDatabaseIntegrity(response.data, {
        id: compactId,
        parentPageId,
        title: testDatabaseTitle,
      });
      expect(String(retrieved.id)).toMatch(UUIDv4Regex);
      expect(String(retrieved.id)).toHaveLength(36);
    }
  );

  it(
    'TC_DB_GET_003 - [Negative] [Regression] [P1] Reject retrieval without Authorization header (401 unauthorized)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.getDatabase(testDatabaseId, { authType: 'none' });
      assertDatabaseErrorContract(response, 401, 'unauthorized');
    }
  );

  it(
    'TC_DB_GET_004 - [Negative] [Regression] [P1] Reject retrieval without Notion-Version header (400 missing_version)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.getDatabase(testDatabaseId, { omitNotionVersion: true });
      assertDatabaseErrorContract(response, 400, 'missing_version');
    }
  );

  it(
    'TC_DB_GET_005 - [Negative] [Regression] [P1] Non-existent database UUID returns 404 object_not_found',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.getDatabase(DataFactory.uuid());
      assertDatabaseErrorContract(response, 404, 'object_not_found');
    }
  );

  it(
    'TC_DB_GET_006 - [Negative] [Regression] [P1] Malformed database ID returns 400 validation_error',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.getDatabase('not-a-uuid');
      assertDatabaseErrorContract(response, 400, 'validation_error');
    }
  );

  it(
    'TC_DB_GET_007 - [Boundary] [Regression] [P3] Trailing slash with empty ID returns 400 or 404 cleanly',
    { tags: ['boundary', 'p3'] },
    async () => {
      const response = await databasesAPI.getDatabase('');
      expect([400, 404]).toContain(response.status);
      assertDatabaseErrorContract(response, response.status);
    }
  );
});
