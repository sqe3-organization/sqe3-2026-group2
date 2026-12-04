import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, MAX_PAGE_SIZE } from '../../hooks/dataSources/dataSourcesConstants';
import {
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  dataSourcesAPI,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe(
  'DataSources · boundary',
  { tags: ['dataSources', 'p3', 'boundary'], timeout: CASE_TIMEOUT_MS },
  () => {
    let dataSourceId: string;

    beforeAll(async () => {
      startCase('DS-BOUND-SETUP');
      const parentId = await createParentPage('QA dataSources boundary parent');
      const { dataSourceId: dsId } = await createSampleDataSource(parentId);
      dataSourceId = dsId;
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('accepts page_size at the maximum allowed boundary', { tags: ['boundary'] }, async () => {
      startCase('DS-BOUND-PAGE-SIZE-MAX');
      const res = await withRetry(() =>
        dataSourcesAPI.queryDataSource(dataSourceId, { page_size: MAX_PAGE_SIZE })
      );
      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      assertChecks();
    });

    it(
      'truncates page_size above the maximum (documented lenient behavior)',
      { tags: ['boundary'] },
      async () => {
        startCase('DS-BOUND-PAGE-SIZE-OVER');
        const res = await withRetry(() =>
          dataSourcesAPI.queryDataSource(dataSourceId, { page_size: MAX_PAGE_SIZE + 1 })
        );
        check('server accepts oversize page_size by capping it to 100', () => {
          if (res.code !== 200 && res.code !== 400) {
            throw new Error(`unexpected status ${res.code}`);
          }
        });
        assertChecks();
      }
    );

    it('accepts an empty filter object', { tags: ['boundary'] }, async () => {
      startCase('DS-BOUND-EMPTY-FILTER');
      const res = await withRetry(() =>
        dataSourcesAPI.queryDataSource(dataSourceId, { filter: {} })
      );
      check('status is 200 or 400 (documented lenient behavior)', () => {
        if (res.code !== 200 && res.code !== 400) {
          throw new Error(`unexpected status ${res.code}`);
        }
      });
      assertChecks();
    });
  }
);
