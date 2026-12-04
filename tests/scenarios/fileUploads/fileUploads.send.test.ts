import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, VALID_CONTENT_TYPES } from '../../hooks/fileUploads/fileUploadsConstants';
import {
  cleanupCase,
  createFileUpload,
  createParentPage,
  expectFileUploadSchema,
  fileUploadsAPI,
  sendSinglePart,
  withRetry,
} from '../../hooks/fileUploads/fileUploadsHooks';
import { assertChecks, check, startCase } from '../../hooks/fileUploads/fileUploadsContext';

describe('FileUploads · send', { tags: ['fileUploads', 'p1'], timeout: CASE_TIMEOUT_MS }, () => {
  beforeAll(async () => {
    startCase('FU-SEND-SETUP');
    await createParentPage('QA fileUploads send parent');
  }, CASE_TIMEOUT_MS);

  afterAll(async () => {
    await cleanupCase();
  }, CASE_TIMEOUT_MS);

  it(
    'sends a single_part file and transitions to uploaded',
    { tags: ['happy-path', 'p1'] },
    async () => {
      startCase('FU-SEND-001');
      const created = await createFileUpload('hello.txt', VALID_CONTENT_TYPES.txt);
      const res = await sendSinglePart(created.id, Buffer.from('hello world'), 'hello.txt');
      check('send returns 200', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
      });
      check('response is a file_upload with uploaded status', () => {
        expectFileUploadSchema(res.json);
        if (res.json.status !== 'uploaded')
          throw new Error(`expected uploaded, got ${res.json.status}`);
      });
      assertChecks();
    }
  );

  it(
    'retrieves the upload after send and sees uploaded status',
    { tags: ['happy-path', 'contract'] },
    async () => {
      startCase('FU-SEND-002');
      const created = await createFileUpload('verify.txt', VALID_CONTENT_TYPES.txt);
      await sendSinglePart(created.id, Buffer.from('payload'), 'verify.txt');
      const res = await withRetry(() => fileUploadsAPI.retrieveFileUpload(created.id));
      check('retrieve sees uploaded status', () => {
        if (res.code !== 200) throw new Error(`expected 200, got ${res.code}`);
        if (res.json.status !== 'uploaded')
          throw new Error(`expected uploaded, got ${res.json.status}`);
      });
      assertChecks();
    }
  );
});
