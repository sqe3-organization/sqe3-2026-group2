// tests/scenarios/databases/databases.update.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  assertDatabaseIntegrity,
  assertDatabaseMetadataInvariance,
  createDatabaseFixture,
  createDatabaseTracker,
  extractRichTextPlain,
  resolveParentPageId,
  throttleDatabasesRequest,
  UPDATED_DATABASE_COVER_URL,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();

describe('Databases API — PATCH /databases/:id', { tags: ['databases'] }, () => {
  const dbTracker = createDatabaseTracker();
  let parentPageId = '';
  let testDatabaseId = '';

  beforeAll(async () => {
    parentPageId = await resolveParentPageId();
    const fixture = await createDatabaseFixture(parentPageId, {}, dbTracker);
    testDatabaseId = fixture.id;
  });

  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  afterAll(async () => {
    await dbTracker.archiveAll();
  });

  it(
    'TC_DB_PATCH_001 - [Happy Path] [Smoke] [P1] Update database title and verify persistence and metadata invariance via GET',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const beforeRes = await databasesAPI.getDatabase(testDatabaseId);
      expect(beforeRes.status).toBe(200);
      const beforeData = beforeRes.data as Record<string, unknown>;
      const updatedTitle = DataFactory.title('Updated DB');

      await throttleDatabasesRequest();
      const patchRes = await databasesAPI.updateDatabase(testDatabaseId, {
        title: [{ type: 'text', text: { content: updatedTitle } }],
      });
      expect(patchRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(patchRes);

      const patched = assertDatabaseIntegrity(patchRes.data, {
        id: testDatabaseId,
        parentPageId,
        title: updatedTitle,
      });
      assertDatabaseMetadataInvariance(beforeData, patched);

      await throttleDatabasesRequest();
      const getRes = await databasesAPI.getDatabase(testDatabaseId);
      expect(getRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(getRes);
      assertDatabaseIntegrity(getRes.data, {
        id: testDatabaseId,
        parentPageId,
        title: updatedTitle,
      });
    }
  );

  it(
    'TC_DB_PATCH_002 - [Happy Path] [Regression] [P2] Update description, icon and cover and verify persistence via GET',
    { tags: ['happy-path', 'p2'] },
    async () => {
      const updatedDescription = `Updated description ${DataFactory.text(8)}`;
      const updatedCover = UPDATED_DATABASE_COVER_URL;

      const patchRes = await databasesAPI.updateDatabase(testDatabaseId, {
        description: [{ type: 'text', text: { content: updatedDescription } }],
        icon: { type: 'emoji', emoji: '📁' },
        cover: { type: 'external', external: { url: updatedCover } },
      });

      expect(patchRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(patchRes);

      const patched = assertDatabaseIntegrity(patchRes.data, {
        id: testDatabaseId,
        parentPageId,
      });
      expect(extractRichTextPlain(patched.description)).toBe(updatedDescription);
      expect(patched.icon).toMatchObject({ type: 'emoji', emoji: '📁' });
      expect(patched.cover).toMatchObject({
        type: 'external',
        external: { url: updatedCover },
      });

      await throttleDatabasesRequest();
      const getRes = await databasesAPI.getDatabase(testDatabaseId);
      expect(getRes.status).toBe(200);
      const persisted = assertDatabaseIntegrity(getRes.data, { id: testDatabaseId });
      expect(extractRichTextPlain(persisted.description)).toBe(updatedDescription);
      expect(persisted.icon).toMatchObject({ type: 'emoji', emoji: '📁' });
    }
  );

  it(
    'TC_DB_PATCH_003 - [Happy Path] [Smoke] [P1] Soft-delete database (in_trash: true) and restore (in_trash: false) with GET verification',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const fixture = await createDatabaseFixture(parentPageId, {}, dbTracker);
      const isolatedId = fixture.id;

      await throttleDatabasesRequest();
      const trashRes = await databasesAPI.updateDatabase(isolatedId, { in_trash: true });
      expect(trashRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(trashRes);
      assertDatabaseIntegrity(trashRes.data, {
        id: isolatedId,
        inTrash: true,
      });

      await throttleDatabasesRequest();
      const getTrashedRes = await databasesAPI.getDatabase(isolatedId);
      expect(getTrashedRes.status).toBe(200);
      assertDatabaseIntegrity(getTrashedRes.data, {
        id: isolatedId,
        inTrash: true,
      });

      await throttleDatabasesRequest();
      const restoreRes = await databasesAPI.updateDatabase(isolatedId, { in_trash: false });
      expect(restoreRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(restoreRes);
      assertDatabaseIntegrity(restoreRes.data, {
        id: isolatedId,
        inTrash: false,
      });

      await throttleDatabasesRequest();
      const getRestoredRes = await databasesAPI.getDatabase(isolatedId);
      expect(getRestoredRes.status).toBe(200);
      assertDatabaseIntegrity(getRestoredRes.data, {
        id: isolatedId,
        inTrash: false,
      });
    }
  );

  it(
    'TC_DB_PATCH_004 - [Boundary] [Regression] [P3] Empty PATCH body preserves existing title and immutable metadata',
    { tags: ['boundary', 'p3'] },
    async () => {
      const beforeRes = await databasesAPI.getDatabase(testDatabaseId);
      expect(beforeRes.status).toBe(200);
      const beforeData = beforeRes.data as Record<string, unknown>;
      const beforeTitle = extractRichTextPlain(beforeData.title);

      await throttleDatabasesRequest();
      const patchRes = await databasesAPI.updateDatabase(testDatabaseId, {});
      expect(patchRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(patchRes);

      const patched = assertDatabaseIntegrity(patchRes.data, {
        id: testDatabaseId,
        parentPageId,
        title: beforeTitle,
      });
      assertDatabaseMetadataInvariance(beforeData, patched);
    }
  );

  it(
    'TC_DB_PATCH_005 - [Boundary] [Regression] [P3] Clear database title with empty array and verify untitled state via GET',
    { tags: ['boundary', 'p3'] },
    async () => {
      const fixture = await createDatabaseFixture(parentPageId, {}, dbTracker);
      const isolatedId = fixture.id;

      await throttleDatabasesRequest();
      const patchRes = await databasesAPI.updateDatabase(isolatedId, { title: [] });
      expect(patchRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(patchRes);
      // Notion now replaces an empty title with "New database" instead of keeping it empty
      const untitled = ['', 'New database'];
      const patched = assertDatabaseIntegrity(patchRes.data, { id: isolatedId });
      expect(untitled).toContain(extractRichTextPlain(patched.title));

      await throttleDatabasesRequest();
      const getRes = await databasesAPI.getDatabase(isolatedId);
      expect(getRes.status).toBe(200);
      const persisted = assertDatabaseIntegrity(getRes.data, { id: isolatedId });
      expect(untitled).toContain(extractRichTextPlain(persisted.title));
    }
  );

  it(
    'TC_DB_PATCH_006 - [Negative] [Regression] [P1] Reject update without Authorization header (401 unauthorized)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.updateDatabase(
        testDatabaseId,
        { title: [{ type: 'text', text: { content: 'Unauthorized Update' } }] },
        { authType: 'none' }
      );

      assertDatabaseErrorContract(response, 401, 'unauthorized');
    }
  );

  it(
    'TC_DB_PATCH_007 - [Negative] [Regression] [P1] Reject update without Notion-Version header (400 missing_version)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.updateDatabase(
        testDatabaseId,
        { title: [{ type: 'text', text: { content: 'Missing Version Update' } }] },
        { omitNotionVersion: true }
      );

      assertDatabaseErrorContract(response, 400, 'missing_version');
    }
  );

  it(
    'TC_DB_PATCH_008 - [Negative] [Regression] [P1] Reject malformed JSON body (400 invalid_json)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.updateDatabase(testDatabaseId, '{');
      assertDatabaseErrorContract(response, 400, 'invalid_json');
    }
  );

  it(
    'TC_DB_PATCH_009 - [Negative] [Regression] [P1] Reject invalid UUID (400 validation_error)',
    { tags: ['negative', 'p1'] },
    async () => {
      const invalidRes = await databasesAPI.updateDatabase('invalid-database-uuid', {
        title: [{ type: 'text', text: { content: 'Invalid UUID' } }],
      });
      assertDatabaseErrorContract(invalidRes, 400, 'validation_error');
    }
  );

  it(
    'TC_DB_PATCH_009 - [Negative] [Regression] [P1] Reject nonexistent UUID (404 object_not_found)',
    { tags: ['negative', 'p1'] },
    async () => {
      const notFoundRes = await databasesAPI.updateDatabase(DataFactory.uuid(), {
        title: [{ type: 'text', text: { content: 'Ghost UUID' } }],
      });
      assertDatabaseErrorContract(notFoundRes, 404, 'object_not_found');
    }
  );

  it(
    'TC_DB_PATCH_010 - [E2E] [Regression] [P2] Rejected PATCH leaves database title and state unaltered in GET',
    { tags: ['e2e', 'p2'] },
    async () => {
      const seededTitle = DataFactory.title('Invariance Baseline');
      const setupRes = await databasesAPI.updateDatabase(testDatabaseId, {
        title: [{ type: 'text', text: { content: seededTitle } }],
      });
      expect(setupRes.status).toBe(200);

      await throttleDatabasesRequest();
      const rejectedRes = await databasesAPI.updateDatabase(
        testDatabaseId,
        { title: [{ type: 'text', text: { content: 'Should Never Persist' } }] },
        { omitNotionVersion: true }
      );
      assertDatabaseErrorContract(rejectedRes, 400, 'missing_version');

      await throttleDatabasesRequest();
      const verifyRes = await databasesAPI.getDatabase(testDatabaseId);
      expect(verifyRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(verifyRes);
      assertDatabaseIntegrity(verifyRes.data, {
        id: testDatabaseId,
        parentPageId,
        title: seededTitle,
        inTrash: false,
      });
    }
  );
});
