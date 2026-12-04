import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/dataSources/dataSourcesConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  createDataSource,
  createParentPage,
  dataSourcesAPI,
  env,
  withRetry,
} from '../../hooks/dataSources/dataSourcesHooks';
import { assertChecks, check, startCase } from '../../hooks/dataSources/dataSourcesContext';

describe(
  'DataSources · negative auth and payload',
  { tags: ['dataSources', 'p1', 'negative'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;

    beforeAll(async () => {
      startCase('DS-NEG-SETUP');
      parentPageId = await createParentPage('QA dataSources negative parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('rejects create with an invalid bearer token', { tags: ['p1'] }, async () => {
      startCase('DS-NEG-AUTH');
      const res = await withRetry(
        () =>
          dataSourcesAPI.createDataSource(
            {
              parent: { type: 'page_id', page_id: parentPageId },
              title: [{ type: 'text', text: { content: 'should fail' } }],
              properties: { Name: { title: {} } },
            },
            { token: 'ntn_invalid_token_000' }
          ),
        { fast: true }
      );
      check('status is 401 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 401, 'unauthorized');
      });
      assertChecks();
    });

    it('rejects create without the Notion-Version header', { tags: ['p1'] }, async () => {
      startCase('DS-NEG-VERSION');
      const res = await withRetry(
        () =>
          dataSourcesAPI.createDataSource(
            {
              parent: { type: 'page_id', page_id: parentPageId },
              title: [{ type: 'text', text: { content: 'no version' } }],
              properties: { Name: { title: {} } },
            },
            { omitNotionVersion: true }
          ),
        { fast: true }
      );
      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'missing_version');
      });
      assertChecks();
    });

    it('rejects create without properties', { tags: ['p2'] }, async () => {
      startCase('DS-NEG-NO-PROPS');
      const res = await withRetry(() =>
        dataSourcesAPI.createDataSource({
          parent: { type: 'page_id', page_id: parentPageId },
          title: [{ type: 'text', text: { content: 'no props' } }],
        })
      );
      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it('rejects create with a malformed parent page_id', { tags: ['p2'] }, async () => {
      startCase('DS-NEG-BAD-PARENT');
      const res = await withRetry(() =>
        dataSourcesAPI.createDataSource({
          parent: { type: 'page_id', page_id: 'not-a-uuid' },
          title: [{ type: 'text', text: { content: 'bad parent' } }],
          properties: { Name: { title: {} } },
        })
      );
      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it('rejects query with a malformed data source id', { tags: ['p2'] }, async () => {
      startCase('DS-NEG-BAD-QID');
      const res = await withRetry(() => dataSourcesAPI.queryDataSource('not-a-uuid', {}));
      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it('has a valid token configured for the smoke suite', { tags: ['p1'] }, () => {
      startCase('DS-NEG-ENV');
      check('NOTION_TOKEN is set', () => {
        if (!env('notionToken')) throw new Error('NOTION_TOKEN is empty');
      });
      assertChecks();
    });

    // Silence unused-import for createDataSource (used indirectly via helper in other tests)
    void createDataSource;
  }
);
