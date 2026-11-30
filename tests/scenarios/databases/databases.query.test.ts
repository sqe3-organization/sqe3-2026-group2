// tests/scenarios/databases/databases.query.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataFactory } from '../../../core/utils/dataFactory';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { PaginatedListSchema } from '../../../main/api/resources/schemas/databasesSchemas';
import {
  archiveCreatedDatabases,
  assertDatabaseCommonHeadersAndSla,
  assertDatabaseErrorContract,
  createTestDatabase,
  resolveParentPageId,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();

describe('Databases API — POST /databases/:id/query', () => {
  let parentPageId = '';
  let testDatabaseId = '';

  beforeAll(async () => {
    parentPageId = await resolveParentPageId();
    testDatabaseId = await createTestDatabase(parentPageId);
  });

  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  afterAll(async () => {
    await archiveCreatedDatabases();
  });

  it('TC_DB_QUERY_001 - [Happy Path] [Smoke] [P1] Query empty database returns 200 with empty paginated list', async () => {
    const response = await databasesAPI.queryDatabase(testDatabaseId, {});

    expect(response.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(response);

    const list = SchemaValidator.assertValid(PaginatedListSchema, response.data);
    expect(list.object).toBe('list');
    expect(list.results).toEqual([]);
    expect(list.has_more).toBe(false);
    expect(list.next_cursor).toBeNull();
  });

  it('TC_DB_QUERY_002 - [Boundary] [Regression] [P2] Query with page_size=1 returns at most 1 result', async () => {
    const response = await databasesAPI.queryDatabase(testDatabaseId, { page_size: 1 });

    expect(response.status).toBe(200);
    assertDatabaseCommonHeadersAndSla(response);

    const list = SchemaValidator.assertValid(PaginatedListSchema, response.data);
    expect(list.results.length).toBeLessThanOrEqual(1);
    expect(typeof list.has_more).toBe('boolean');
  });

  it('TC_DB_QUERY_003 - [Negative] [Regression] [P1] Query non-existent database returns 404 object_not_found', async () => {
    const response = await databasesAPI.queryDatabase(DataFactory.uuid(), {});
    assertDatabaseErrorContract(response, 404, 'object_not_found');
  });

  it('TC_DB_QUERY_004 - [Negative] [Regression] [P1] Query malformed database ID returns 400 validation_error', async () => {
    const response = await databasesAPI.queryDatabase('not-a-valid-uuid', {});
    assertDatabaseErrorContract(response, 400, 'validation_error');
  });
});
