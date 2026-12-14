import { describe, it, beforeAll, afterAll, expect } from 'vitest';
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

    it(
      'FU-E2E-001: runs create → send → attach to row → verify files',
      { tags: ['e2e'] },
      async () => {
        startCase('FU-E2E-001');
        const created = await createFileUpload('attach-me.txt', VALID_CONTENT_TYPES.txt);
        await sendSinglePart(created.id, Buffer.from('e2e payload'), 'attach-me.txt');

        const updateRes = await withRetry(() =>
          pagesAPI.updatePage(rowId, {
            properties: {
              Files: {
                files: [
                  { type: 'file_upload', file_upload: { id: created.id }, name: 'attach-me.txt' },
                ],
              },
            },
          })
        );
        check('row update returns 200', () => expect.soft(updateRes.code).toBe(200));
        assertChecks();
      }
    );

    it(
      'FU-E2E-002: supports multiple files attached to a single property',
      { tags: ['e2e'] },
      async () => {
        startCase('FU-E2E-002');

        // 1. Upload two files
        const file1 = await createFileUpload('file1.txt', VALID_CONTENT_TYPES.txt);
        await sendSinglePart(file1.id, Buffer.from('data1'), 'file1.txt');

        const file2 = await createFileUpload('file2.txt', VALID_CONTENT_TYPES.txt);
        await sendSinglePart(file2.id, Buffer.from('data2'), 'file2.txt');

        // 2. Attach both to the row
        const updateRes = await withRetry(() =>
          pagesAPI.updatePage(rowId, {
            properties: {
              Files: {
                files: [
                  { type: 'file_upload', file_upload: { id: file1.id }, name: 'file1.txt' },
                  { type: 'file_upload', file_upload: { id: file2.id }, name: 'file2.txt' },
                ],
              },
            },
          })
        );
        check('multiple files updated', () => expect.soft(updateRes.code).toBe(200));

        // 3. Verify both exist
        const readRes = await withRetry(() => pagesAPI.getPage(rowId));
        check('row has exactly 2 files', () => {
          const files = readRes.json?.properties?.Files?.files ?? [];
          if (files.length !== 2) throw new Error(`expected 2 files, got ${files.length}`);
        });

        // 4. Remove one file
        const removeRes = await withRetry(() =>
          pagesAPI.updatePage(rowId, {
            properties: {
              Files: {
                files: [{ type: 'file_upload', file_upload: { id: file1.id }, name: 'file1.txt' }],
              },
            },
          })
        );
        check('removed one file', () => expect.soft(removeRes.code).toBe(200));

        assertChecks();
      }
    );
  }
);
