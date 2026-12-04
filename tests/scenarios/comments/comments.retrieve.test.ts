import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/comments/commentsConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  commentsAPI,
  createComment,
  createParentPage,
  expectCommentSchema,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, startCase } from '../../hooks/comments/commentsContext';

describe(
  'Comments · retrieve',
  { tags: ['comments', 'p2'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;
    let commentId: string;

    beforeAll(async () => {
      startCase('CMT-RETRIEVE-SETUP');
      parentPageId = await createParentPage('QA comments retrieve parent');
      const c = await createComment(parentPageId, 'seed comment for retrieve tests');
      commentId = c.id;
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('retrieves an existing comment by id', { tags: ['happy-path', 'contract'] }, async () => {
      startCase('CMT-RETRIEVE-001');
      const res = await withRetry(() => commentsAPI.retrieveComment(commentId));

      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('body matches CommentObjectSchema', () => expectCommentSchema(res.json));
      check('returned id matches the requested one', () => {
        if (res.json?.id !== commentId) throw new Error(`expected ${commentId}, got ${res.json?.id}`);
      });
      assertChecks();
    });

    it('returns 404 for a syntactically valid but unknown comment id', { tags: ['negative'] }, async () => {
      startCase('CMT-RETRIEVE-404');
      const fakeId = '00000000-0000-4000-8000-000000000000';
      const res = await withRetry(() => commentsAPI.retrieveComment(fakeId));

      check('status is 404 and body is a Notion error', () => {
      assertNotionErrorFromSendResult(res, 404, 'object_not_found');
        });
      assertChecks();
    });

    it('returns 400 for a malformed comment id', { tags: ['negative'] }, async () => {
      startCase('CMT-RETRIEVE-400');
      const res = await withRetry(() => commentsAPI.retrieveComment('not-a-uuid'));

      check('status is 400 and body is a Notion error', () => {
      assertNotionErrorFromSendResult(res, 400, 'validation_error');
        });
      assertChecks();
    });
  }
);