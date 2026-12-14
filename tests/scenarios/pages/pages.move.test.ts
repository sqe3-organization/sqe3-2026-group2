import { describe, it, expect, beforeAll } from 'vitest';
import { Logger } from '../../../core/utils/logger';
import {
  startCase,
  cv,
  check,
  assertChecks,
  setBody,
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
  mkPage,
  createParentPage,
  dsBasic,
  tree,
  blocks,
  children,
  inQuery,
  commonChecks,
  authFails,
  expectPageSchema,
  expectErrorSchema,
} from '../../hooks/pages/pagesHooks';

describe(
  'Activity #6 — Suite 04: POST /v1/pages/{page_id}/move — Preconditioned Page Moves',
  { tags: ['pages'] },
  () => {
    beforeAll(() => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    });

    it(
      'TC_PAGES_MOVE_001 - [Happy Path] @smoke @P1 Verify that a page can be moved under another page',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_001', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse134 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse134.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse135 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse135.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          setBody({ parent: { type: 'page_id', page_id: p2 } });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const p2 = cv.get('parent2Id');
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Response schema should be valid (page object)', () => {
            expectPageSchema(res.data);
          });
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response should be a page', () => expect(j.object).to.eql('page'));
          check('parent.type should be page_id', () => {
            expect(j.parent.type).to.eql('page_id');
          });
          check('The new parent should be the destination', () => {
            expect(String(j.parent.page_id).replace(/-/g, '')).to.eql(String(p2).replace(/-/g, ''));
          });
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] GET should show the new parent', () => {
            expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
              String(p2).replace(/-/g, '')
            );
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
      'TC_PAGES_MOVE_002 - [Happy Path] Verify that a page can be moved into a data source',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_002', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse137 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse137.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          const d = await dsBasic(p);
          setBody({ parent: { type: 'data_source_id', data_source_id: d.ds } });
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
          check('Response schema should be valid (page object)', () => {
            expectPageSchema(res.data);
          });
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response should be a page', () => expect(j.object).to.eql('page'));
          check('parent.type should be data_source_id', () => {
            expect(j.parent.type).to.eql('data_source_id');
          });
          check('The data source should be the new parent', () => {
            expect(j.parent.data_source_id).to.eql(cv.get('dsId'));
          });
          {
            const condition = await inQuery(cv.get('dsId'), id);
            check('[Data integrity] The page should be a row of the data source', () => {
              expect(!!condition).toBe(true);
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
      'TC_PAGES_MOVE_004 - [Happy Path] Verify that id, url, creator, icon, cover and blocks stay unchanged after a move',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_004', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse141 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse141.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse142 = await createPage(
            Object.assign(
              {
                parent: { page_id: p },
                properties: { title: { title: [{ text: { content: uniq('mv') } }] } },
              },
              {
                icon: { type: 'emoji', emoji: '📝' },
                cover: { type: 'external', external: { url: 'https://example.com/c.png' } },
                children: blocks(10),
              }
            )
          );
          const c = pageResponse142.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);

          const g = await send('GET', `${pagesPath}/${c.id}`, null);
          cv.set(
            'snap',
            JSON.stringify({
              url: g.json.url,
              created_time: g.json.created_time,
              created_by: g.json.created_by.id,
              icon: g.json.icon,
              cover: g.json.cover,
              lt: g.json.last_edited_time,
            })
          );
          setBody({ parent: { type: 'page_id', page_id: p2 } });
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
          check('Response schema should be valid (page object)', () => {
            expectPageSchema(res.data);
          });
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response should be a page', () => expect(j.object).to.eql('page'));
          const s = JSON.parse(cv.get('snap'));
          check('id should be unchanged', () => {
            expect(j.id).to.eql(id);
          });
          check('url should be unchanged', () => {
            expect(j.url).to.eql(s.url);
          });
          check('created_time should be unchanged', () => {
            expect(j.created_time).to.eql(s.created_time);
          });
          check('created_by should be unchanged', () => {
            expect(j.created_by.id).to.eql(s.created_by);
          });
          check('icon should be unchanged', () => {
            expect(j.icon).to.eql(s.icon);
          });
          check('cover should be unchanged', () => {
            expect(j.cover).to.eql(s.cover);
          });
          check('last_edited_time should be updated', () => {
            expect(!!(new Date(j.last_edited_time) >= new Date(s.lt))).toBe(true);
          });
          {
            const actual = (await children(id)).length;
            const expected = 10;
            check('[Data integrity] The 10 blocks should be unchanged', () => {
              expect(actual).to.eql(expected);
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
      'TC_PAGES_MOVE_005 - [Happy Path] Verify that child pages move together with the page',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_005', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse144 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse144.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse145 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse145.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          const k1 = await mkPage(
            { page_id: c.id },
            { title: { title: [{ type: 'text', text: { content: 'k1' } }] } }
          );
          const k2 = await mkPage(
            { page_id: c.id },
            { title: { title: [{ type: 'text', text: { content: 'k2' } }] } }
          );
          cv.set('extra', JSON.stringify([k1.id, k2.id]));
          setBody({ parent: { type: 'page_id', page_id: p2 } });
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
          check('Response schema should be valid (page object)', () => {
            expectPageSchema(res.data);
          });
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response should be a page', () => expect(j.object).to.eql('page'));
          for (const k of JSON.parse(cv.get('extra'))) {
            const g = await send('GET', `${pagesPath}/${k}`, null);
            check('[Data integrity] The child page should still be accessible', () => {
              expect(g.code, 'status').to.eql(200);
            });
            check('[Data integrity] The child should keep the moved page as parent', () => {
              expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
                String(id).replace(/-/g, '')
              );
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
      'TC_PAGES_MOVE_010 - [Negative] Verify that invalid, expired and wrong-scheme credentials are rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_MOVE_010',
          (req) => pagesAPI.movePage(cv.get('pageId'), req.body, req.options),
          { options: { token: 'ntn_invalid_token_000' } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse156 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse156.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse157 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse157.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          setBody({ parent: { type: 'page_id', page_id: p2 } });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const p = cv.get('parentPageId');
        const p2 = cv.get('parent2Id');
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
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
          await authFails('POST', '/v1/pages/' + id + '/move', {
            parent: { type: 'page_id', page_id: p2 },
          });
          if (env('revokedToken')) {
            const r = await send(
              'POST',
              '/v1/pages/' + id + '/move',
              { parent: { type: 'page_id', page_id: p2 } },
              { token: env('revokedToken') }
            );
            check('Revoked or expired token should return 401', () => {
              expect(r.code, 'status').to.eql(401);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('unauthorized');
            });
          }
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] The page should stay in its original parent', () => {
            expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
              String(p).replace(/-/g, '')
            );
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
      'TC_PAGES_MOVE_013 - [Negative] Verify that a missing or empty parent is rejected with validation_error',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_013', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse165 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse165.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse166 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse166.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          setBody({});
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const p = cv.get('parentPageId');
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
          check('Status code should be 400', () => {
            expect(res.status).to.eql(400);
          });
          check('Response body should be a Notion error with code validation_error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.status).to.eql(400);
            expect(errorBody.code).to.eql('validation_error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          for (const b of [{ parent: {} }, { parent: null }]) {
            const r = await send('POST', '/v1/pages/' + id + '/move', b);
            check('Body ' + JSON.stringify(b) + ' should return 400', () => {
              expect(r.code, 'status').to.eql(400);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('validation_error');
              expectErrorSchema(r.json);
            });
          }
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] The page should stay in its original parent', () => {
            expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
              String(p).replace(/-/g, '')
            );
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
      'TC_PAGES_MOVE_014 - [Negative] Verify that a database_id parent is rejected with validation_error',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_014', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse168 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse168.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          const d = await dsBasic(p);
          setBody({ parent: { type: 'database_id', database_id: d.db } });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const p = cv.get('parentPageId');
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
          check('Status code should be 400', () => {
            expect(res.status).to.eql(400);
          });
          check('Response body should be a Notion error with code validation_error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.status).to.eql(400);
            expect(errorBody.code).to.eql('validation_error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] The page should stay in its original parent', () => {
            expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
              String(p).replace(/-/g, '')
            );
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
      'TC_PAGES_MOVE_021 - [Negative] Verify that a page cannot be moved into itself',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_021', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse184 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse184.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse185 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse185.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          setBody({ parent: { type: 'page_id', page_id: c.id } });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const p = cv.get('parentPageId');
        const id = cv.get('pageId');
        try {
          commonChecks(res);
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
          check('Status code should be one of the expected codes', () => {
            expect([400]).to.include(res.status);
          });
          check('Response body should be a Notion error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] The page should stay in its original parent', () => {
            expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
              String(p).replace(/-/g, '')
            );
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
      'TC_PAGES_MOVE_022 - [Negative] Verify that a page cannot be moved into one of its descendants',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_022', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const t = await tree(p, 2, 1);
          cv.set('pageId', t.top);
          cv.set('extra', JSON.stringify(t.all));
          setBody({ parent: { type: 'page_id', page_id: t.all[1].id } });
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
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
          check('Status code should be one of the expected codes', () => {
            expect([400]).to.include(res.status);
          });
          check('Response body should be a Notion error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          const all = JSON.parse(cv.get('extra'));
          const r = await send('POST', '/v1/pages/' + id + '/move', {
            parent: { type: 'page_id', page_id: all[2].id },
          });
          check('Moving into a grandchild should return 400', () => {
            expect([400]).to.include(r.code);
          });
          for (const x of all) {
            const g = await send('GET', `${pagesPath}/${x.id}`, null);
            check('[Data integrity] ' + x.id.slice(0, 8) + ' should keep its parent', () => {
              expect(String(g.json.parent.page_id).replace(/-/g, '')).to.eql(
                String(x.parent).replace(/-/g, '')
              );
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
      'TC_PAGES_MOVE_023 - [Negative] Verify that a page in the trash cannot be moved',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_MOVE_023', (req) =>
          pagesAPI.movePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a second parent page under the root page shared with the integration
          const secondParentResponse188 = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: {
              title: { title: [{ text: { content: 'QA parent 2 - ' + Date.now() } }] },
            },
          });
          const p2 = secondParentResponse188.json.id;
          cv.set('parent2Id', p2);

          // Create a page under the parent page
          const pageResponse189 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const c = pageResponse189.json;
          cv.set('pageId', c.id);
          cv.set('targetId', c.id);
          await send('PATCH', `${pagesPath}/${c.id}`, { in_trash: true });
          setBody({ parent: { type: 'page_id', page_id: p2 } });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        try {
          commonChecks(res);
          check('Error schema should be valid', () => {
            expectErrorSchema(res.data);
          });
          check('Status code should be one of the expected codes', () => {
            expect([400]).to.include(res.status);
          });
          check('Response body should be a Notion error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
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
