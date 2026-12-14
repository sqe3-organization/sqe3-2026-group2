import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, VALID_CONTENT_TYPES } from '../../hooks/fileUploads/fileUploadsConstants';
import {
  cleanupCase,
  createFileUpload,
  createParentPage,
  expectFileUploadSchema,
  fileUploadsAPI,
  withRetry,
} from '../../hooks/fileUploads/fileUploadsHooks';
import { assertChecks, check, startCase } from '../../hooks/fileUploads/fileUploadsContext';

describe('FileUploads · create', { tags: ['fileUploads', 'p1'], timeout: CASE_TIMEOUT_MS }, () => {
  beforeAll(async () => {
    startCase('FU-CREATE-SETUP');
    await createParentPage('QA fileUploads create parent');
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it(
    'creates a single_part upload with pending status',
    { tags: ['happy-path', 'contract', 'p1'] },
    async () => {
      startCase('FU-CREATE-001');
      const body = await createFileUpload('report.txt', VALID_CONTENT_TYPES.txt);
      check('response is a file_upload object', () => expectFileUploadSchema(body));
      check('status is pending', () => {
        if (body.status !== 'pending') throw new Error(`expected pending, got ${body.status}`);
      });
      check('id was recorded', () => {
        if (!body.id) throw new Error('id missing');
      });

      // NUEVO: Demostración de Soft Assertions
      check('soft assertions for multiple fields', () => {
        expect.soft(body.filename, 'Filename should match').toBe('report.txt');
        expect.soft(body.content_type, 'Content type should match').toBe(VALID_CONTENT_TYPES.txt);
        expect.soft(body.object, 'Object type should be file_upload').toBe('file_upload');
      });

      assertChecks();
    }
  );

  it('retrieves the created upload by id', { tags: ['happy-path', 'contract'] }, async () => {
    startCase('FU-CREATE-002');
    const created = await createFileUpload('retrieve-me.txt', VALID_CONTENT_TYPES.txt);
    const res = await withRetry(() => fileUploadsAPI.retrieveFileUpload(created.id));
    check('status is 200', () => {
      if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
    });
    check('body matches schema and id', () => {
      expectFileUploadSchema(res.json);
      if (res.json.id !== created.id) throw new Error('id mismatch');
    });
    assertChecks();
  });
});
