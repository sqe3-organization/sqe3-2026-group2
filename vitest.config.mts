import { defineConfig } from 'vitest/config';

/**
 * Test tags of the framework (Vitest 4.1+ native tags).
 *
 * Every test can carry three kinds of tags:
 *  - Area      -> the Notion module under test (usually set once on the root describe)
 *  - Type      -> happy-path, negative, boundary, contract, e2e
 *  - Priority  -> p1 (smoke), p2, p3
 *
 * Run a subset with --tags-filter, e.g.
 *   vitest run --tags-filter=p1                      (smoke)
 *   vitest run --tags-filter="p1 || p2"              (priority 1 and 2)
 *   vitest run --tags-filter="pages && negative"     (negative Pages tests)
 * `vitest --list-tags` prints this list.
 */
export default defineConfig({
  test: {
    // Two projects share one config, so there is a single source of truth for tags, reporters and coverage
    //  - unit      -> core/**/__tests__ (no network, no Notion token needed)
    //  - scenarios -> tests/scenarios (live Notion API, files run one after another, ~3 req/s limit)
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['core/**/__tests__/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        extends: true,
        test: {
          name: 'scenarios',
          include: ['tests/scenarios/**/*.test.ts'],
          environment: 'node',
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],

    // Reports are written to reports/ at the root of the repository (ignored by git, published as CI artifacts)
    //  - default -> console output
    //  - html    -> interactive report in one self-contained file, reports/html/index.html
    //               (Vitest 5 uses outputDir for this reporter, outputFile.html is ignored)
    //  - junit   -> XML consumed by CI platforms
    //  - json    -> input of scripts/summarizeResults.ts (status by module and owner)
    reporters: [
      'default',
      ['html', { outputDir: './reports/html', singleFile: true }],
      ['junit', { outputFile: './reports/junit.xml' }],
      ['json', { outputFile: './reports/test-results.json' }],
    ],

    // Code coverage of the framework core. Only meaningful for the unit project (npm run test:unit:coverage),
    // it does not measure how much of the Notion API is tested (see Lab 05, section 3.3)
    coverage: {
      provider: 'v8',
      include: ['core/**/*.ts'],
      exclude: ['core/**/__tests__/**'],
      reportsDirectory: './coverage',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      // Quality gate per component, added as each one gets its unit tests
      thresholds: {
        'core/api/RequestManager.ts': {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
        'core/utils/envConfig.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'core/utils/logger.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'core/utils/dataFactory.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
        'core/utils/schemaValidator.ts': {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
        // Lab 07 (Activity 4). Gate for the components that got unit tests after the Lab 05 feedback
        'core/api/SchemaValidator.ts': {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
        'core/utils/assertions.ts': { lines: 100, functions: 100, branches: 100, statements: 100 },
        // The CLI entry point (`npm run report:logs`) only runs as a script, so it stays out of the unit gate
        'core/utils/logReporter.ts': { lines: 95, functions: 90, branches: 95, statements: 95 },
      },
    },

    tags: [
      // Area (Notion module)
      {
        name: 'pages',
        description: 'Pages module: POST/GET/PATCH /v1/pages, property items and move',
      },
      { name: 'blocks', description: 'Blocks module' },
      { name: 'databases', description: 'Databases module' },
      { name: 'search', description: 'Search module' },
      { name: 'users', description: 'Users module' },
      { name: 'oauth', description: 'OAuth module' },
      { name: 'dataSources', description: 'Data Sources module' },
      { name: 'comments', description: 'Comments module' },
      { name: 'fileUploads', description: 'File Uploads module' },

      // Test type
      { name: 'happy-path', description: 'Valid request and expected successful behavior' },
      { name: 'negative', description: 'Invalid input, auth or state that the API must reject' },
      { name: 'boundary', description: 'Limits and edge values (min, max, max + 1)' },
      { name: 'contract', description: 'Response schema and headers contract' },
      { name: 'e2e', description: 'Chained flows across several endpoints' },

      { name: 'unit', description: 'Unit tests of the framework core (no calls to Notion)' },

      // Priority / execution moment
      { name: 'p1', description: 'Critical. Smoke suite, runs on every push and PR' },
      { name: 'p2', description: 'High. Regression suite' },
      { name: 'p3', description: 'Medium-Low. Full regression only' },

      // Known defects. A failing test linked to an open bug report keeps one of these tags
      // and the bug ID in its title (e.g. "[BUG-PAGES-001]"), so expected failures can be tracked
      {
        name: 'product-bug',
        description: 'Fails because of an open defect in the Notion API behavior',
      },
      {
        name: 'documentation-bug',
        description: 'Fails because the Notion API documentation differs from the real behavior',
      },
      {
        name: 'flaky',
        description: 'Unstable result under investigation. Retried twice',
        retry: 2,
      },
    ],
  },
});
