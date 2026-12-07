import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/dataSources/dataSourcesConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  dataSourcesAPI,
  expectDataSourceSchema,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe('DataSources · get', { tags: ['dataSources', 'p2'], timeout: CASE_TIMEOUT_MS }, () => {
  let dataSourceId: string;

  beforeAll(async () => {
    startCase('DS-GET-SETUP');
    const parentId = await createParentPage('QA dataSources get parent');
    const { dataSourceId: dsId } = await createSampleDataSource(parentId);
    dataSourceId = dsId;
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it('retrieves an existing data source by id', { tags: ['happy-path', 'contract'] }, async () => {
    startCase('DS-GET-001');
    const res = await withRetry(() => dataSourcesAPI.getDataSource(dataSourceId));
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('body matches DataSourceObjectSchema', () => expectDataSourceSchema(res.json));
    check('returned id matches the requested one', () => {
      if (res.json?.id !== dataSourceId)
        throw new Error(`expected ${dataSourceId}, got ${res.json?.id}`);
    });
    assertChecks();
  });

  it('returns 404 for a syntactically valid but unknown id', { tags: ['negative'] }, async () => {
    startCase('DS-GET-404');
    const fakeId = '00000000-0000-4000-8000-000000000000';
    const res = await withRetry(() => dataSourcesAPI.getDataSource(fakeId));
    check('status is 404 and body is a Notion error', () => {
      assertNotionErrorFromSendResult(res, 404, 'object_not_found');
    });
    assertChecks();
  });

  it('returns 400 for a malformed id', { tags: ['negative'] }, async () => {
    startCase('DS-GET-400');
    const res = await withRetry(() => dataSourcesAPI.getDataSource('not-a-uuid'));
    check('status is 400 and body is a Notion error', () => {
      assertNotionErrorFromSendResult(res, 400, 'validation_error');
    });
    assertChecks();
  });
});
