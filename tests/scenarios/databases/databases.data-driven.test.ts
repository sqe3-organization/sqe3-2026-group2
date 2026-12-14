// tests/scenarios/databases/databases.data-driven.test.ts
import { beforeEach, describe, expect, it } from 'vitest';
import { isEdgeFirewallBlock } from '../../../core/utils/assertions';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  assertDatabaseErrorContract,
  loadInvalidDatabaseIdsDataset,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();
const invalidIdCases = loadInvalidDatabaseIdsDataset();

describe(
  'Databases API — Data-Driven Invalid & Boundary IDs (databases_invalid_ids.csv)',
  { tags: ['databases'] },
  () => {
    beforeEach(async () => {
      await throttleDatabasesRequest();
    });

    for (const testCase of invalidIdCases) {
      const isBoundary = testCase.category === 'boundary_value';
      const typeTag = isBoundary ? 'Boundary' : 'Negative';
      const vitestTypeTag = isBoundary ? 'boundary' : 'negative';
      const expectedCode =
        testCase.expected_status_code === 404 ? 'object_not_found' : 'validation_error';

      it(
        `${testCase.test_case_id} - [${typeTag}] [Regression] [P2] ${testCase.description} (${testCase.expected_status_code})`,
        { tags: [vitestTypeTag, 'p2'] },
        async () => {
          const response = await databasesAPI.getDatabase(testCase.input_value);
          // Injection and traversal payloads can be stopped by the edge firewall (403) before reaching Notion
          if (isEdgeFirewallBlock(response)) {
            expect(response.status).toBe(403);
            return;
          }
          assertDatabaseErrorContract(response, testCase.expected_status_code, expectedCode);
        }
      );
    }
  }
);
