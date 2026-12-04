import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, MAX_FILENAME_BYTES } from '../../hooks/fileUploads/fileUploadsConstants';
import {
  cleanupCase,
  createFileUpload,
  createParentPage,
  fileUploadsAPI,
  withRetry,
} from '../../hooks/fileUploads/fileUploadsHooks';
import { assertChecks, check, startCase } from '../../hooks/fileUploads/fileUploadsContext';

describe(
  'FileUploads · boundary',
  { tags: ['fileUploads', 'p3', 'boundary'], timeout: CASE_TIMEOUT_MS },
  () => {
    beforeAll(async () => {
      startCase('FU-BOUND-SETUP');
      await createParentPage('QA fileUploads boundary parent');
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('accepts a filename exactly at the 900-byte limit', { tags: ['boundary'] }, async () => {
      startCase('FU-BOUND-900');
      const filename = 'a'.repeat(MAX_FILENAME_BYTES - 4) + '.txt';
      const body = await createFileUpload(filename, 'text/plain');
      check('pending created', () => {
        if (body.status !== 'pending') throw new Error(`expected pending, got ${body.status}`);
      });
      assertChecks();
    });

    it(
      'rejects a filename above the 900-byte limit',
      { tags: ['boundary', 'negative'] },
      async () => {
        startCase('FU-BOUND-901');
        const filename = 'a'.repeat(MAX_FILENAME_BYTES) + '.txt';
        const res = await withRetry(() =>
          fileUploadsAPI.createFileUpload({
            filename,
            content_type: 'text/plain',
            mode: 'single_part',
          })
        );
        check('Notion rejects filenames above 900 bytes', () => {
          if (res.code !== 400) {
            throw new Error(`expected 400 (documented hard limit), got ${res.code}`);
          }
        });
        assertChecks();
      }
    );
  }
);
