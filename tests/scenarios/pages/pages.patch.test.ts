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
  waitFor,
  cleanupCase,
  mkPage,
  createParentPage,
  fullRow,
  basicRow,
  dual,
  inQuery,
  val,
  expectPageSchema,
  commonChecks,
  authFails,
} from '../../hooks/pages/pagesHooks';

describe(
  'Activity #6 — Suite 05: PATCH /v1/pages/{page_id} — Preconditioned Page Updates',
  { tags: ['pages'] },
  () => {
    beforeAll(() => {
      expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
      expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    });

    it(
      'TC_PAGES_PATCH_001 - [Happy Path] @smoke @P1 Verify that one property can be updated',
      { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_001', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({ properties: { Count: { number: 99 } } });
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
            expectPageSchema(j, 'patch');
          });
          check('Count should be 99', () => {
            expect(j.properties.Count.number).to.eql(99);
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
      'TC_PAGES_PATCH_002 - [Happy Path] Verify that several properties can be updated in one request',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_002', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({
            properties: {
              Name: { title: [{ type: 'text', text: { content: 'renamed' } }] },
              Count: { number: 7 },
              Done: { checkbox: true },
              Choice: { select: { name: 'Opt2' } },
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
            expectPageSchema(j, 'patch');
          });
          check('Name', () => {
            expect(val(j.properties.Name)).to.eql('renamed');
          });
          check('Count', () => {
            expect(j.properties.Count.number).to.eql(7);
          });
          check('Done', () => {
            expect(j.properties.Done.checkbox).to.eql(true);
          });
          check('Choice', () => {
            expect(j.properties.Choice.select.name).to.eql('Opt2');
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
      'TC_PAGES_PATCH_003 - [Happy Path] Verify that properties that are not sent stay unchanged',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_003', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const b = await basicRow(p);
          const g = await send('GET', `${pagesPath}/${b.row.id}`, null);
          const s: NotionJson = {};
          ['Name', 'Choice', 'Tags', 'Done', 'Link'].forEach(
            (k: NotionJson) => (s[k] = val(g.json.properties[k]))
          );
          cv.set('snap', JSON.stringify(s));
          setBody({ properties: { Count: { number: 99 } } });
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
            expectPageSchema(j, 'patch');
          });
          const s = JSON.parse(cv.get('snap'));
          Object.keys(s).forEach((k: NotionJson) =>
            check('Property ' + k + ' should be unchanged', () => {
              expect(val(j.properties[k])).to.eql(s[k]);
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
      'TC_PAGES_PATCH_004 - [Happy Path] Verify that each writable property type can be updated',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_004', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const f = await fullRow(p);
          cv.set('extra', JSON.stringify({ u: f.userId, r: f.relRow.id }));
          setBody({ properties: { Count: { number: 99 } } });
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
            expectPageSchema(j, 'patch');
          });
          check('Count should be updated', () => {
            expect(j.properties.Count.number).to.eql(99);
          });
          const x = JSON.parse(cv.get('extra'));
          const upd: NotionJson = {
            Name: [{ title: [{ type: 'text', text: { content: 'upd' } }] }, 'upd'],
            Notes: [{ rich_text: [{ type: 'text', text: { content: 'upd notes' } }] }, 'upd notes'],
            Choice: [{ select: { name: 'Opt2' } }, 'Opt2'],
            Tags: [{ multi_select: [{ name: 'B' }] }, ['B']],
            Done: [{ checkbox: false }, false],
            When: [{ date: { start: '2026-12-01' } }, '2026-12-01'],
            Link: [{ url: 'https://example.org' }, 'https://example.org'],
            Mail: [{ email: 'new@example.com' }, 'new@example.com'],
            Phone: [{ phone_number: '+59171111111' }, '+59171111111'],
            Who: [{ people: [{ id: x.u }] }, [x.u]],
            Related: [{ relation: [] }, []],
            Files: [
              {
                files: [
                  {
                    name: 'g.png',
                    type: 'external',
                    external: { url: 'https://example.com/g.png' },
                  },
                ],
              },
              ['g.png'],
            ],
          };
          for (const k of Object.keys(upd)) {
            const body: NotionJson = {};
            body[k] = upd[k][0];
            const r = await send('PATCH', `${pagesPath}/${id}`, { properties: body });
            check('Updating ' + k + ' should return 200', () => {
              expect(r.code, 'status').to.eql(200);
            });
            check(k + ' should have the new value', () => {
              expect(val(r.json.properties[k])).to.eql(upd[k][1]);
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
      'TC_PAGES_PATCH_009 - [Happy Path] Verify that a page can be restored from the trash with all its data',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_009', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const b = await basicRow(p);
          cv.set('extra', b.name);
          await send('PATCH', `${pagesPath}/${b.row.id}`, { in_trash: true });
          setBody({ in_trash: false });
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
            expectPageSchema(j, 'patch');
          });
          check('in_trash should be false', () => {
            expect(j.in_trash).to.eql(false);
          });
          check('Name should be intact', () => {
            expect(val(j.properties.Name)).to.eql(cv.get('extra'));
          });
          check('Count should be intact', () => {
            expect(j.properties.Count.number).to.eql(10);
          });
          {
            const condition = await inQuery(cv.get('dsId'), id);
            check('[Data integrity] The row should be back in the query', () => {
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
      'TC_PAGES_PATCH_013 - [Happy Path] Verify that relation is replaced and the reverse relation is updated',
      { tags: ['happy-path', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_013', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const d = await dual(p, 1);
          const p2 = await mkPage(
            { type: 'data_source_id', data_source_id: d.projDs },
            { Name: { title: [{ type: 'text', text: { content: 'P2' } }] } }
          );
          cv.set(
            'extra',
            JSON.stringify({ p1: d.project.id, p2: p2.id, rev: d.revName, task: d.tasks[0] })
          );
          cv.set('pageId', d.tasks[0]);
          setBody({ properties: { Project: { relation: [{ id: p2.id }] } } });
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
            expectPageSchema(j, 'patch');
          });
          const x = JSON.parse(cv.get('extra'));
          check('The task should relate only to the second project', () => {
            expect(
              j.properties.Project.relation.map((r: NotionJson) => String(r.id).replace(/-/g, ''))
            ).to.eql([String(x.p2).replace(/-/g, '')]);
          });
          {
            const condition = await waitFor(async () => {
              const g = await send('GET', `${pagesPath}/${x.p1}`, null);
              return g.json.properties[x.rev].relation.length === 0;
            });
            check('[Data integrity] The first project reverse relation should be empty', () => {
              expect(!!condition).toBe(true);
            });
          }
          {
            const condition = await waitFor(async () => {
              const g = await send('GET', `${pagesPath}/${x.p2}`, null);
              return g.json.properties[x.rev].relation.some(
                (r: NotionJson) =>
                  String(r.id).replace(/-/g, '') === String(x.task).replace(/-/g, '')
              );
            });
            check(
              '[Data integrity] The second project reverse relation should list the task',
              () => {
                expect(!!condition).toBe(true);
              }
            );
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
      'TC_PAGES_PATCH_016 - [Negative] Verify that a request without the Authorization header is rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_PATCH_016',
          (req) => pagesAPI.updatePage(cv.get('pageId'), req.body, req.options),
          { options: { noAuth: true } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({ properties: { Count: { number: 5 } } });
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
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] Count should be unchanged', () => {
            expect(g.json.properties.Count.number).to.eql(10);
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
      'TC_PAGES_PATCH_017 - [Negative] Verify that invalid, expired and wrong-scheme credentials are rejected with 401',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase(
          'TC_PAGES_PATCH_017',
          (req) => pagesAPI.updatePage(cv.get('pageId'), req.body, req.options),
          { options: { token: 'ntn_invalid_token_000' } }
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({ properties: { Count: { number: 5 } } });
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
          await authFails('PATCH', '/v1/pages/' + id, { properties: { Count: { number: 5 } } });
          if (env('revokedToken')) {
            const r = await send(
              'PATCH',
              '/v1/pages/' + id,
              { properties: { Count: { number: 5 } } },
              { token: env('revokedToken') }
            );
            check('Revoked or expired token should return 401', () => {
              expect(r.code, 'status').to.eql(401);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('unauthorized');
            });
          }
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] Count should be unchanged', () => {
            expect(g.json.properties.Count.number).to.eql(10);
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
      'TC_PAGES_PATCH_024 - [Negative] Verify that read-only properties cannot be updated',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_024', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const f = await fullRow(p);
          cv.set('extra', f.userId);
          setBody({ properties: { Formula: { formula: { type: 'number', number: 1 } } } });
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
          const u = cv.get('extra');
          const ro: NotionJson = {
            Rollup: { rollup: { type: 'number', number: 1, function: 'sum' } },
            CreatedAt: { created_time: '2026-01-01T00:00:00.000Z' },
            CreatedBy: { created_by: { id: u } },
            EditedAt: { last_edited_time: '2026-01-01T00:00:00.000Z' },
            EditedBy: { last_edited_by: { id: u } },
            Uid: { unique_id: { number: 1 } },
          };
          for (const k of Object.keys(ro)) {
            const pr: NotionJson = {};
            pr[k] = ro[k];
            const r = await send('PATCH', `${pagesPath}/${id}`, { properties: pr });
            check('Read-only property ' + k + ' should be rejected', () => {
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
      'TC_PAGES_PATCH_025 - [Negative] Verify that a property value with the wrong type is rejected',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_025', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({ properties: { Count: { number: 'abc' } } });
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
          for (const x of [{ Choice: { select: 5 } }, { Done: { checkbox: { a: 1 } } }]) {
            const r = await send('PATCH', `${pagesPath}/${id}`, { properties: x });
            check('Type mismatch ' + Object.keys(x)[0] + ' should return 400', () => {
              expect(r.code, 'status').to.eql(400);
              expect(r.json.object).to.eql('error');
              expect(r.json.code).to.eql('validation_error');
            });
          }
          const g = await send('GET', `${pagesPath}/${id}`, null);
          check('[Data integrity] Count should be unchanged', () => {
            expect(g.json.properties.Count.number).to.eql(10);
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
      'TC_PAGES_PATCH_033 - [Negative] Verify that an update with one invalid property changes nothing',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_033', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          await basicRow(p);
          setBody({ properties: { Count: { number: 5 }, When: { date: { start: 'bad' } } } });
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
          check('[Data integrity] Count should be unchanged (atomic update)', () => {
            expect(g.json.properties.Count.number).to.eql(10);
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
      'TC_PAGES_PATCH_034 - [Negative] Verify that a page in the trash cannot be edited until it is restored',
      { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
      async () => {
        const testCase = startCase('TC_PAGES_PATCH_034', (req) =>
          pagesAPI.updatePage(cv.get('pageId'), req.body, req.options)
        );

        // PRECONDITIONS
        try {
          // Create the parent page under the root page shared with the integration
          const p = await createParentPage();
          const b = await basicRow(p);
          await send('PATCH', `${pagesPath}/${b.row.id}`, { in_trash: true });
          setBody({ properties: { Count: { number: 5 } } });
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
          check('Status code should be one of the expected codes', () => {
            expect([400]).to.include(res.status);
          });
          check('Response body should be a Notion error', () => {
            const errorBody = res.data;
            expect(errorBody.object).to.eql('error');
            expect(errorBody.message).to.be.a('string').and.not.equal('');
          });
          const r = await send('PATCH', `${pagesPath}/${id}`, { in_trash: false });
          check('Restoring with in_trash false alone should return 200', () => {
            expect(r.code, 'status').to.eql(200);
          });
          check('The page should be restored', () => {
            expect(r.json.in_trash).to.eql(false);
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
