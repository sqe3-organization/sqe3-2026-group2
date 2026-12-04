import { describe, it, beforeAll, afterAll } from 'vitest';
import { CASE_TIMEOUT_MS, VALID_CONTENT_TYPES } from '../../hooks/fileUploads/fileUploadsConstants';
import {
  cleanupCase,
  createFileUpload,
  createParentDatabaseWithFiles,
  createParentPage,
  pagesAPI,
  sendSinglePart,
  withRetry,
} from '../../hooks/fileUploads/fileUploadsHooks';
import { assertChecks, check, startCase } from '../../hooks/fileUploads/fileUploadsContext';

describe(
  'FileUploads · end-to-end',
  { tags: ['fileUploads', 'p2', 'e2e'], timeout: CASE_TIMEOUT_MS },
  () => {
    let rowId: string;

    beforeAll(async () => {
      startCase('FU-E2E-SETUP');
      const parentId = await createParentPage('QA fileUploads e2e parent');
      const { rowId: createdRowId } = await createParentDatabaseWithFiles(parentId);
      rowId = createdRowId;
    }, CASE_TIMEOUT_MS);

    afterAll(async () => {
      await cleanupCase();
    }, CASE_TIMEOUT_MS);

    it('runs create → send → attach to row → verify files', { tags: ['e2e'] }, async () => {
      startCase('FU-E2E-001');

      const created = await createFileUpload('attach-me.txt', VALID_CONTENT_TYPES.txt);
      const sent = await sendSinglePart(created.id, Buffer.from('e2e payload'), 'attach-me.txt');
      check('upload reached uploaded status', () => {
        if (sent.code !== 200 || sent.json.status !== 'uploaded') {
          throw new Error(`expected uploaded, got code=${sent.code} status=${sent.json?.status}`);
        }
      });

      const updateRes = await withRetry(() =>
        pagesAPI.updatePage(rowId, {
          properties: {
            Files: {
              files: [
                {
                  type: 'file_upload',
                  file_upload: { id: created.id },
                  name: 'attach-me.txt',
                },
              ],
            },
          },
        })
      );
      check('row update returns 200', () => {
        if (updateRes.code !== 200) throw new Error(`expected 200, got ${updateRes.code}`);
      });

      const readRes = await withRetry(() => pagesAPI.getPage(rowId));
      check('row properties contain the attached file', () => {
        const files = readRes.json?.properties?.Files?.files ?? [];
        if (!files.some((f: { name?: string }) => f.name === 'attach-me.txt')) {
          throw new Error('attached file not found in row properties');
        }
      });

      assertChecks();
    });
  }
);
