// vitest.config.ts — integration / E2E scenarios against the live Notion API.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/scenarios/**/*.test.ts'],
    environment: 'node',
    // Notion enforces ~3 req/s: files run one after another to avoid 429s.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    reporters: ['default', 'junit', 'json', 'html'],
    outputFile: {
      junit: 'reports/junit.xml',
      json: 'reports/test-results.json',
      html: 'reports/html/index.html',
    },
  },
});
