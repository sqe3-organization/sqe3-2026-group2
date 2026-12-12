import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, SAMPLE_PROPERTIES } from '../../hooks/dataSources/dataSourcesConstants';
import {
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  databasesAPI,
  dataSourcesAPI,
  expectDataSourceSchema,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe('DataSources · create', { tags: ['dataSources', 'p1'], timeout: CASE_TIMEOUT_MS }, () => {
  let parentPageId: string;

  beforeAll(async () => {
    startCase('DS-CREATE-SETUP');
    parentPageId = await createParentPage('QA dataSources create parent');
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it('creates a database with an initial data source', { tags: ['happy-path', 'p1'] }, async () => {
    startCase('DS-CREATE-001');
    const res = await withRetry(() =>
      databasesAPI.createDatabase({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: `QA ds create ${Date.now()}` } }],
        initial_data_source: { properties: SAMPLE_PROPERTIES },
      })
    );

    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('database has at least one data source', () => {
      const ds = res.json?.data_sources?.[0];
      if (!ds?.id) throw new Error('no data_sources returned');
    });
    check('data source id is recorded in context', () => {
      const dsId = res.json.data_sources[0].id;
      cv.set('dataSourceId', dsId);
      if (!cv.get('dataSourceId')) throw new Error('dataSourceId not recorded');
    });

    // NUEVO: Demostración de Soft Assertions
    check('soft assertions for database fields', () => {
      expect.soft(res.json.object, 'Object type should be database').toBe('database');
      expect.soft(res.json.title, 'Title should be an array').toBeInstanceOf(Array);
    });

    assertChecks();
  });

  it(
    'retrieves the initial data source by id',
    { tags: ['happy-path', 'contract', 'p2'] },
    async () => {
      startCase('DS-CREATE-002');
      const { dataSourceId } = await createSampleDataSource(parentPageId);
      const res = await withRetry(() => dataSourcesAPI.getDataSource(dataSourceId));
      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('body matches schema and id', () => {
        expectDataSourceSchema(res.json);
        if (res.json.id !== dataSourceId) throw new Error('id mismatch');
      });
      assertChecks();
    }
  );
});
