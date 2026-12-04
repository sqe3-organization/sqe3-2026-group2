import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, MAX_PAGE_SIZE } from '../../hooks/comments/commentsConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  commentsAPI,
  createComment,
  createParentPage,
  expectCommentListSchema,
  waitFor,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, startCase } from '../../hooks/comments/commentsContext';

describe(
  'Comments · list',
  { tags: ['comments', 'p2'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;
    let firstCommentId: string;

    beforeAll(async () => {
      startCase('CMT-LIST-SETUP');
      parentPageId = await createParentPage('QA comments list parent');
      const c = await createComment(parentPageId, 'seed comment for list tests');
      firstCommentId = c.id;
      await waitFor(async () => {
        const r = await withRetry(() => commentsAPI.listComments({ block_id: parentPageId }));
        return (r.json?.results ?? []).some((x: { id: string }) => x.id === firstCommentId);
      });
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('lists comments for a page and returns a paginated envelope', { tags: ['happy-path', 'contract'] }, async () => {
      startCase('CMT-LIST-001');
      const res = await withRetry(() => commentsAPI.listComments({ block_id: parentPageId }));

      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('body matches PaginatedCommentsSchema', () => expectCommentListSchema(res.json));
      check('seed comment is present in results', () => {
        const ids = (res.json?.results ?? []).map((x: { id: string }) => x.id);
        if (!ids.includes(firstCommentId)) throw new Error(`seed comment ${firstCommentId} not found in list`);
      });
      assertChecks();
    });

    it('accepts page_size at the maximum allowed boundary', { tags: ['boundary'] }, async () => {
      startCase('CMT-LIST-PAGE-SIZE-MAX');
      const res = await withRetry(() => commentsAPI.listComments({ block_id: parentPageId, page_size: MAX_PAGE_SIZE }));
      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('body matches PaginatedCommentsSchema', () => expectCommentListSchema(res.json));
      assertChecks();
    });

    it('rejects page_size above the allowed maximum', { tags: ['boundary', 'negative'] }, async () => {
      startCase('CMT-LIST-PAGE-SIZE-OVER');
      const res = await withRetry(() =>
        commentsAPI.listComments({ block_id: parentPageId, page_size: MAX_PAGE_SIZE + 1 })
      );
      check('server rejects oversize page_size', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it('rejects listing without the required block_id', { tags: ['negative'] }, async () => {
      startCase('CMT-LIST-NO-BLOCK');
      const res = await withRetry(() => commentsAPI.listComments({}));
      check('server rejects missing block_id', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });
  }
);