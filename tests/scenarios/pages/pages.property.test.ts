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
  createPage,
  cleanupCase,
  mkPage,
  createParentPage,
  mkDb,
  fullRow,
  relPage,
  allItems,
  propIds,
  expectPropertyItemSchema,
  commonChecks,
  authFails,
} from '../../hooks/pages/pagesHooks';

describe(
  'Activity #6 — Suite 03: GET /v1/pages/{page_id}/properties/{property_id} — Preconditioned Property Items',
  { tags: ['pages'] },
  () => {
    beforeAll(() => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    });

    it(
      'TC_PAGES_PROP_001 - [Happy Path] @smoke @P1 Verify that simple property types can be retrieved as property_item',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_001', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), cv.get('propId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await fullRow(p);
          const m = await propIds(cv.get('pageId'));
          cv.set('propId', m.Count);
          cv.set('extra', JSON.stringify(m));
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
          check('object should be property_item', () => {
            expect(j.object).to.eql('property_item');
          });
          check('type should be number', () => {
            expect(j.type).to.eql('number');
          });
          check('number should be 42', () => {
            expect(j.number).to.eql(42);
          });
          check('Response schema should be valid', () => {
            expectPropertyItemSchema(j);
          });
          const m = JSON.parse(cv.get('extra'));
          const types: NotionJson = {
            Count: 'number',
            Done: 'checkbox',
            Choice: 'select',
            When: 'date',
            Link: 'url',
            Mail: 'email',
            Phone: 'phone_number',
            CreatedAt: 'created_time',
            EditedAt: 'last_edited_time',
            Formula: 'formula',
          };
          for (const k of Object.keys(types)) {
            const r = await send('GET', `${pagesPath}/${id}/properties/${m[k]}`, null);
            check(k + ' should return 200', () => {
              expect(r.code, 'status').to.eql(200);
            });
            check(k + ' object should be property_item', () => {
              expect(r.json.object).to.eql('property_item');
            });
            check(k + ' type should be ' + types[k], () => {
              expect(r.json.type).to.eql(types[k]);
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
      'TC_PAGES_PROP_002 - [Happy Path] Verify that paginated property types are returned as a list',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_002', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), cv.get('propId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await fullRow(p);
          const m = await propIds(cv.get('pageId'));
          cv.set('propId', m.Name);
          cv.set('extra', JSON.stringify(m));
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
          check('Response should be a paginated property list', () => {
            expect(j.object).to.eql('list');
            expect(j.results).to.be.an('array');
            expect(j.has_more).to.be.a('boolean');
            expect(j).to.have.property('next_cursor');
            expect(j.type).to.eql('property_item');
            expect(j.property_item).to.be.an('object');
          });
          const m = JSON.parse(cv.get('extra'));
          for (const k of ['Notes', 'Related', 'Rollup', 'Who']) {
            const r = await send('GET', `${pagesPath}/${id}/properties/${m[k]}`, null);
            check(k + ' should return 200', () => {
              expect(r.code, 'status').to.eql(200);
            });
            check(k + ' should be a list', () => {
              expect(r.json.object).to.eql('list');
            });
            check(k + ' list type should be property_item', () => {
              expect(r.json.type).to.eql('property_item');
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
      'TC_PAGES_PROP_003 - [Happy Path] Verify that a relation with more than 25 references can be read completely through next_cursor',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_003', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), cv.get('propId'), cv.get('qs'), req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const r = await relPage(p, 30);
          cv.set('propId', r.propId);
          cv.set('qs', 'page_size=10');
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
          check('The first page should have 10 items', () => {
            expect(j.results.length).to.eql(10);
          });
          check('has_more should be true', () => {
            expect(j.has_more).to.eql(true);
          });
          const all = await allItems(id, cv.get('propId'), 10);
          check('30 references should be returned in total', () => {
            expect(all.items.length).to.eql(30);
          });
          check('There should be no duplicates', () => {
            expect(new Set(all.items.map((x: NotionJson) => x.relation.id)).size).to.eql(30);
          });
          check('Three pages of 10 expected', () => {
            expect(all.pages).to.eql(3);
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
      'TC_PAGES_PROP_004 - [Happy Path] Verify that formula properties return the correct result type',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_004', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), cv.get('propId'), undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const d = await mkDb(p, { Name: { title: {} }, Count: { number: {} } });
          await send('PATCH', '/v1/data_sources/' + d.ds, {
            properties: {
              Fstr: { formula: { expression: 'concat("a","b")' } },
              Fnum: { formula: { expression: '1 + 1' } },
              Fbool: { formula: { expression: 'true' } },
              Fdate: { formula: { expression: 'now()' } },
            },
          });
          const r = await mkPage(
            { type: 'data_source_id', data_source_id: d.ds },
            { Name: { title: [{ type: 'text', text: { content: 'f' } }] }, Count: { number: 1 } }
          );
          cv.set('pageId', r.id);
          const m = await propIds(r.id);
          cv.set('propId', m.Fnum);
          cv.set('extra', JSON.stringify(m));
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
          check('Formula type should be number', () => {
            expect(j.formula.type).to.eql('number');
          });
          check('Formula value should be 2', () => {
            expect(j.formula.number).to.eql(2);
          });
          const m = JSON.parse(cv.get('extra'));
          const s = await send('GET', `${pagesPath}/${id}/properties/${m.Fstr}`, null);
          check('String formula type', () => {
            expect(s.json.formula.type).to.eql('string');
          });
          check('String formula value', () => {
            expect(s.json.formula.string).to.eql('ab');
          });
          const b = await send('GET', `${pagesPath}/${id}/properties/${m.Fbool}`, null);
          check('Boolean formula type', () => {
            expect(b.json.formula.type).to.eql('boolean');
          });
          check('Boolean formula value', () => {
            expect(b.json.formula.boolean).to.eql(true);
          });
          const d = await send('GET', `${pagesPath}/${id}/properties/${m.Fdate}`, null);
          check('Date formula type', () => {
            expect(d.json.formula.type).to.eql('date');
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
      'TC_PAGES_PROP_009 - [Negative] Verify that invalid, expired and wrong-scheme credentials are rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_PROP_009',
          (req) => pagesAPI.getPageProperty(cv.get('pageId'), 'title', undefined, req.options),
          { options: { token: 'ntn_invalid_token_000' } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse101 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const createdPage100 = pageResponse101.json;
          cv.set('pageId', createdPage100.id);
          cv.set('targetId', createdPage100.id);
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
          await authFails('GET', '/v1/pages/' + id + '/properties/title');
          if (env('revokedToken')) {
            const r = await send('GET', '/v1/pages/' + id + '/properties/title', null, {
              token: env('revokedToken'),
            });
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
      'TC_PAGES_PROP_013 - [Negative] Verify that a property that does not exist on the page returns 404',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_013', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), 'zzzz', undefined, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();

          // Create a page under the parent page
          const pageResponse107 = await createPage({
            parent: { page_id: p },
            properties: { title: { title: [{ text: { content: 'QA page - ' + Date.now() } }] } },
          });
          const createdPage106 = pageResponse107.json;
          cv.set('pageId', createdPage106.id);
          cv.set('targetId', createdPage106.id);
        } catch (err) {
          Logger.error('[Pages] Precondition failed', String(err));
          cv.set('precondError', String(err));
        }

        // REQUEST UNDER TEST
        const res = await testCase.sendMain();

        // ASSERTIONS, DATA INTEGRITY AND CLEANUP
        try {
          commonChecks(res);
          check('Status code should be one of the expected codes', () => {
            expect([400, 404]).to.include(res.status);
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

    it(
      'TC_PAGES_PROP_026 - [Boundary] Verify that has_more is false at exactly page_size items and true at page_size plus one',
      { tags: ['boundary', 'p3'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PROP_026', (req) =>
          pagesAPI.getPageProperty(cv.get('pageId'), cv.get('propId'), cv.get('qs'), req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const a = await relPage(p, 5);
          cv.set('otherId', a.row.id);
          cv.set('extra', a.propId);
          const b = await relPage(p, 6);
          cv.set('propId', b.propId);
          cv.set('qs', 'page_size=5');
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
          check('5 items on the first page', () => {
            expect(j.results.length).to.eql(5);
          });
          check('6 items: has_more should be true', () => {
            expect(j.has_more).to.eql(true);
          });
          const nx = await send(
            'GET',
            `${pagesPath}/${id}/properties/${cv.get('propId')}` +
              ('page_size=5&start_cursor=' + j.next_cursor
                ? '?' + 'page_size=5&start_cursor=' + j.next_cursor
                : ''),
            null
          );
          check('The next page should have 1 item', () => {
            expect(nx.json.results.length).to.eql(1);
          });
          const five = await send(
            'GET',
            `${pagesPath}/${cv.get('otherId')}/properties/${cv.get('extra')}` + '?page_size=5',
            null
          );
          check('5 items: has_more should be false', () => {
            expect(five.json.has_more).to.eql(false);
          });
          check('5 items: next_cursor should be null', () => {
            expect(five.json.next_cursor).to.eql(null);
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
