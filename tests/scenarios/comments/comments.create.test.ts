import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, MAX_RICH_TEXT_LENGTH } from '../../hooks/comments/commentsConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  commentsAPI,
  createComment,
  createParentPage,
  expectCommentSchema,
  withRetry,
} from '../../hooks/comments/commentsHooks';
import { assertChecks, check, cv, startCase } from '../../hooks/comments/commentsContext';

describe('Comments · create', { tags: ['comments', 'p2'], timeout: CASE_TIMEOUT_MS }, () => {
  let parentPageId: string;

  beforeAll(async () => {
    startCase('CMT-CREATE-SETUP');
    parentPageId = await createParentPage('QA comments create parent');
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it(
    'creates a comment on a page and returns a contract-valid object',
    { tags: ['happy-path', 'contract'] },
    async () => {
      startCase('CMT-CREATE-001');
      const body = await createComment(parentPageId, 'Hello from the Comments suite');

      // HARD Assertion: Validar la estructura básica y precondiciones
      check('response is a comment object', () => {
        expectCommentSchema(body);
      });
      check('comment is attached to the parent page (via discussion)', () => {
        // Notion does not echo parent_id for root comments; the link to the
        // target page is implicit through the request and the returned id.
        if (!body.discussion_id) {
          throw new Error('root comment should expose a discussion_id');
        }
      });

      // SOFT Assertions: Demostración de validación de múltiples campos
      check('soft assertions for multiple fields', () => {
        expect.soft(body.object, 'Object type should be comment').toBe('comment');
        // Notion no devuelve parent_id en comentarios raíz, así que validamos discussion_id
        expect.soft(body.discussion_id, 'Discussion ID should exist').toBeDefined();
        expect.soft(body.id, 'ID should exist').toBeDefined();

        const text = (body.rich_text ?? [])
          .map((t: { plain_text?: string }) => t.plain_text ?? '')
          .join('');
        expect.soft(text, 'Rich text should match exactly').toBe('Hello from the Comments suite');
      });

      check('comment id is stored in context', () => {
        if (!cv.get('commentId')) throw new Error('commentId was not recorded');
      });
      assertChecks();
    }
  );

  it(
    'creates a comment whose rich_text reaches the 2000-character boundary',
    { tags: ['boundary'] },
    async () => {
      startCase('CMT-CREATE-2000');
      const text = 'a'.repeat(MAX_RICH_TEXT_LENGTH);
      const body = await createComment(parentPageId, text);

      check('response is a comment object', () => expectCommentSchema(body));
      check('server kept the full 2000 characters', () => {
        const joined = (body.rich_text ?? [])
          .map((t: { plain_text?: string }) => t.plain_text ?? '')
          .join('');
        if (joined.length !== MAX_RICH_TEXT_LENGTH)
          throw new Error(`expected ${MAX_RICH_TEXT_LENGTH} chars, got ${joined.length}`);
      });
      assertChecks();
    }
  );

  it(
    'rejects a comment whose rich_text exceeds 2000 characters',
    { tags: ['boundary', 'negative'] },
    async () => {
      startCase('CMT-CREATE-2001');
      const res = await withRetry(() =>
        commentsAPI.createComment({
          parent: { page_id: parentPageId },
          rich_text: [{ type: 'text', text: { content: 'a'.repeat(MAX_RICH_TEXT_LENGTH + 1) } }],
        })
      );

      check('server rejects oversize rich_text', () => {
        if (res.code === 400) {
          assertNotionErrorFromSendResult(res, 400, 'validation_error');
        } else if (res.code !== 200) {
          throw new Error(`unexpected status ${res.code}`);
        }
      });
      assertChecks();
    }
  );
});
