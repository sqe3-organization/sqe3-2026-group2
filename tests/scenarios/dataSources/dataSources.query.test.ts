import { describe, it, beforeAll, afterAll } from 'vitest';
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

describe('DataSources · query', { tags: ['dataSources', 'p2'], timeout: CASE_TIMEOUT_MS }, () => {
  let dataSourceId: string;

  beforeAll(async () => {
    startCase('DS-QUERY-SETUP');
    const parentId = await createParentPage('QA dataSources query parent');
    const { dataSourceId: dsId } = await createSampleDataSource(parentId);
    dataSourceId = dsId;

    // Seed 3 rows
    for (let i = 1; i <= 3; i++) {
      await withRetry(() =>
        pagesAPI.createPage({
          parent: { type: 'data_source_id', data_source_id: dataSourceId },
          properties: {
            Name: { title: [{ type: 'text', text: { content: `Row ${i}` } }] },
            Count: { number: i * 10 },
            Tags: { multi_select: [{ name: i % 2 === 0 ? 'A' : 'B' }] },
          },
        })
      );
    }
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it('queries all rows in the data source', { tags: ['happy-path', 'contract'] }, async () => {
    startCase('DS-QUERY-ALL');
    const res = await withRetry(() => dataSourcesAPI.queryDataSource(dataSourceId, {}));
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('body matches PaginatedQuerySchema', () => expectQuerySchema(res.json));
    check('at least 3 rows returned', () => {
      const results = res.json.results ?? [];
      if (results.length < 3) throw new Error(`expected >= 3 results, got ${results.length}`);
    });
    assertChecks();
  });

  it('filters rows by title equals', { tags: ['happy-path'] }, async () => {
    startCase('DS-QUERY-FILTER');
    const res = await withRetry(() =>
      dataSourcesAPI.queryDataSource(dataSourceId, {
        filter: { property: 'Name', title: { equals: 'Row 2' } },
      })
    );
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('exactly 1 row returned', () => {
      const results = res.json.results ?? [];
      if (results.length !== 1) throw new Error(`expected 1, got ${results.length}`);
    });
    assertChecks();
  });

  it('sorts rows by Count descending', { tags: ['happy-path'] }, async () => {
    startCase('DS-QUERY-SORT');
    const res = await withRetry(() =>
      dataSourcesAPI.queryDataSource(dataSourceId, {
        sorts: [{ property: 'Count', direction: 'descending' }],
      })
    );
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('first row is the highest Count', () => {
      const first = res.json.results?.[0];
      const count = first?.properties?.Count?.number ?? 0;
      if (count !== 30) throw new Error(`expected first Count 30, got ${count}`);
    });
    assertChecks();
  });

  it('paginates rows with page_size=2', { tags: ['boundary'] }, async () => {
    startCase('DS-QUERY-PAGE');
    const res = await withRetry(() =>
      dataSourcesAPI.queryDataSource(dataSourceId, { page_size: 2 })
    );
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('page_size is honored', () => {
      const results = res.json.results ?? [];
      if (results.length > 2) throw new Error(`expected <= 2, got ${results.length}`);
    });
    check('has_more is true when more rows exist', () => {
      if (res.json.results.length === 2 && res.json.has_more !== true) {
        throw new Error('expected has_more=true with 3 seeded rows and page_size=2');
      }
    });
    assertChecks();
  });
});
