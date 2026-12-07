import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  startFlow,
  beginStep,
  cv,
  check,
  assertChecks,
  track,
  type NotionJson,
} from '../../hooks/pages/pagesContext';
import {
  env,
  CASE_TIMEOUT_MS,
  send,
  waitFor,
  getp,
  prop,
  patch,
  move,
  cleanupCase,
  parent,
  mkDb,
  dsBasic,
  fullRow,
  fullPrep,
  blocks,
  cb,
  children,
  childPages,
  childCount,
  query,
  inQuery,
  notInQuery,
  val,
  nodash,
  tp,
  PARENT,
  DSP,
  parent2,
  chk,
  eq,
  ok,
  pageOk,
  stepOk,
} from '../../hooks/pages/pagesHooks';

const T = CASE_TIMEOUT_MS;
type Flow = ReturnType<typeof startFlow>;

// Every flow gets its own context and moves its pages to the trash at the end
function useFlow(id: string) {
  const holder: { flow: Flow; failedStep?: string } = { flow: null as unknown as Flow };
  beforeAll(() => {
    expect(env('notionToken'), 'NOTION_TOKEN must be set').toBeTruthy();
    expect(env('rootPageId'), 'NOTION_ROOT_PAGE_ID must be set').toBeTruthy();
    holder.flow = startFlow(id);
  });
  // Fail fast inside the flow (Lab 06, Activity 3). Each step uses the data of the previous one,
  // so once a step fails the next steps of the same flow are skipped instead of failing in cascade.
  // Other flows keep running, and afterAll still moves the created pages to the trash
  beforeEach((ctx) => {
    if (holder.failedStep) ctx.skip(`${holder.failedStep} failed and the next steps depend on it`);
    ctx.onTestFailed(() => {
      holder.failedStep ??= ctx.task.name.split(' - ')[0];
    });
  });
  afterAll(async () => {
    await cleanupCase(holder.flow);
  }, T);
  return holder;
}

const titleOf = (page: NotionJson) => val(page.properties.title ?? page.properties.Name);

describe('Activity #6 — Suite 06: Chained E2E Workflows (Pages)', { tags: ['pages'] }, () => {
  // ==========================================================================
  // TC_E2E_001 — Create a row with every property type and read it back
  // ==========================================================================
  describe('TC_E2E_001 — Full lifecycle of a data source row: create and read', () => {
    const h = useFlow('TC_E2E_001');
    const s: {
      p: string;
      ds: string;
      props: NotionJson;
      expected: Record<string, NotionJson>;
      rowId: string;
    } = {
      p: '',
      ds: '',
      props: {},
      expected: {},
      rowId: '',
    };

    it(
      'TC_E2E_001_Step1 - [E2E] @smoke @P1 Create a database whose data source has every writable property type',
      { tags: ['e2e', 'p1'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_001_Step1');
        s.p = await parent();
        const f = await fullPrep(s.p);
        s.ds = f.d.ds;
        s.props = f.fp.props;
        s.expected = f.fp.expected;
        ok(s.ds, 'The data source should be created');
        check('The expected values should cover every writable type', () =>
          expect(Object.keys(s.expected).length).to.be.at.least(11)
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_001_Step2 - [E2E] @smoke @P1 POST /v1/pages with all properties and compare the response with the request',
      { tags: ['e2e', 'p1'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_001_Step2');
        const r = await send('POST', '/v1/pages', { parent: DSP(s.ds), properties: s.props });
        stepOk(r, 200, 'Create');
        pageOk(r.json, 'Create');
        s.rowId = r.json?.id;
        track(s.rowId);
        for (const k of Object.keys(s.expected))
          eq(
            val(r.json?.properties[k]),
            s.expected[k],
            `[Create] Property ${k} should match the value sent`
          );
        assertChecks();
      }
    );

    it(
      'TC_E2E_001_Step3 - [E2E] @smoke @P1 GET /v1/pages/{id} and compare each value with the request (data integrity)',
      { tags: ['e2e', 'p1'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_001_Step3');
        const g = await getp(s.rowId);
        stepOk(g, 200, 'GET');
        pageOk(g.json, 'GET');
        eq(g.json?.id, s.rowId, '[Data integrity] GET id should match');
        for (const k of Object.keys(s.expected))
          eq(
            val(g.json?.properties[k]),
            s.expected[k],
            `[Data integrity] GET property ${k} should match the value sent`
          );
        assertChecks();
      }
    );
  });

  // ==========================================================================
  // TC_E2E_002 + TC_E2E_003 — Update, read through both GET endpoints, query
  // ==========================================================================
  describe('TC_E2E_002 / TC_E2E_003 — Update properties, verify both GET endpoints and query the new values', () => {
    const h = useFlow('TC_E2E_002');
    const s = { rowId: '', ds: '', before: '', ids: {} as Record<string, string> };
    const filter = {
      filter: {
        and: [
          { property: 'Count', number: { equals: 77 } },
          { property: 'Choice', select: { equals: 'Opt2' } },
          { property: 'When', date: { equals: '2026-12-01' } },
        ],
      },
    };

    it(
      'TC_E2E_002_Step1 - [E2E] Create a full row and snapshot last_edited_time',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_002_Step1');
        const p = await parent();
        const f = await fullRow(p);
        s.rowId = f.row.id;
        s.ds = f.ds;
        const g = await getp(s.rowId);
        stepOk(g, 200, 'GET before the update');
        s.before = g.json?.last_edited_time;
        assertChecks();
      }
    );

    it(
      'TC_E2E_002_Step2 - [E2E] PATCH number, select and date',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_002_Step2');
        const u = await patch(s.rowId, {
          properties: {
            Count: { number: 77 },
            Choice: { select: { name: 'Opt2' } },
            When: { date: { start: '2026-12-01' } },
          },
        });
        stepOk(u, 200, 'PATCH');
        pageOk(u.json, 'PATCH');
        s.ids = {
          Count: u.json?.properties?.Count?.id,
          Choice: u.json?.properties?.Choice?.id,
          When: u.json?.properties?.When?.id,
        };
        ok(
          new Date(u.json?.last_edited_time) >= new Date(s.before),
          'last_edited_time should not go back'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_002_Step3 - [E2E] GET /v1/pages/{id} returns the new values',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_002_Step3');
        const g = await getp(s.rowId);
        stepOk(g, 200, 'GET');
        eq(g.json?.properties?.Count?.number, 77, '[Data integrity] GET Count');
        eq(g.json?.properties?.Choice?.select?.name, 'Opt2', '[Data integrity] GET Choice');
        eq(g.json?.properties?.When?.date?.start, '2026-12-01', '[Data integrity] GET When');
        assertChecks();
      }
    );

    it(
      'TC_E2E_002_Step4 - [E2E] GET /v1/pages/{id}/properties/{property_id} returns the new values',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_002_Step4');
        const a = await prop(s.rowId, s.ids.Count);
        stepOk(a, 200, 'Property item Count');
        eq(a.json?.number, 77, '[Data integrity] Property item Count');
        const b = await prop(s.rowId, s.ids.Choice);
        stepOk(b, 200, 'Property item Choice');
        eq(b.json?.select?.name, 'Opt2', '[Data integrity] Property item Choice');
        const c = await prop(s.rowId, s.ids.When);
        stepOk(c, 200, 'Property item When');
        eq(c.json?.date?.start, '2026-12-01', '[Data integrity] Property item When');
        assertChecks();
      }
    );

    it(
      'TC_E2E_003_Step1 - [E2E] Query the data source with a filter on the three updated values',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_003_Step1');
        const first = await send('POST', `/v1/data_sources/${s.ds}/query`, filter);
        stepOk(first, 200, 'Query');
        check('Query response should be a list', () => {
          expect(first.json?.object).to.eql('list');
          expect(first.json?.results).to.be.an('array');
        });
        let rs: NotionJson[] = [];
        const found = await waitFor(
          async () => {
            rs = (await query(s.ds, filter)).results;
            return rs.length === 1 && rs[0].id === s.rowId;
          },
          10,
          2000
        );
        ok(
          found,
          '[Data integrity] The query should return exactly the updated page (allowing for the indexing delay)'
        );
        assertChecks();
      }
    );
  });

  // ==========================================================================
  // TC_E2E_004 — Trash and restore without data loss
  // ==========================================================================
  describe('TC_E2E_004 — Trash and restore without data loss', () => {
    const h = useFlow('TC_E2E_004');
    const s = { rowId: '', ds: '', expected: {} as Record<string, NotionJson> };

    it(
      'TC_E2E_004_Step1 - [E2E] Create a row with known properties and 3 blocks',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_004_Step1');
        const p = await parent();
        const f = await fullRow(p);
        s.rowId = f.row.id;
        s.ds = f.ds;
        s.expected = f.expected;
        const a = await send('PATCH', `/v1/blocks/${s.rowId}/children`, { children: blocks(3) });
        stepOk(a, 200, 'Append 3 blocks');
        assertChecks();
      }
    );

    it(
      'TC_E2E_004_Step2 - [E2E] PATCH in_trash true, GET the page and check it is absent from the query',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_004_Step2');
        const r = await patch(s.rowId, { in_trash: true });
        stepOk(r, 200, '[Trash] PATCH');
        eq(r.json?.in_trash, true, '[Trash] in_trash should be true');
        const g = await getp(s.rowId);
        stepOk(g, 200, '[Trash] GET');
        eq(g.json?.in_trash, true, '[Trash] GET in_trash should be true');
        ok(await notInQuery(s.ds, s.rowId), '[Trash] The page should not appear in the query');
        assertChecks();
      }
    );

    it(
      'TC_E2E_004_Step3 - [E2E] PATCH in_trash false and compare properties, blocks and query with the snapshot',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_004_Step3');
        const r = await patch(s.rowId, { in_trash: false });
        stepOk(r, 200, '[Restore] PATCH');
        eq(r.json?.in_trash, false, '[Restore] in_trash should be false');
        const g = await getp(s.rowId);
        eq(g.json?.in_trash, false, '[Restore] GET in_trash should be false');
        for (const k of Object.keys(s.expected))
          eq(
            val(g.json?.properties[k]),
            s.expected[k],
            `[Data integrity] Property ${k} should be identical after restore`
          );
        eq((await children(s.rowId)).length, 3, '[Data integrity] The 3 blocks should be intact');
        ok(await inQuery(s.ds, s.rowId), '[Restore] The page should be back in the query');
        assertChecks();
      }
    );
  });

  // ==========================================================================
  // TC_E2E_006 — Move through every parent type
  // ==========================================================================
  describe('TC_E2E_006 — Move through every parent type', () => {
    const h = useFlow('TC_E2E_006');
    const s: NotionJson = {
      p: '',
      p2: '',
      dsA: '',
      dsB: '',
      id: '',
      snap: {},
      prev: '',
      title: '',
    };

    const verifyAfterMove = async (step: number, type: string, parentId: string) => {
      const g = await getp(s.id);
      stepOk(g, 200, `GET after move ${step}`);
      const t = g.json?.parent?.type;
      eq(t, type, `Move ${step} parent.type`);
      eq(nodash(g.json?.parent[t]), nodash(parentId), `Move ${step} parent id`);
      eq(g.json?.id, s.id, '[Data integrity] id never changes');
      eq(g.json?.url, s.snap.url, '[Data integrity] url never changes');
      eq(g.json?.created_by?.id, s.snap.cb, '[Data integrity] created_by never changes');
      eq(g.json?.icon, s.snap.icon, '[Data integrity] icon never changes');
      eq(g.json?.cover, s.snap.cover, '[Data integrity] cover never changes');
      eq((await children(s.id)).length, 2, '[Data integrity] blocks never change');
      ok(
        new Date(g.json?.last_edited_time) >= new Date(s.prev),
        'last_edited_time should not go back'
      );
      eq(titleOf(g.json), s.title, `The title should be kept after move ${step}`);
      s.prev = g.json?.last_edited_time;
      return g.json;
    };

    it(
      'TC_E2E_006_Step1 - [E2E] Create two parent pages, two data sources and a page under parent A',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_006_Step1');
        s.p = await parent();
        s.p2 = await parent2();
        s.dsA = (await dsBasic(s.p)).ds;
        s.dsB = (
          await mkDb(s.p, { Name: { title: {} }, Count: { number: {} }, Extra: { checkbox: {} } })
        ).ds;
        const body = cb(s.p, {
          icon: { type: 'emoji', emoji: '📝' },
          cover: { type: 'external', external: { url: 'https://example.com/c.png' } },
          children: blocks(2),
        });
        s.title = cv.get('pageTitle');
        const r = await send('POST', '/v1/pages', body);
        stepOk(r, 200, 'Create');
        pageOk(r.json, 'Create');
        s.id = r.json?.id;
        track(s.id);
        s.snap = {
          url: r.json?.url,
          cb: r.json?.created_by?.id,
          icon: r.json?.icon,
          cover: r.json?.cover,
        };
        s.prev = r.json?.last_edited_time;
        assertChecks();
      }
    );

    it(
      'TC_E2E_006_Step2 - [E2E] Move to parent B',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_006_Step2');
        stepOk(await move(s.id, PARENT(s.p2)), 200, 'Move 1');
        await verifyAfterMove(1, 'page_id', s.p2);
        assertChecks();
      }
    );

    it(
      'TC_E2E_006_Step3 - [E2E] Move to data source A',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_006_Step3');
        stepOk(await move(s.id, DSP(s.dsA)), 200, 'Move 2');
        await verifyAfterMove(2, 'data_source_id', s.dsA);
        assertChecks();
      }
    );

    it(
      'TC_E2E_006_Step4 - [E2E] Set Count and move to data source B with a different schema',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_006_Step4');
        stepOk(
          await patch(s.id, { properties: { Count: { number: 5 } } }),
          200,
          'Setting Count before the move'
        );
        stepOk(await move(s.id, DSP(s.dsB)), 200, 'Move 3');
        const g = await verifyAfterMove(3, 'data_source_id', s.dsB);
        eq(
          g.properties?.Count?.number,
          5,
          'Count (same name and type) should be kept in the second data source'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_006_Step5 - [E2E] Move back to parent A and keep only title',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_006_Step5');
        stepOk(await move(s.id, PARENT(s.p)), 200, 'Move 4');
        const g = await verifyAfterMove(4, 'page_id', s.p);
        eq(Object.keys(g.properties), ['title'], 'Only title should remain on a page parent');
        assertChecks();
      }
    );
  });

  // ==========================================================================
  // TC_E2E_011 — Errors leave no side effects
  // ==========================================================================
  describe('TC_E2E_011 — Errors leave no side effects', () => {
    const h = useFlow('TC_E2E_011');
    const s: NotionJson = { p: '', title: '', id: '' };
    // Pages with this title under the parent. Read through the block children because
    // /v1/search is eventually consistent and can take more than 20 s to index a new page
    const find = async () =>
      (await childPages(s.p)).filter((b: NotionJson) => b.child_page?.title === s.title);

    it(
      'TC_E2E_011_Step1 - [E2E] Create with an invalid token is rejected and creates nothing',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_011_Step1');
        s.p = await parent();
        const body = cb(s.p);
        s.title = cv.get('pageTitle');
        const r = await send('POST', '/v1/pages', body, { token: 'ntn_invalid_token_000' });
        chk(r, 401, 'unauthorized', 'Create with an invalid token should return 401');
        eq(
          (await childPages(s.p)).length,
          0,
          '[Data integrity] The failed create should not create a page'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_011_Step2 - [E2E] Resend with the valid token and find exactly one page with that title',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_011_Step2');
        const r = await send('POST', '/v1/pages', {
          parent: { page_id: s.p },
          properties: { title: tp(s.title) },
        });
        stepOk(r, 200, 'Resending with a valid token');
        s.id = r.json?.id;
        ok(
          await waitFor(async () => (await find()).length === 1),
          'Exactly one page with that title should exist under the parent'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_011_Step3 - [E2E] Invalid block, invalid property and invalid destination are rejected',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_011_Step3');
        const b1 = await send('POST', '/v1/pages', {
          parent: { page_id: s.p },
          properties: { title: tp(s.title + '-2') },
          children: [{ object: 'block', type: 'not_a_block', not_a_block: {} }],
        });
        chk(b1, 400, 'validation_error', 'Create with an invalid block should return 400');
        chk(
          await patch(s.id, { properties: { Bogus: { number: 1 } } }),
          400,
          'validation_error',
          'Update with an invalid property should return 400'
        );
        chk(
          await move(s.id, PARENT('abc')),
          400,
          'validation_error',
          'Move to an invalid destination should return 400'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_011_Step4 - [E2E] GET the page and search: no new page, no changed property, no changed parent',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_011_Step4');
        const g = await getp(s.id);
        stepOk(g, 200, 'GET');
        eq(
          val(g.json?.properties?.title),
          s.title,
          '[Data integrity] The title should be unchanged'
        );
        eq(
          nodash(g.json?.parent?.page_id),
          nodash(s.p),
          '[Data integrity] The parent should be unchanged'
        );
        eq(
          await childCount(s.p),
          1,
          '[Data integrity] Only one page should exist under the parent'
        );
        assertChecks();
      }
    );
  });
  // ==========================================================================
  // TC_E2E_012 — Rejected requests (400, 401, 404) across the page lifecycle
  // Lab 06, Activity 1.3. Adds E2E coverage to the error status codes of every Pages endpoint
  // ==========================================================================
  describe('TC_E2E_012 — Rejected requests on every Pages endpoint leave the page unchanged', () => {
    const h = useFlow('TC_E2E_012');
    const s: NotionJson = { p: '', id: '', title: '', missing: '' };
    const BAD_TOKEN = { token: 'ntn_invalid_token_000' };
    // Same format as the page created in Step1 but with the last character changed, so it does not exist
    const missingFrom = (id: string) => id.slice(0, -1) + (id.endsWith('0') ? '1' : '0');

    it(
      'TC_E2E_012_Step1 - [E2E] Create a parent page and a page under it',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_012_Step1');
        s.p = await parent();
        const r = await send('POST', '/v1/pages', cb(s.p));
        s.title = cv.get('pageTitle');
        stepOk(r, 200, 'Creating the page');
        pageOk(r.json, 'Created page');
        s.id = r.json?.id;
        s.missing = missingFrom(s.id || '');
        ok(s.id, 'The created page id should be passed to the next steps');
        assertChecks();
      }
    );

    it(
      'TC_E2E_012_Step2 - [E2E] GET, GET property, PATCH and move with an invalid token return 401',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_012_Step2');
        chk(
          await getp(s.id, BAD_TOKEN),
          401,
          'unauthorized',
          'GET page with an invalid token should return 401'
        );
        chk(
          await prop(s.id, 'title', undefined, BAD_TOKEN),
          401,
          'unauthorized',
          'GET property with an invalid token should return 401'
        );
        chk(
          await patch(s.id, { properties: { title: tp(s.title + '-changed') } }, BAD_TOKEN),
          401,
          'unauthorized',
          'PATCH with an invalid token should return 401'
        );
        chk(
          await move(s.id, PARENT(s.p), BAD_TOKEN),
          401,
          'unauthorized',
          'Move with an invalid token should return 401'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_012_Step3 - [E2E] GET the page and check the rejected requests changed nothing',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_012_Step3');
        const g = await getp(s.id);
        stepOk(g, 200, 'GET with a valid token');
        pageOk(g.json, 'Page after the rejected requests');
        eq(
          val(g.json?.properties?.title),
          s.title,
          '[Data integrity] The title should be unchanged'
        );
        eq(
          nodash(g.json?.parent?.page_id),
          nodash(s.p),
          '[Data integrity] The parent should be unchanged'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_012_Step4 - [E2E] Every endpoint returns 404 for a page id that does not exist',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_012_Step4');
        chk(await getp(s.missing), 404, 'object_not_found', 'GET page should return 404');
        chk(
          await prop(s.missing, 'title'),
          404,
          'object_not_found',
          'GET property should return 404'
        );
        chk(
          await patch(s.missing, { properties: { title: tp('x') } }),
          404,
          'object_not_found',
          'PATCH should return 404'
        );
        chk(await move(s.missing, PARENT(s.p)), 404, 'object_not_found', 'Move should return 404');
        chk(
          await send('POST', '/v1/pages', cb(s.missing, undefined, s.title + '-orphan')),
          404,
          'object_not_found',
          'POST under a parent that does not exist should return 404'
        );
        assertChecks();
      }
    );

    it(
      'TC_E2E_012_Step5 - [E2E] GET property with an invalid page id returns 400 and the parent still has one page',
      { tags: ['e2e', 'p2'], timeout: T },
      async () => {
        beginStep(h.flow, 'TC_E2E_012_Step5');
        chk(
          await prop('123', 'title'),
          400,
          'validation_error',
          'GET property with an invalid page id should return 400'
        );
        eq(
          await childCount(s.p),
          1,
          '[Data integrity] Only the page of Step1 should exist under the parent (no orphan page)'
        );
        assertChecks();
      }
    );
  });
});
