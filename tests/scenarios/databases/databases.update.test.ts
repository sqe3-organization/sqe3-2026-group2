// tests/scenarios/databases/databases.update.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  archiveCreatedDatabases,
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  assertDatabaseIntegrity,
  assertDatabaseMetadataInvariance,
  createDatabaseFixture,
  extractRichTextPlain,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();

describe('Databases API — PATCH /databases/:id', () => {
  let parentPageId = '';
  let testDatabaseId = '';
  let baselineData: Record<string, unknown> = {};

  beforeAll(async () => {
    parentPageId = await resolveParentPageId();
    const fixture = await createDatabaseFixture(parentPageId);
    testDatabaseId = fixture.id;
    baselineData = fixture.data;
  });

  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  afterAll(async () => {
    await archiveCreatedDatabases();
  });

  it('TC_DB_PATCH_001 - [Happy Path] [Smoke] [P1] Update database title and verify persistence and metadata invariance via GET', async () => {
    const updatedTitle = DataFactory.title('Updated DB');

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
    assertDatabaseMetadataInvariance(baselineData, patched);

    await throttleDatabasesRequest();
    const getRes = await databasesAPI.getDatabase(testDatabaseId);
    expect(getRes.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(getRes);
    const persisted = assertDatabaseIntegrity(getRes.data, {
      id: testDatabaseId,
      parentPageId,
      title: updatedTitle,
    });
    baselineData = persisted;
  });

  it('TC_DB_PATCH_002 - [Happy Path] [Regression] [P2] Update description, icon and cover and verify persistence via GET', async () => {
    const updatedDescription = `Updated description ${DataFactory.text(8)}`;
    const updatedCover = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe';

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
  });

  it('TC_DB_PATCH_003 - [Happy Path] [Smoke] [P1] Soft-delete database (in_trash: true) and restore (in_trash: false) with GET verification', async () => {
    const trashRes = await databasesAPI.updateDatabase(testDatabaseId, { in_trash: true });
    expect(trashRes.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(trashRes);
    assertDatabaseIntegrity(trashRes.data, {
      id: testDatabaseId,
      inTrash: true,
    });

    await throttleDatabasesRequest();
    const getTrashedRes = await databasesAPI.getDatabase(testDatabaseId);
    expect(getTrashedRes.status).toBe(200);
    assertDatabaseIntegrity(getTrashedRes.data, {
      id: testDatabaseId,
      inTrash: true,
    });

    await throttleDatabasesRequest();
    const restoreRes = await databasesAPI.updateDatabase(testDatabaseId, { in_trash: false });
    expect(restoreRes.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(restoreRes);
    assertDatabaseIntegrity(restoreRes.data, {
      id: testDatabaseId,
      inTrash: false,
    });

    await throttleDatabasesRequest();
    const getRestoredRes = await databasesAPI.getDatabase(testDatabaseId);
    expect(getRestoredRes.status).toBe(200);
    baselineData = assertDatabaseIntegrity(getRestoredRes.data, {
      id: testDatabaseId,
      inTrash: false,
    });
  });

  it('TC_DB_PATCH_004 - [Boundary] [Regression] [P3] Empty PATCH body preserves existing title and immutable metadata', async () => {
    const beforeTitle = extractRichTextPlain(baselineData.title);

    const patchRes = await databasesAPI.updateDatabase(testDatabaseId, {});
    expect(patchRes.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(patchRes);

    const patched = assertDatabaseIntegrity(patchRes.data, {
      id: testDatabaseId,
      parentPageId,
      title: beforeTitle,
    });
    assertDatabaseMetadataInvariance(baselineData, patched);
  });

  it('TC_DB_PATCH_005 - [Boundary] [Regression] [P3] Clear database title with empty array and verify untitled state via GET', async () => {
    const patchRes = await databasesAPI.updateDatabase(testDatabaseId, { title: [] });
    expect(patchRes.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(patchRes);
    // Notion now replaces an empty title with "New database" instead of keeping it empty
    const untitled = ['', 'New database'];
    const patched = assertDatabaseIntegrity(patchRes.data, { id: testDatabaseId });
    expect(untitled).toContain(extractRichTextPlain(patched.title));

    await throttleDatabasesRequest();
    const getRes = await databasesAPI.getDatabase(testDatabaseId);
    expect(getRes.status).toBe(200);
    baselineData = assertDatabaseIntegrity(getRes.data, { id: testDatabaseId });
    expect(untitled).toContain(extractRichTextPlain(baselineData.title));
  });

  it('TC_DB_PATCH_006 - [Negative] [Regression] [P1] Reject update without Authorization header (401 unauthorized)', async () => {
    const response = await databasesAPI.updateDatabase(
      testDatabaseId,
      { title: [{ type: 'text', text: { content: 'Unauthorized Update' } }] },
      { authType: 'none' }
    );

    assertDatabaseErrorContract(response, 401, 'unauthorized');
  });

  it('TC_DB_PATCH_007 - [Negative] [Regression] [P1] Reject update without Notion-Version header (400 missing_version)', async () => {
    const response = await databasesAPI.updateDatabase(
      testDatabaseId,
      { title: [{ type: 'text', text: { content: 'Missing Version Update' } }] },
      { omitNotionVersion: true }
    );

    assertDatabaseErrorContract(response, 400, 'missing_version');
  });

  it('TC_DB_PATCH_008 - [Negative] [Regression] [P1] Reject malformed JSON body (400 invalid_json)', async () => {
    const response = await databasesAPI.updateDatabase(testDatabaseId, '{');
    assertDatabaseErrorContract(response, 400, 'invalid_json');
  });

  it('TC_DB_PATCH_009 - [Negative] [Regression] [P1] Reject invalid UUID (400) and nonexistent UUID (404)', async () => {
    const invalidRes = await databasesAPI.updateDatabase('invalid-database-uuid', {
      title: [{ type: 'text', text: { content: 'Invalid UUID' } }],
    });
    assertDatabaseErrorContract(invalidRes, 400, 'validation_error');

    await throttleDatabasesRequest();
    const notFoundRes = await databasesAPI.updateDatabase(DataFactory.uuid(), {
      title: [{ type: 'text', text: { content: 'Ghost UUID' } }],
    });
    assertDatabaseErrorContract(notFoundRes, 404, 'object_not_found');
  });

  it('TC_DB_PATCH_010 - [E2E] [Regression] [P2] Rejected PATCH leaves database title and state unaltered in GET', async () => {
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
  });
});
