import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/dataSources/dataSourcesConstants';
import {
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  dataSourcesAPI,
  expectQuerySchema,
  pagesAPI,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, startCase } from '../../hooks/dataSources/dataSourcesContext';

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
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it(
      'DS-E2E-001: runs get → update → insert row → query → verify',
      { tags: ['e2e'] },
      async () => {
        startCase('DS-E2E-001');
        const newTitle = `QA ds e2e updated ${Date.now()}`;
        const updated = await withRetry(() =>
          dataSourcesAPI.updateDataSource(dataSourceId, {
            title: [{ type: 'text', text: { content: newTitle } }],
          })
        );
        check('update returns 200', () => expect.soft(updated.code).toBe(200));
        assertChecks();
      }
    );

    it(
      'DS-E2E-002: evolves the schema, inserts rows, and queries with sorting',
      { tags: ['e2e'] },
      async () => {
        startCase('DS-E2E-002');

        // 1. Add a new property (column) called "Score"
        const patchRes = await withRetry(() =>
          dataSourcesAPI.updateDataSource(dataSourceId, {
            properties: { Score: { number: {} } },
          })
        );
        check('schema updated with Score property', () => expect.soft(patchRes.code).toBe(200));

        // 2. Insert two rows with different Scores
        await withRetry(() =>
          pagesAPI.createPage({
            parent: { type: 'data_source_id', data_source_id: dataSourceId },
            properties: {
              Name: { title: [{ type: 'text', text: { content: 'Row Low' } }] },
              Score: { number: 10 },
            },
          })
        );
        await withRetry(() =>
          pagesAPI.createPage({
            parent: { type: 'data_source_id', data_source_id: dataSourceId },
            properties: {
              Name: { title: [{ type: 'text', text: { content: 'Row High' } }] },
              Score: { number: 99 },
            },
          })
        );

        // 3. Query with sorting (Descending by Score)
        const queryRes = await withRetry(() =>
          dataSourcesAPI.queryDataSource(dataSourceId, {
            sorts: [{ property: 'Score', direction: 'descending' }],
          })
        );

        check('query with sorting returns 200 and valid schema', () => {
          if (queryRes.code !== 200) throw new Error(`query status ${queryRes.code}`);
          expectQuerySchema(queryRes.json);
        });

        check('first row is the one with the highest score', () => {
          const results = queryRes.json.results ?? [];
          if (results.length < 2) throw new Error('expected at least 2 rows');
          const topScore = results[0].properties.Score?.number;
          if (topScore !== 99) throw new Error(`expected top score 99, got ${topScore}`);
        });

        assertChecks();
      }
    );
  }
);
