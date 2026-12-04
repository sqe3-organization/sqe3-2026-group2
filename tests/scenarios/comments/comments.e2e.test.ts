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
  waitFor,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/comments/commentsContext';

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
      'runs the full create → retrieve → list → reply → verify flow',
      { tags: ['e2e'] },
      async () => {
        startCase('CMT-E2E-001');

        const created = await createComment(parentPageId, 'e2e root comment');
        check('root comment is contract-valid', () => expectCommentSchema(created));
        const rootId = created.id as string;
        const discussionId = created.discussion_id as string;
        check('root comment has a discussion_id', () => {
          if (!discussionId) throw new Error('discussion_id missing');
        });

        const retrieved = await withRetry(() => commentsAPI.retrieveComment(rootId));
        check('retrieve returns the same comment', () => {
          if (retrieved.code !== 200) throw new Error(`retrieve status ${retrieved.code}`);
          if (retrieved.json?.id !== rootId)
            throw new Error(`expected ${rootId}, got ${retrieved.json?.id}`);
        });

        const listed = await waitFor(async () => {
          const r = await withRetry(() => commentsAPI.listComments({ block_id: parentPageId }));
          return (r.json?.results ?? []).some((x: { id: string }) => x.id === rootId);
        });
        check('root comment is listed under the parent page', () => {
          if (!listed) throw new Error(`comment ${rootId} did not appear in list`);
        });

        const reply = await replyToComment(created, 'e2e reply');
        check('reply is contract-valid', () => expectCommentSchema(reply));
        check('reply shares the discussion with the root comment', () => {
          if (reply.discussion_id !== discussionId) {
            throw new Error(`expected discussion ${discussionId}, got ${reply.discussion_id}`);
          }
        });
        const replyId = reply.id as string;

        const bothListed = await waitFor(async () => {
          const r = await withRetry(() => commentsAPI.listComments({ block_id: parentPageId }));
          const ids = (r.json?.results ?? []).map((x: { id: string }) => x.id);
          return ids.includes(rootId) && ids.includes(replyId);
        });
        check('list contains both root and reply', () => {
          if (!bothListed) throw new Error('reply did not appear in list');
        });

        const finalList = await withRetry(() =>
          commentsAPI.listComments({ block_id: parentPageId })
        );
        check('final list envelope matches schema', () => expectCommentListSchema(finalList.json));
        check('context recorded commentId', () => {
          if (cv.get('commentId') !== rootId)
            throw new Error(`commentId in context does not match root (${rootId})`);
        });

        assertChecks();
      }
    );
  }
);
