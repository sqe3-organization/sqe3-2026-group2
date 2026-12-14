import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/comments/commentsConstants';
import {
  cleanupCase,
  commentsAPI,
  createComment,
  createParentPage,
  expectCommentListSchema,
  expectCommentSchema,
  replyToComment,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, startCase } from '../../hooks/comments/commentsContext';
import { pagesAPI } from '../../hooks/pages/pagesHooks'; // Importante para el borrado

describe(
  'Comments · end-to-end flow',
  { tags: ['comments', 'p2', 'e2e'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;

    beforeAll(async () => {
      startCase('CMT-E2E-SETUP');
      parentPageId = await createParentPage('QA comments e2e parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it(
      'CMT-E2E-001: runs the full create → retrieve → list → reply → verify flow',
      { tags: ['e2e'] },
      async () => {
        startCase('CMT-E2E-001');
        const created = await createComment(parentPageId, 'e2e root comment');
        check('root comment is contract-valid', () => expectCommentSchema(created));

        const reply = await replyToComment(created, 'e2e reply');
        check('reply is contract-valid', () => expectCommentSchema(reply));

        const finalList = await withRetry(() =>
          commentsAPI.listComments({ block_id: parentPageId })
        );
        check('final list envelope matches schema', () => expectCommentListSchema(finalList.json));
        assertChecks();
      }
    );

    it(
      'CMT-E2E-002: verifies that trashing the parent page does not immediately delete comments',
      { tags: ['e2e'] },
      async () => {
        startCase('CMT-E2E-002');

        const tempPage = await createParentPage('QA comments trash test');
        await createComment(tempPage, 'Will not be deleted immediately');

        // Trash the page
        await withRetry(() => pagesAPI.trashPage(tempPage));

        // Verify the page is in trash
        const pageRes = await withRetry(() => pagesAPI.getPage(tempPage));
        check('page is marked as in_trash', () => {
          if (pageRes.json?.in_trash !== true) {
            throw new Error(`expected page in_trash=true, got ${pageRes.json?.in_trash}`);
          }
        });

        // Verify comments are still accessible (Notion keeps them until permanent deletion)
        const listAfter = await withRetry(() => commentsAPI.listComments({ block_id: tempPage }));
        check('comments remain accessible while page is in trash', () => {
          if (listAfter.code !== 200) throw new Error(`expected 200, got ${listAfter.code}`);
          const results = listAfter.json?.results ?? [];
          if (results.length === 0) throw new Error('comments should still be listed');
        });

        assertChecks();
      }
    );
  }
);
