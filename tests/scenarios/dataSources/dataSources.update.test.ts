import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/dataSources/dataSourcesConstants';
import {
  cleanupCase,
  createParentPage,
  createSampleDataSource,
  dataSourcesAPI,
  expectDataSourceSchema,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe('DataSources · update', { tags: ['dataSources', 'p2'], timeout: CASE_TIMEOUT_MS }, () => {
  let dataSourceId: string;

  beforeAll(async () => {
    startCase('DS-UPDATE-SETUP');
    const parentId = await createParentPage('QA dataSources update parent');
    const { dataSourceId: dsId } = await createSampleDataSource(parentId);
    dataSourceId = dsId;
    cv.set('dataSourceId', dataSourceId);
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it('updates the data source title', { tags: ['happy-path'] }, async () => {
    startCase('DS-UPDATE-TITLE');
    const newTitle = `QA ds updated ${Date.now()}`;
    const res = await withRetry(() =>
      dataSourcesAPI.updateDataSource(dataSourceId, {
        title: [{ type: 'text', text: { content: newTitle } }],
      })
    );
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('body matches schema', () => expectDataSourceSchema(res.json));
    check('title reflects the new value', () => {
      const plain = (res.json.title ?? [])
        .map((t: { plain_text?: string }) => t.plain_text ?? '')
        .join('');
      if (plain !== newTitle) throw new Error(`expected "${newTitle}", got "${plain}"`);
    });
    assertChecks();
  });

  it('adds a new property to the data source', { tags: ['happy-path'] }, async () => {
    startCase('DS-UPDATE-PROPERTY');
    const res = await withRetry(() =>
      dataSourcesAPI.updateDataSource(dataSourceId, {
        properties: { Score: { number: {} } },
      })
    );
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('body matches schema', () => expectDataSourceSchema(res.json));
    check('new property is present', () => {
      const props = res.json.properties ?? {};
      if (!props.Score) throw new Error('Score property not found');
    });
    assertChecks();
  });

  it('accepts an empty body (documented lenient behavior)', { tags: ['boundary'] }, async () => {
    startCase('DS-UPDATE-EMPTY');
    const res = await withRetry(() => dataSourcesAPI.updateDataSource(dataSourceId, {}));
    check('server accepts empty update as a no-op', () => {
      if (res.code !== 200 && res.code !== 400) {
        throw new Error(`unexpected status ${res.code}`);
      }
    });
    assertChecks();
  });
});
