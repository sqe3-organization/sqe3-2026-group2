import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/comments/commentsConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  commentsAPI,
  createParentPage,
  env,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, startCase } from '../../hooks/comments/commentsContext';

describe(
  'Comments · negative auth and payload',
  { tags: ['comments', 'p1', 'negative'], timeout: CASE_TIMEOUT_MS },
  () => {
    let parentPageId: string;

    beforeAll(async () => {
      startCase('CMT-NEG-SETUP');
      parentPageId = await createParentPage('QA comments negative parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('rejects a create call with an invalid bearer token', { tags: ['p1'] }, async () => {
      startCase('CMT-NEG-AUTH-INVALID');
      const res = await withRetry(
        () =>
          commentsAPI.createComment(
            {
              parent: { page_id: parentPageId },
              rich_text: [{ type: 'text', text: { content: 'should fail' } }],
            },
            { token: 'ntn_invalid_token_000' }
          ),
        { fast: true }
      );

      check('status is 401 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 401, 'unauthorized');
      });
      assertChecks();
    });

    it('rejects a create call without the Notion-Version header', { tags: ['p1'] }, async () => {
      startCase('CMT-NEG-VERSION');
      const res = await withRetry(
        () =>
          commentsAPI.createComment(
            {
              parent: { page_id: parentPageId },
              rich_text: [{ type: 'text', text: { content: 'no version' } }],
            },
            { omitNotionVersion: true }
          ),
        { fast: true }
      );

      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'missing_version');
      });
      assertChecks();
    });

    it('rejects a create call with a malformed page_id', { tags: ['p2'] }, async () => {
      startCase('CMT-NEG-BAD-PAGE');
      const res = await withRetry(() =>
        commentsAPI.createComment({
          parent: { page_id: 'not-a-uuid' },
          rich_text: [{ type: 'text', text: { content: 'bad page' } }],
        })
      );

      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it('rejects a create call with no parent field', { tags: ['p2'] }, async () => {
      startCase('CMT-NEG-NO-PARENT');
      const res = await withRetry(() =>
        commentsAPI.createComment({
          rich_text: [{ type: 'text', text: { content: 'orphan comment' } }],
        })
      );

      check('status is 400 and body is a Notion error', () => {
        assertNotionErrorFromSendResult(res, 400, 'validation_error');
      });
      assertChecks();
    });

    it(
      'rejects a create call when both parent and discussion_id are provided',
      { tags: ['p2'] },
      async () => {
        startCase('CMT-NEG-DOUBLE-TARGET');
        const res = await withRetry(() =>
          commentsAPI.createComment({
            parent: { page_id: parentPageId },
            discussion_id: '00000000-0000-4000-8000-000000000000',
            rich_text: [{ type: 'text', text: { content: 'double target' } }],
          })
        );

        check('status is 400 and body is a Notion error', () => {
          assertNotionErrorFromSendResult(res, 400, 'validation_error');
        });
        assertChecks();
      }
    );

    it('has a valid token configured for the smoke suite', { tags: ['p1'] }, () => {
      startCase('CMT-NEG-ENV');
      check('NOTION_TOKEN is set', () => {
        if (!env('notionToken')) throw new Error('NOTION_TOKEN is empty');
      });
      assertChecks();
    });
  }
);
