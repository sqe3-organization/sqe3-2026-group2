// vitest.unit.config.ts — fast unit tests for core/ (no network, no Notion token needed).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    reporters: ['default', 'junit', 'json'],
    outputFile: {
      junit: 'reports/unit-junit.xml',
      json: 'reports/unit-results.json',
    },
    coverage: {
      provider: 'v8',
      include: ['core/**/*.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      // Quality gate applied per component as its unit tests are added.
      thresholds: {
        'core/utils/dataFactory.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
      },
    },
  },
});
