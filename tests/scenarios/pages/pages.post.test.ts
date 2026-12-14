import { describe, it, expect, beforeAll } from 'vitest';
import { Logger } from '../../../core/utils/logger';
import {
  startCase,
  cv,
  check,
  assertChecks,
  setBody,
  track,
  type NotionJson,
} from '../../hooks/pages/pagesContext';
import {
  pagesAPI,
  env,
  CASE_TIMEOUT_MS,
  pagesPath,
  send,
  uniq,
  UUID,
  createPage,
  getp,
  cleanupCase,
  createParentPage,
  dsBasic,
  fullPrep,
  blk,
  blocks,
  cb,
  children,
  childCount,
  inQuery,
  val,
  expectPageSchema,
  commonChecks,
  authFails,
  PAGES_DATA,
} from '../../hooks/pages/pagesHooks';

describe(
  'Activity #6 — Suite 01: POST /v1/pages — Preconditioned Page Creation',
  { tags: ['pages'] },
  () => {
    beforeAll(() => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    });

    it(
      'TC_PAGES_001 - [Happy Path] @smoke @P1 Verify that a page can be created under a parent page',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_001', (req) =>
          pagesAPI.createPage(
            {
              parent: { page_id: cv.get('parentPageId') },
              properties: { title: { title: [{ text: { content: cv.get('pageTitle') } }] } },
            },
            req.options
          )
        );

        // PRECONDITIONS
        // 1. Parent page created by API under the root page shared with the integration
        // 2. Test data for the page that the test will create
        cv.set('pageTitle', uniq('QA product'));
        try {
          const response = await createPage({
            parent: { page_id: env('rootPageId') },
            properties: { title: { title: [{ text: { content: uniq('Parent') } }] } },
          });
          cv.set('parentPageId', response.json.id);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const jsonData: NotionJson = res.data;
        try {
          commonChecks(res);
          check('Status code should be 200', () => {
            expect(res.status).to.eql(200);
          });
          check('Response body should contain the expected data', () => {
            expect(jsonData.object).to.eql('page');
            expect(jsonData.id).to.match(UUID);
            expect(jsonData.parent.type).to.eql('page_id');
            expect(jsonData.parent.page_id).to.eql(cv.get('parentPageId'));
            expect(jsonData.properties.title.title[0].plain_text).to.eql(cv.get('pageTitle'));
            expect(jsonData.in_trash).toBe(false);
          });
          check('Response schema should be valid', () => {
            expectPageSchema(jsonData, 'post');
          });
          cv.set('pageId', jsonData?.id);
          track(jsonData?.id);

          // Data integrity. GET returns the same page
          const response = await getp(cv.get('pageId'));
          check('[Data integrity] - Status code should be 200', () => {
            expect(response.code).to.eql(200);
          });
          check('[Data integrity] - The retrieved page should match the created page', () => {
            const page = response.json;
            expect(page.id).to.eql(jsonData.id);
            expect(page.parent.page_id).to.eql(cv.get('parentPageId'));
            expect(page.properties.title.title[0].plain_text).to.eql(cv.get('pageTitle'));
          });
        } catch (err) {
          check('Test script should finish without errors', () => {
            throw err;
          });
        } finally {
          // CLEANUP. The created page and the parent page are moved to the trash
          await cleanupCase();
        }

        assertChecks();
      }
    );

    it(
      'TC_PAGES_002 - [Happy Path] @smoke @P1 Verify that a row can be created in a data source',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_002', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const d = await dsBasic(p);
          const t = uniq('row');
          cv.set('pageTitle', t);
          setBody({
            parent: { type: 'data_source_id', data_source_id: d.ds },
            properties: {
              Name: { title: [{ type: 'text', text: { content: t } }] },
              Count: { number: 42 },
            },
          });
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
            expectPageSchema(j, 'post');
          });
          check('Parent type should be data_source_id', () => {
            expect(j.parent.type).to.eql('data_source_id');
          });
          check('Count should be 42', () => {
            expect(j.properties.Count.number).to.eql(42);
          });
          check('Name should match', () => {
            expect(val(j.properties.Name)).to.eql(cv.get('pageTitle'));
          });
          {
            const condition = await inQuery(cv.get('dsId'), j.id);
            check('[Data integrity] The row should appear in the data source query', () => {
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
      'TC_PAGES_004 - [Happy Path] Verify that a page can be created with children blocks in the same order',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_004', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          setBody(
            cb(p, {
              children: [
                blk('heading_1', 'H'),
                blk('paragraph', 'P'),
                blk('bulleted_list_item', 'B'),
                blk('to_do', 'T', { checked: false }),
                blk('code', 'C', { language: 'javascript' }),
              ],
            })
          );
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
            expectPageSchema(j, 'post');
          });
          const bs = await children(j.id);
          check('[Data integrity] Blocks should keep the order and types', () => {
            expect(bs.map((b: NotionJson) => b.type)).to.eql([
              'heading_1',
              'paragraph',
              'bulleted_list_item',
              'to_do',
              'code',
            ]);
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
      'TC_PAGES_007 - [Happy Path] Verify that a row can be created with every writable property type',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_007', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const f = await fullPrep(p);
          setBody({
            parent: { type: 'data_source_id', data_source_id: f.d.ds },
            properties: f.fp.props,
          });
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
            expectPageSchema(j, 'post');
          });
          const E = JSON.parse(cv.get('expected'));
          Object.keys(E).forEach((k: NotionJson) =>
            check('Property ' + k + ' should keep the value sent', () => {
              expect(val(j.properties[k])).to.eql(E[k]);
            })
          );
          const g = await send('GET', `${pagesPath}/${j.id}`, null);
          Object.keys(E).forEach((k: NotionJson) =>
            check('[Data integrity] ' + k + ' persisted', () => {
              expect(val(g.json.properties[k])).to.eql(E[k]);
            })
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
      'TC_PAGES_012 - [Negative] @smoke @P1 Verify that a request without the Authorization header is rejected with 401',
      { tags: ['negative', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_012',
          (req) => pagesAPI.createPage(req.body, req.options),
          { options: { noAuth: true } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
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
          {
            const actual = await childCount(cv.get('parentPageId'));
            const expected = 0;
            check('[Data integrity] No page should be created', () => {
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
      'TC_PAGES_013 - [Negative] Verify that invalid, malformed, revoked and expired tokens are rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_013',
          (req) => pagesAPI.createPage(req.body, req.options),
          { options: { token: 'ntn_invalid_token_000' } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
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
          const body = JSON.parse(cv.get('lastBody'));
          await authFails('POST', '/v1/pages', body);
          if (env('revokedToken')) {
            const r = await send('POST', '/v1/pages', body, { token: env('revokedToken') });
            check('Revoked or expired token should return 401', () => {
              expect(r.code, 'status').to.eql(401);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('unauthorized');
            });
          }
          {
            const actual = await childCount(cv.get('parentPageId'));
            const expected = 0;
            check('[Data integrity] No page should be created', () => {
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
      'TC_PAGES_015 - [Negative] Verify that a request without the Notion-Version header is rejected with missing_version',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_015', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        // This test sends the request without the Notion-Version header
        testCase.request.removeHeader('Notion-Version');

        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        try {
          commonChecks(res);
          check('Status code should be 400', () => {
            expect(res.status).to.eql(400);
          });
          check('Response body should be a Notion error with code missing_version', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.status).to.eql(400);
            expect(errorBody.code).to.eql('missing_version');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          {
            const actual = await childCount(cv.get('parentPageId'));
            const expected = 0;
            check('[Data integrity] No page should be created', () => {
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
      'TC_PAGES_026 - [Negative] Verify that a property value that does not match the schema type is rejected',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_026', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const d = await dsBasic(p);
          setBody({
            parent: { type: 'data_source_id', data_source_id: d.ds },
            properties: {
              Name: { title: [{ type: 'text', text: { content: 'x' } }] },
              Count: { number: 'abc' },
            },
          });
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
          check('Message should name the property', () => expect(j.message).to.include('Count'));
          const ds = cv.get('dsId');
          const bad = [
            { Choice: { select: 5 } },
            { Done: { checkbox: { a: 1 } } },
            { Link: { url: ['x'] } },
            { Tags: { multi_select: 'A' } },
          ];
          for (const b of bad) {
            const r = await send('POST', '/v1/pages', {
              parent: { type: 'data_source_id', data_source_id: ds },
              properties: Object.assign(
                { Name: { title: [{ type: 'text', text: { content: 'x' } }] } },
                b
              ),
            });
            check('Type mismatch ' + Object.keys(b)[0] + ' should return 400', () => {
              expect(r.code, 'status').to.eql(400);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('validation_error');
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
      'TC_PAGES_027 - [Negative] Verify that a property that does not exist in the schema is rejected',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_027', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const d = await dsBasic(p);
          setBody({
            parent: { type: 'data_source_id', data_source_id: d.ds },
            properties: {
              Name: { title: [{ type: 'text', text: { content: 'x' } }] },
              Nmber: { number: 1 },
            },
          });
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
          check('Message should name the unknown property', () =>
            expect(j.message).to.include('Nmber')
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
      'TC_PAGES_028 - [Negative] Verify that a page under a page cannot set properties other than title',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_028', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody({
            parent: { page_id: p },
            properties: {
              title: { title: [{ type: 'text', text: { content: 'x' } }] },
              Status: { select: { name: 'x' } },
            },
          });
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        try {
          commonChecks(res);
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
          {
            const actual = await childCount(cv.get('parentPageId'));
            const expected = 0;
            check('[Data integrity] No page created', () => {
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
      'TC_PAGES_032 - [Negative] Verify that no partial page is created when one block is invalid',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_032', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const t = uniq('partial');
          setBody(
            cb(
              p,
              {
                children: [
                  blk('paragraph', '1'),
                  blk('paragraph', '2'),
                  blk('paragraph', '3'),
                  { object: 'block', type: 'foo', foo: {} },
                ],
              },
              t
            )
          );
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        try {
          commonChecks(res);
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
          {
            const actual = await childCount(cv.get('parentPageId'));
            const expected = 0;
            check('[Data integrity] No partial page should exist', () => {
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
      'TC_PAGES_034 - [Boundary] Verify that 100 blocks are accepted and 101 blocks are rejected',
      { tags: ['boundary', 'p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_034', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p, { children: blocks(100) }));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const p = cv.get('parentPageId');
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
            expectPageSchema(j, 'post');
          });
          {
            const actual = (await children(j.id)).length;
            const expected = 100;
            check('[Data integrity] 100 blocks should be stored', () => {
              expect(actual).to.eql(expected);
            });
          }
          const r = await send('POST', '/v1/pages', cb(p, { children: blocks(101) }));
          check('101 blocks should return 400', () => {
            expect(r.code, 'status').to.eql(400);
            expect(r.json.object).to.eql('error');
            expect(r.json.code).to.eql('validation_error');
          });
          const r2 = await send('POST', '/v1/pages', cb(p, { children: blocks(99) }));
          check('99 blocks should be accepted', () => {
            expect(r2.code, 'status').to.eql(200);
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
      'TC_PAGES_036 - [Boundary] Verify that rich text of 2,000 characters is accepted and 2,001 is rejected',
      { tags: ['boundary', 'p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_036', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p, { children: [blk('paragraph', 'x'.repeat(2000))] }));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const p = cv.get('parentPageId');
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
            expectPageSchema(j, 'post');
          });
          const bs = await children(j.id);
          check('[Data integrity] 2000 characters stored without truncation', () => {
            expect(
              bs[0].paragraph.rich_text.map((t: NotionJson) => t.plain_text).join('').length
            ).to.eql(2000);
          });
          const r = await send(
            'POST',
            '/v1/pages',
            cb(p, { children: [blk('paragraph', 'x'.repeat(2001))] })
          );
          check('2001 characters should return 400', () => {
            expect(r.code, 'status').to.eql(400);
            expect(r.json.object).to.eql('error');
            expect(r.json.code).to.eql('validation_error');
          });
          const r2 = await send(
            'POST',
            '/v1/pages',
            cb(p, { children: [blk('paragraph', 'x'.repeat(1999))] })
          );
          check('1999 characters should be accepted', () => {
            expect(r2.code, 'status').to.eql(200);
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
      'TC_PAGES_048 - [Negative] Verify that XSS and injection payloads are stored as literal text',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_048', (req) =>
          pagesAPI.createPage(req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          setBody(cb(p, {}, PAGES_DATA.literalTextPayloads[0].value));
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        const j: NotionJson = res.data;
        const p = cv.get('parentPageId');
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
            expectPageSchema(j, 'post');
          });
          check('The script tag should be stored as literal text', () => {
            expect(val(j.properties.title)).to.eql(PAGES_DATA.literalTextPayloads[0].value);
          });
          // Data-driven payloads (pages_dataset.json), the first one is the request under test
          for (const t of PAGES_DATA.literalTextPayloads.slice(1).map((d) => d.value)) {
            const r = await send(
              'POST',
              '/v1/pages',
              cb(p, { children: [blk('paragraph', t)] }, t)
            );
            check('Payload should be accepted as text: ' + t, () => {
              expect(r.code, 'status').to.eql(200);
            });
            check('Payload should be returned unchanged: ' + t, () => {
              expect(val(r.json.properties.title)).to.eql(t);
            });
            check('The payload should never be evaluated', () => {
              expect(!!(val(r.json.properties.title) !== '49')).toBe(true);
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
  }
);
