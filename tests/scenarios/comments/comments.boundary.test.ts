import { describe, it, beforeAll, afterAll } from 'vitest';
import {
  CASE_TIMEOUT_MS,
  MAX_PAGE_SIZE,
  MAX_RICH_TEXT_LENGTH,
} from '../../hooks/comments/commentsConstants';
import {
  cleanupCase,
  commentsAPI,
  createComment,
  createParentPage,
  expectCommentSchema,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/comments/commentsContext';

describe(
  'Comments · boundary',
  { tags: ['comments', 'p3', 'boundary'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;

    beforeAll(async () => {
      startCase('CMT-BOUND-SETUP');
      parentPageId = await createParentPage('QA comments boundary parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('accepts a single-character comment', { tags: ['boundary'] }, async () => {
      startCase('CMT-BOUND-1CHAR');
      const body = await createComment(parentPageId, 'x');
      check('response is a comment object', () => expectCommentSchema(body));
      check('plain_text is exactly one character', () => {
        const text = (body.rich_text ?? [])
          .map((t: { plain_text?: string }) => t.plain_text ?? '')
          .join('');
        if (text.length !== 1) throw new Error(`expected 1 char, got ${text.length}`);
      });
      assertChecks();
    });

    it(
      'accepts a comment exactly at the 2000-character limit',
      { tags: ['boundary'] },
      async () => {
        startCase('CMT-BOUND-2000');
        const body = await createComment(parentPageId, 'b'.repeat(MAX_RICH_TEXT_LENGTH));
        check('response is a comment object', () => expectCommentSchema(body));
        assertChecks();
      }
    );

    it('accepts page_size=1 on list', { tags: ['boundary'] }, async () => {
      startCase('CMT-BOUND-PAGE-SIZE-1');
      await createComment(parentPageId, 'seed for page_size=1');
      const res = await withRetry(() =>
        commentsAPI.listComments({ block_id: parentPageId, page_size: 1 })
      );
      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('results length is at most 1', () => {
        const results = res.json?.results ?? [];
        if (results.length > 1) throw new Error(`expected at most 1, got ${results.length}`);
      });
      assertChecks();
    });

    it('accepts page_size at the maximum boundary', { tags: ['boundary'] }, async () => {
      startCase('CMT-BOUND-PAGE-SIZE-MAX');
      const res = await withRetry(() =>
        commentsAPI.listComments({ block_id: parentPageId, page_size: MAX_PAGE_SIZE })
      );
      check('status is 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      assertChecks();
    });

    it(
      'accepts a create call with an empty rich_text array as a valid empty comment',
      { tags: ['boundary'] },
      async () => {
        startCase('CMT-BOUND-EMPTY-RICH-TEXT');
        const res = await withRetry(() =>
          commentsAPI.createComment({ parent: { page_id: parentPageId }, rich_text: [] })
        );

        check('server accepts empty rich_text as a 200', () => {
          if (res.code !== 200) {
            throw new Error(`expected 200, got ${res.code}`);
          }
        });
        check('response is a comment object with empty rich_text', () => {
          expectCommentSchema(res.json);
          if (!Array.isArray(res.json?.rich_text) || res.json.rich_text.length !== 0) {
            throw new Error('expected an empty rich_text array in the response');
          }
        });
        check('the empty comment was recorded in the context', () => {
          cv.set('emptyCommentId', res.json?.id ?? '');
          if (!cv.get('emptyCommentId')) {
            throw new Error('comment id was not returned');
          }
        });
        assertChecks();
      }
    );
  }
);
