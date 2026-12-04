import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/dataSources/dataSourcesConstants';
import {
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  dataSourcesAPI,
  expectDataSourceSchema,
  expectQuerySchema,
  pagesAPI,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe(
  'DataSources · end-to-end',
  { tags: ['dataSources', 'p2', 'e2e'], timeout: CASE_TIMEOUT_MS },
  () => {
    let dataSourceId: string;

    beforeAll(async () => {
      startCase('DS-E2E-SETUP');
      const parentId = await createParentPage('QA dataSources e2e parent');
      const { dataSourceId: dsId } = await createSampleDataSource(parentId);
      dataSourceId = dsId;
      cv.set('dataSourceId', dataSourceId);
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('runs get → update → insert row → query → verify', { tags: ['e2e'] }, async () => {
      startCase('DS-E2E-001');

      const got = await withRetry(() => dataSourcesAPI.getDataSource(dataSourceId));
      check('get returns contract-valid object', () => {
        if (got.code !== 200) throw new Error(`get status ${got.code}`);
        expectDataSourceSchema(got.json);
        if (got.json.id !== dataSourceId) throw new Error('id mismatch on get');
      });

      const newTitle = `QA ds e2e updated ${Date.now()}`;
      const updated = await withRetry(() =>
        dataSourcesAPI.updateDataSource(dataSourceId, {
          title: [{ type: 'text', text: { content: newTitle } }],
        })
      );
      check('update returns 200', () => {
        if (updated.code !== 200) throw new Error(`update status ${updated.code}`);
      });
      check('title changed', () => {
        const plain = (updated.json.title ?? [])
          .map((t: { plain_text?: string }) => t.plain_text ?? '')
          .join('');
        if (plain !== newTitle) throw new Error(`expected "${newTitle}", got "${plain}"`);
      });

      const row = await withRetry(() =>
        pagesAPI.createPage({
          parent: { type: 'data_source_id', data_source_id: dataSourceId },
          properties: {
            Name: { title: [{ type: 'text', text: { content: 'E2E Row' } }] },
            Count: { number: 99 },
          },
        })
      );
      check('row insert returns 200', () => {
        if (row.code !== 200) throw new Error(`row insert status ${row.code}`);
      });

      const query = await withRetry(() =>
        dataSourcesAPI.queryDataSource(dataSourceId, {
          filter: { property: 'Name', title: { equals: 'E2E Row' } },
        })
      );
      check('query returns the inserted row', () => {
        if (query.code !== 200) throw new Error(`query status ${query.code}`);
        expectQuerySchema(query.json);
        const results = query.json.results ?? [];
        if (results.length !== 1) throw new Error(`expected 1 row, got ${results.length}`);
      });

      check('inserted row has Count=99', () => {
        const first = query.json.results?.[0];
        const count = first?.properties?.Count?.number;
        if (count !== 99) throw new Error(`expected Count 99, got ${count}`);
      });

      assertChecks();
    });
  }
);
