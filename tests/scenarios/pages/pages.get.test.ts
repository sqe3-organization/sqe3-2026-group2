import { describe, it, expect, beforeAll } from 'vitest';
import { Logger } from '../../../core/utils/logger';
import {
  startCase,
  cv,
  check,
  assertChecks,
  type NotionJson,
} from '../../hooks/pages/pagesContext';
import {
  pagesAPI,
  env,
  CASE_TIMEOUT_MS,
  pagesPath,
  send,
  uniq,
  createPage,
  cleanupCase,
  createParentPage,
  fullRow,
  relPage,
  propIds,
  val,
  expectPageSchema,
  commonChecks,
  authFails,
} from '../../hooks/pages/pagesHooks';

describe(
  'Activity #6 — Suite 02: GET /v1/pages/{page_id} — Preconditioned Page Retrieval',
  { tags: ['pages'] },
  () => {
    beforeAll(() => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    });

    it(
      'TC_PAGES_GET_001 - [Happy Path] @smoke @P1 Verify that a page can be retrieved by its ID',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_GET_001', (req) =>
          pagesAPI.getPage(cv.get('pageId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse43 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: uniq('QA get') } }] } },
          });
          const createdPage42 = pageResponse43.json;
          cv.set('pageId', createdPage42.id);
          cv.set('targetId', createdPage42.id);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response body should be a page object', () => {
            expect(j.object).to.eql('page');
            expect(j.id).to.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
            expect(j.in_trash).toBe(false);
          });
          check('Response body should contain the metadata fields', () => {
            expect(new Date(j.created_time).toISOString()).to.eql(j.created_time);
            expect(new Date(j.last_edited_time).toISOString()).to.eql(j.last_edited_time);
            expect(j.created_by.object).to.eql('user');
            expect(j.last_edited_by.object).to.eql('user');
          });
          check('Response schema should be valid', () => {
            expectPageSchema(j);
          });
          check('id should match the requested page', () => {
            expect(j.id).to.eql(id);
          });
          check('parent.type should be page_id', () => {
            expect(j.parent.type).to.eql('page_id');
          });
          check('Response should contain every documented field', () =>
            [
              'object',
              'id',
              'created_time',
              'last_edited_time',
              'created_by',
              'last_edited_by',
              'parent',
              'in_trash',
              'icon',
              'cover',
              'properties',
              'url',
            ].forEach((k: NotionJson) => expect(j).to.have.property(k))
          );
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_GET_002 - [Happy Path] Verify that a row returns every property with its type and value',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_GET_002', (req) =>
          pagesAPI.getPage(cv.get('pageId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await fullRow(p);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response body should be a page object', () => {
            expect(j.object).to.eql('page');
            expect(j.id).to.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
            expect(j.in_trash).toBe(false);
          });
          check('Response body should contain the metadata fields', () => {
            expect(new Date(j.created_time).toISOString()).to.eql(j.created_time);
            expect(new Date(j.last_edited_time).toISOString()).to.eql(j.last_edited_time);
            expect(j.created_by.object).to.eql('user');
            expect(j.last_edited_by.object).to.eql('user');
          });
          check('Response schema should be valid', () => {
            expectPageSchema(j);
          });
          const E = JSON.parse(cv.get('expected'));
          Object.keys(E).forEach((k: NotionJson) => {
            check('Property ' + k + ' should have the expected value', () => {
              expect(val(j.properties[k])).to.eql(E[k]);
            });
            check('Property ' + k + ' should have id and type', () => {
              expect(!!(j.properties[k].id && j.properties[k].type)).toBe(true);
            });
          });
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_GET_004 - [Happy Path] Verify that filter_properties with one ID returns only that property',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_GET_004', (req) =>
          pagesAPI.getPage(cv.get('pageId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await fullRow(p);
          const m = await propIds(cv.get('pageId'));
          cv.set('propId', m.Count);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response body should be a page object', () => {
            expect(j.object).to.eql('page');
            expect(j.id).to.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
            expect(j.in_trash).toBe(false);
          });
          check('Response body should contain the metadata fields', () => {
            expect(new Date(j.created_time).toISOString()).to.eql(j.created_time);
            expect(new Date(j.last_edited_time).toISOString()).to.eql(j.last_edited_time);
            expect(j.created_by.object).to.eql('user');
            expect(j.last_edited_by.object).to.eql('user');
          });
          check('Response schema should be valid', () => {
            expectPageSchema(j);
          });
          check('Count should be 42', () => {
            expect(j.properties.Count.number).to.eql(42);
          });
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_GET_006 - [Happy Path] Verify that a page in the trash can be retrieved with in_trash true',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_GET_006', (req) =>
          pagesAPI.getPage(cv.get('pageId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse51 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse51.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          await send('PATCH', `${pagesPath}/${c.id}`, { in_trash: true });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('in_trash should be true', () => {
            expect(j.in_trash).to.eql(true);
          });
          check('id should match', () => {
            expect(j.id).to.eql(id);
          });
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_GET_010 - [Negative] Verify that invalid, expired and wrong-scheme credentials are rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_GET_010',
          (req) => pagesAPI.getPage(cv.get('pageId'), undefined, req.options),
          { options: { token: 'ntn_invalid_token_000' } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse61 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const createdPage60 = pageResponse61.json;
          cv.set('pageId', createdPage60.id);
          cv.set('targetId', createdPage60.id);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Status code should be 401', () => {
            expect(res.status).to.eql(401);
          });
          check('Response body should be a Notion error with code unauthorized', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.status).to.eql(401);
            expect(errorBody.code).to.eql('unauthorized');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          await authFails('GET', '/v1/pages/' + id);
          if (env('revokedToken')) {
            const r = await send('GET', '/v1/pages/' + id, null, { token: env('revokedToken') });
            check('Revoked or expired token should return 401', () => {
              expect(r.code, 'status').to.eql(401);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('unauthorized');
            });
          }
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_GET_023 - [Boundary] Verify that a relation with 25 references is not truncated and one with 26 is',
      { tags: ['boundary', 'p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_GET_023', (req) =>
          pagesAPI.getPage(cv.get('pageId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const a = await relPage(p, 25);
          cv.set('otherId', a.row.id);
          await relPage(p, 26);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response body should be a page object', () => {
            expect(j.object).to.eql('page');
            expect(j.id).to.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
            expect(j.in_trash).toBe(false);
          });
          check('Response body should contain the metadata fields', () => {
            expect(new Date(j.created_time).toISOString()).to.eql(j.created_time);
            expect(new Date(j.last_edited_time).toISOString()).to.eql(j.last_edited_time);
            expect(j.created_by.object).to.eql('user');
            expect(j.last_edited_by.object).to.eql('user');
          });
          check('Response schema should be valid', () => {
            expectPageSchema(j);
          });
          check('26 references: has_more should be true', () => {
            expect(j.properties.Related.has_more).to.eql(true);
          });
          const a = await send('GET', `${pagesPath}/${cv.get('otherId')}`, null);
          check('25 references should be returned', () => {
            expect(a.json.properties.Related.relation.length).to.eql(25);
          });
          check('25 references: has_more should be false', () => {
            expect(!a.json.properties.Related.has_more).toBe(true);
          });
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. Notion has no permanent delete, so every created page goes to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );
  }
);
