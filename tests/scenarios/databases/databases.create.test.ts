// tests/scenarios/databases/databases.create.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  assertDatabaseIntegrity,
  createDatabaseTracker,
  DEFAULT_DATABASE_COVER_URL,
  extractRichTextPlain,
  normalizeUuid,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();

describe('Databases API — POST /databases', { tags: ['databases'] }, () => {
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
    'TC_DB_POST_001 - [Happy Path] [Smoke] [P1] Create a database with a title and verify persistence via GET',
    { tags: ['happy-path', 'p1'] },
    async () => {
      const expectedTitle = DataFactory.title('Test DB');
      const body = {
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: expectedTitle } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      };

      const createRes = await databasesAPI.createDatabase(body);
      expect(createRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(createRes);

      const created = assertDatabaseIntegrity(createRes.data, {
        parentPageId,
        title: expectedTitle,
        archived: false,
        inTrash: false,
      });

      const createdId = String(created.id);
      dbTracker.track(createdId);
      expect(
        Array.isArray(created.data_sources) && created.data_sources.length
      ).toBeGreaterThanOrEqual(1);

      await throttleDatabasesRequest();
      const getRes = await databasesAPI.getDatabase(createdId);
      expect(getRes.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(getRes);
      assertDatabaseIntegrity(getRes.data, {
        id: createdId,
        parentPageId,
        title: expectedTitle,
        archived: false,
        inTrash: false,
      });
    }
  );

  it(
    'TC_DB_POST_002 - [Happy Path] [Regression] [P2] Create inline database with icon and full-page database with cover preserving metadata integrity',
    { tags: ['happy-path', 'p2'] },
    async () => {
      const inlineTitle = DataFactory.title('Inline Icon DB');
      const inlineBody = {
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: inlineTitle } }],
        initial_data_source: { properties: { Name: { title: {} } } },
        is_inline: true,
        icon: { type: 'emoji', emoji: '📊' },
      };

      const inlineResponse = await databasesAPI.createDatabase(inlineBody);
      expect(inlineResponse.status, `Notion answered: ${JSON.stringify(inlineResponse.data)}`).toBe(
        200
      );
      assertDatabaseCommonHeadersAndSla(inlineResponse);

      const createdInline = assertDatabaseIntegrity(inlineResponse.data, {
        parentPageId,
        title: inlineTitle,
        isInline: true,
        archived: false,
        inTrash: false,
      });
      dbTracker.track(String(createdInline.id));
      expect(createdInline.icon).toMatchObject({ type: 'emoji', emoji: '📊' });

      // Notion enforces that only full-page databases (is_inline: false) support cover images.
      await throttleDatabasesRequest();
      const fullPageTitle = DataFactory.title('FullPage Cover DB');
      const coverUrl = DEFAULT_DATABASE_COVER_URL;
      const fullPageBody = {
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: fullPageTitle } }],
        initial_data_source: { properties: { Name: { title: {} } } },
        is_inline: false,
        icon: { type: 'emoji', emoji: '🗂️' },
        cover: { type: 'external', external: { url: coverUrl } },
      };

      const fullPageResponse = await databasesAPI.createDatabase(fullPageBody);
      expect(
        fullPageResponse.status,
        `Notion answered: ${JSON.stringify(fullPageResponse.data)}`
      ).toBe(200);
      assertDatabaseCommonHeadersAndSla(fullPageResponse);

      const createdFullPage = assertDatabaseIntegrity(fullPageResponse.data, {
        parentPageId,
        title: fullPageTitle,
        isInline: false,
        archived: false,
        inTrash: false,
      });
      dbTracker.track(String(createdFullPage.id));

      expect(createdFullPage.icon).toMatchObject({ type: 'emoji', emoji: '🗂️' });
      expect(createdFullPage.cover).toMatchObject({
        type: 'external',
        external: { url: coverUrl },
      });
    }
  );

  it(
    'TC_DB_POST_003 - [Boundary] [Regression] [P3] Create untitled database with compact 32-char parent UUID',
    { tags: ['boundary', 'p3'] },
    async () => {
      const compactParentId = normalizeUuid(parentPageId);
      const body = {
        parent: { type: 'page_id', page_id: compactParentId },
        title: [],
        initial_data_source: { properties: { Name: { title: {} } } },
      };

      const response = await databasesAPI.createDatabase(body);
      expect(response.status).toBe(200);
      assertDatabaseCommonHeadersAndSla(response);

      const created = assertDatabaseIntegrity(response.data, {
        parentPageId: compactParentId,
        archived: false,
        inTrash: false,
      });
      dbTracker.track(String(created.id));
      // Notion now names an untitled database "New database" instead of returning an empty title
      expect(['', 'New database']).toContain(extractRichTextPlain(created.title));
    }
  );

  it(
    'TC_DB_POST_004 - [Negative] [Regression] [P1] Reject creation without Authorization header (401 unauthorized)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.createDatabase(
        {
          parent: { type: 'page_id', page_id: parentPageId },
          initial_data_source: { properties: { Name: { title: {} } } },
        },
        { authType: 'none' }
      );

      assertDatabaseErrorContract(response, 401, 'unauthorized');
    }
  );

  it(
    'TC_DB_POST_005 - [Negative] [Regression] [P1] Reject creation without Notion-Version header (400 missing_version)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.createDatabase(
        {
          parent: { type: 'page_id', page_id: parentPageId },
          initial_data_source: { properties: { Name: { title: {} } } },
        },
        { omitNotionVersion: true }
      );

      assertDatabaseErrorContract(response, 400, 'missing_version');
    }
  );

  it(
    'TC_DB_POST_006 - [Negative] [Regression] [P1] Reject malformed JSON body (400 invalid_json)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.createDatabase('{');
      assertDatabaseErrorContract(response, 400, 'invalid_json');
    }
  );

  it(
    'TC_DB_POST_007 - [Negative] [Regression] [P1] Reject creation with missing parent (400 validation_error)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.createDatabase({
        title: [{ type: 'text', text: { content: 'No parent DB' } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      });

      assertDatabaseErrorContract(response, 400, 'validation_error');
    }
  );

  it(
    'TC_DB_POST_008 - [Negative] [Regression] [P1] Reject creation with invalid parent UUID (400 validation_error)',
    { tags: ['negative', 'p1'] },
    async () => {
      const response = await databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: 'not-a-valid-uuid' },
        title: [{ type: 'text', text: { content: DataFactory.title('Bad Parent DB') } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      });

      assertDatabaseErrorContract(response, 400, 'validation_error');
    }
  );

  it(
    'TC_DB_POST_009 - [Negative] [Regression] [P2] Return 404 object_not_found for nonexistent parent UUID',
    { tags: ['negative', 'p2'] },
    async () => {
      const response = await databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: '00000000-0000-0000-0000-000000000000' },
        title: [{ type: 'text', text: { content: DataFactory.title('Missing Parent DB') } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      });

      assertDatabaseErrorContract(response, 404, 'object_not_found');
    }
  );
});
