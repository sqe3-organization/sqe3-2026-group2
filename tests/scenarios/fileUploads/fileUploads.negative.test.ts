import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS } from '../../hooks/fileUploads/fileUploadsConstants';
import {
  assertNotionErrorFromSendResult,
  cleanupCase,
  createParentPage,
  fileUploadsAPI,
  withRetry,
} from '../../hooks/fileUploads/fileUploadsHooks';
import { assertChecks, check, startCase } from '../../hooks/fileUploads/fileUploadsContext';

describe(
  'FileUploads · negative',
  { tags: ['fileUploads', 'p1', 'negative'], timeout: CASE_TIMEOUT_MS },
  () => {
    beforeAll(async () => {
      startCase('FU-NEG-SETUP');
      await createParentPage('QA fileUploads negative parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('rejects create with invalid bearer token', { tags: ['p1'] }, async () => {
      startCase('FU-NEG-AUTH');
      const res = await withRetry(
        () =>
          fileUploadsAPI.createFileUpload(
            { name: 'x.txt', content_type: 'text/plain', mode: 'single_part' },
            { token: 'ntn_invalid' }
          ),
        { fast: true }
      );
      check('401 unauthorized', () => assertNotionErrorFromSendResult(res, 401, 'unauthorized'));
      assertChecks();
    });

    it('rejects create without Notion-Version', { tags: ['p1'] }, async () => {
      startCase('FU-NEG-VERSION');
      const res = await withRetry(
        () =>
          fileUploadsAPI.createFileUpload(
            { name: 'x.txt', content_type: 'text/plain', mode: 'single_part' },
            { omitNotionVersion: true }
          ),
        { fast: true }
      );
      check('400 missing_version', () =>
        assertNotionErrorFromSendResult(res, 400, 'missing_version')
      );
      assertChecks();
    });

    it('rejects create with unsupported content_type', { tags: ['p2'] }, async () => {
      startCase('FU-NEG-BAD-CT');
      const res = await withRetry(() =>
        fileUploadsAPI.createFileUpload({
          name: 'x.exe',
          content_type: 'application/x-invalid',
          mode: 'single_part',
        })
      );
      check('400 validation_error', () =>
        assertNotionErrorFromSendResult(res, 400, 'validation_error')
      );
      assertChecks();
    });

    it('rejects create with invalid mode', { tags: ['p2'] }, async () => {
      startCase('FU-NEG-BAD-MODE');
      const res = await withRetry(() =>
        fileUploadsAPI.createFileUpload({
          name: 'x.txt',
          content_type: 'text/plain',
          mode: 'invalid_mode',
        })
      );
      check('400 validation_error', () =>
        assertNotionErrorFromSendResult(res, 400, 'validation_error')
      );
      assertChecks();
    });

    it('rejects retrieve with malformed id', { tags: ['p2'] }, async () => {
      startCase('FU-NEG-BAD-ID');
      const res = await withRetry(() => fileUploadsAPI.retrieveFileUpload('not-a-uuid'));
      check('400 validation_error', () =>
        assertNotionErrorFromSendResult(res, 400, 'validation_error')
      );
      assertChecks();
    });
  }
);
