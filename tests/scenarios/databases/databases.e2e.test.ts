// tests/scenarios/databases/databases.e2e.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { PagesAPI } from '../../../main/api/endpoints/pagesAPI';
import { SearchAPI } from '../../../main/api/endpoints/searchAPI';
import {
  StrictDatabaseObjectSchema,
  StrictDatabaseQueryListSchema,
} from '../../../main/api/resources/schemas/databasesStrictSchemas';
import {
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseIntegrity,
  assertStrictDatabaseErrorContract,
  createDatabaseTracker,
  extractRichTextPlain,
  resolveParentPageId,
  resolveRestrictedNotionToken,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();
const pagesAPI = new PagesAPI();
const searchAPI = new SearchAPI();

const restrictedReadOnlyToken = resolveRestrictedNotionToken(['NOTION_TOKEN_READ_ONLY']);

describe('Databases & Search API — End-to-End Flows', { tags: ['databases', 'search'] }, () => {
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
    'TC_DB_E2E_001 - [E2E] [Regression] [P1] Full lifecycle: POST (description) -> GET -> PATCH (is_inline) -> seed rows -> Query (filter/sorts/cursor) -> trash/restore',
    { tags: ['e2e', 'p1'], timeout: 60_000 },
    async () => {
      const initialTitle = DataFactory.title('E2E Full Lifecycle DB');
      const initialDescription = `Initial E2E description ${DataFactory.text(8)}`;

      const createRes = await databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: initialTitle } }],
        description: [{ type: 'text', text: { content: initialDescription } }],
        is_inline: false,
        icon: { type: 'emoji', emoji: '🚀' },
        initial_data_source: {
          properties: {
            Name: { title: {} },
            Priority: { number: { format: 'number' } },
          },
        },
      });

      expect(createRes.status, JSON.stringify(createRes.data)).toBe(200);
      assertDatabaseCommonHeadersAndSla(createRes);
      const created = SchemaValidator.assertValid(StrictDatabaseObjectSchema, createRes.data);
      dbTracker.track(created.id);
      expect(extractRichTextPlain(created.description)).toBe(initialDescription);
      expect(created.is_inline).toBe(false);

      const dataSourceId = created.data_sources?.[0]?.id;
      expect(dataSourceId).toBeDefined();

      await throttleDatabasesRequest();
      const getRes = await databasesAPI.getDatabase(created.id);
      expect(getRes.status).toBe(200);
      assertDatabaseIntegrity(getRes.data, {
        id: created.id,
        parentPageId,
        title: initialTitle,
        description: initialDescription,
        isInline: false,
      });

      const updatedTitle = DataFactory.title('E2E Inline Updated DB');
      const updatedDescription = `Updated E2E description ${DataFactory.text(8)}`;
      await throttleDatabasesRequest();
      const patchRes = await databasesAPI.updateDatabase(created.id, {
        title: [{ type: 'text', text: { content: updatedTitle } }],
        description: [{ type: 'text', text: { content: updatedDescription } }],
        is_inline: true,
      });
      expect(patchRes.status, JSON.stringify(patchRes.data)).toBe(200);
      assertDatabaseIntegrity(patchRes.data, {
        id: created.id,
        title: updatedTitle,
        description: updatedDescription,
        isInline: true,
      });

      // Seed 2 rows into the underlying data source so query filter, sorts, and cursor pagination run against live items.
      const rowAlphaTitle = DataFactory.title('Row Alpha');
      const rowBetaTitle = DataFactory.title('Row Beta');

      await throttleDatabasesRequest();
      const row1Res = await pagesAPI.createPage({
        parent: { type: 'data_source_id', data_source_id: dataSourceId },
        properties: {
          Name: { title: [{ text: { content: rowAlphaTitle } }] },
          Priority: { number: 1 },
        },
      });
      expect(row1Res.status, JSON.stringify(row1Res.data)).toBe(200);

      await throttleDatabasesRequest();
      const row2Res = await pagesAPI.createPage({
        parent: { type: 'data_source_id', data_source_id: dataSourceId },
        properties: {
          Name: { title: [{ text: { content: rowBetaTitle } }] },
          Priority: { number: 2 },
        },
      });
      expect(row2Res.status, JSON.stringify(row2Res.data)).toBe(200);

      // Query page 1 with sorts descending and page_size=1, then follow start_cursor to page 2.
      await throttleDatabasesRequest();
      const page1Res = await databasesAPI.queryDatabase(created.id, {
        sorts: [{ property: 'Priority', direction: 'descending' }],
        page_size: 1,
      });
      expect(page1Res.status, JSON.stringify(page1Res.data)).toBe(200);
      assertDatabaseCommonHeadersAndSla(page1Res);
      const page1 = SchemaValidator.assertValid(StrictDatabaseQueryListSchema, page1Res.data);
      expect(page1.results).toHaveLength(1);
      expect(page1.has_more).toBe(true);
      expect(page1.next_cursor).toBeTruthy();

      await throttleDatabasesRequest();
      const page2Res = await databasesAPI.queryDatabase(created.id, {
        sorts: [{ property: 'Priority', direction: 'descending' }],
        page_size: 1,
        start_cursor: page1.next_cursor,
      });
      expect(page2Res.status, JSON.stringify(page2Res.data)).toBe(200);
      const page2 = SchemaValidator.assertValid(StrictDatabaseQueryListSchema, page2Res.data);
      expect(page2.results).toHaveLength(1);
      expect(page2.results[0].id).not.toBe(page1.results[0].id);

      // Query with filter on Priority === 2
      await throttleDatabasesRequest();
      const filteredRes = await databasesAPI.queryDatabase(created.id, {
        filter: { property: 'Priority', number: { equals: 2 } },
      });
      expect(filteredRes.status, JSON.stringify(filteredRes.data)).toBe(200);
      const filtered = SchemaValidator.assertValid(StrictDatabaseQueryListSchema, filteredRes.data);
      expect(filtered.results).toHaveLength(1);
      expect(filtered.results[0].id).toBe(page1.results[0].id);

      // Trash and restore lifecycle verification
      await throttleDatabasesRequest();
      const trashRes = await databasesAPI.updateDatabase(created.id, { in_trash: true });
      expect(trashRes.status).toBe(200);
      assertDatabaseIntegrity(trashRes.data, { id: created.id, inTrash: true });

      await throttleDatabasesRequest();
      const restoreRes = await databasesAPI.updateDatabase(created.id, { in_trash: false });
      expect(restoreRes.status).toBe(200);
      assertDatabaseIntegrity(restoreRes.data, { id: created.id, inTrash: false });
    }
  );

  it(
    'TC_DB_E2E_002 - [E2E] [Regression] [P1] Cross-endpoint negative contract (401/400/404) preserves target database state',
    { tags: ['e2e', 'negative', 'p1'], timeout: 60_000 },
    async () => {
      const baselineTitle = DataFactory.title('E2E Error Invariance');
      const fixtureRes = await databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: baselineTitle } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      });
      expect(fixtureRes.status).toBe(200);
      const created = SchemaValidator.assertValid(StrictDatabaseObjectSchema, fixtureRes.data);
      dbTracker.track(created.id);

      const dataSourceId = created.data_sources?.[0]?.id ?? DataFactory.uuid();

      // 1) 401 unauthorized across all 5 endpoints
      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.createDatabase(
          {
            parent: { type: 'page_id', page_id: parentPageId },
            initial_data_source: { properties: { Name: { title: {} } } },
          },
          { authType: 'none' }
        ),
        401,
        'unauthorized'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.getDatabase(created.id, { authType: 'none' }),
        401,
        'unauthorized'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.updateDatabase(
          created.id,
          { title: [{ type: 'text', text: { content: 'Unauthorized Change' } }] },
          { authType: 'none' }
        ),
        401,
        'unauthorized'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.queryDataSource(dataSourceId, {}, { authType: 'none' }),
        401,
        'unauthorized'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await searchAPI.search({}, { authType: 'none' }),
        401,
        'unauthorized'
      );

      // 2) 400 contract checks across all 5 endpoints
      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.createDatabase({ parent: { type: 'page_id', page_id: 'bad-uuid' } }),
        400,
        'validation_error'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.getDatabase('bad-uuid'),
        400,
        'validation_error'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.updateDatabase(created.id, '{'),
        400,
        'invalid_json'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.queryDataSource('bad-uuid', {}),
        400,
        'validation_error'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await searchAPI.search({}, { omitNotionVersion: true }),
        400,
        'missing_version'
      );

      // 3) 404 object_not_found across resource endpoints
      const ghostId = DataFactory.uuid();
      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.createDatabase({
          parent: { type: 'page_id', page_id: ghostId },
          initial_data_source: { properties: { Name: { title: {} } } },
        }),
        404,
        'object_not_found'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.getDatabase(ghostId),
        404,
        'object_not_found'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.updateDatabase(ghostId, {
          title: [{ type: 'text', text: { content: 'Ghost Update' } }],
        }),
        404,
        'object_not_found'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.queryDataSource(ghostId, {}),
        404,
        'object_not_found'
      );

      // 4) Confirm target database was completely unaffected by all rejected calls
      await throttleDatabasesRequest();
      const finalGet = await databasesAPI.getDatabase(created.id);
      expect(finalGet.status).toBe(200);
      assertDatabaseIntegrity(finalGet.data, {
        id: created.id,
        parentPageId,
        title: baselineTitle,
        inTrash: false,
      });
    }
  );

  it.skipIf(!restrictedReadOnlyToken)(
    'TC_DB_E2E_003 - [E2E] [Regression] [P2] Read-only integration receives 403 restricted_resource on write operations while database stays unchanged',
    { tags: ['e2e', 'p2'] },
    async () => {
      const title = DataFactory.title('E2E 403 Restricted DB');
      const createRes = await databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: title } }],
        initial_data_source: { properties: { Name: { title: {} } } },
      });
      expect(createRes.status).toBe(200);
      const created = SchemaValidator.assertValid(StrictDatabaseObjectSchema, createRes.data);
      dbTracker.track(created.id);

      const readOnlyOpts = { authType: 'bearer' as const, bearerToken: restrictedReadOnlyToken };

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.createDatabase(
          {
            parent: { type: 'page_id', page_id: parentPageId },
            initial_data_source: { properties: { Name: { title: {} } } },
          },
          readOnlyOpts
        ),
        403,
        'restricted_resource'
      );

      await throttleDatabasesRequest();
      assertStrictDatabaseErrorContract(
        await databasesAPI.updateDatabase(
          created.id,
          { title: [{ type: 'text', text: { content: 'Forbidden Patch' } }] },
          readOnlyOpts
        ),
        403,
        'restricted_resource'
      );

      await throttleDatabasesRequest();
      const verifyRes = await databasesAPI.getDatabase(created.id);
      expect(verifyRes.status).toBe(200);
      assertDatabaseIntegrity(verifyRes.data, {
        id: created.id,
        title,
        inTrash: false,
      });
    }
  );
});
