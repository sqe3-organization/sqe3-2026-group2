// tests/scenarios/databases/databases.data-driven.test.ts
import { beforeEach, describe, it } from 'vitest';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import {
  assertDatabaseErrorContract,
  loadInvalidDatabaseIdsDataset,
  throttleDatabasesRequest,
} from '../../hooks/databases/databasesHooks';

const databasesAPI = new DatabasesAPI();
const invalidIdCases = loadInvalidDatabaseIdsDataset();

describe('Databases API — Data-Driven Invalid & Boundary IDs (databases_invalid_ids.csv)', () => {
  beforeEach(async () => {
    await throttleDatabasesRequest();
  });

  for (const testCase of invalidIdCases) {
    const typeTag = testCase.category === 'boundary_value' ? 'Boundary' : 'Negative';
    const expectedCode =
      testCase.expected_status_code === 404 ? 'object_not_found' : 'validation_error';

    it(`${testCase.test_case_id} - [${typeTag}] [Regression] [P2] ${testCase.description} (${testCase.expected_status_code})`, async () => {
      const response = await databasesAPI.getDatabase(testCase.input_value);
      assertDatabaseErrorContract(response, testCase.expected_status_code, expectedCode);
    });
  }
});
