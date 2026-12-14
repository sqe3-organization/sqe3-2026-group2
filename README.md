# sqe3-2026-group2

API test automation framework for the [Notion REST API](https://developers.notion.com/reference/intro) (`Notion-Version: 2025-09-03`), built by Group 2 for Software Quality Engineering III.

The framework is written in TypeScript and runs on Vitest. Axios sends the requests, Ajv validates the response schemas and pino writes the logs.

## Table of contents

- [Requirements](#requirements)
- [Setup](#setup)
- [Project structure](#project-structure)
- [Running the tests](#running-the-tests)
- [Tags](#tags)
- [Reports and coverage](#reports-and-coverage)
- [Test data and datasets](#test-data-and-datasets)
- [Rate limit handling (429)](#rate-limit-handling-429)
- [CI pipeline](#ci-pipeline)
- [Code quality](#code-quality)

## Requirements

- Node.js 22 (the version used in CI)
- npm 10 or newer
- A Notion workspace with an internal integration, and a root page shared with that integration

## Setup

```bash
git clone https://github.com/sqe3-organization/sqe3-2026-group2.git
cd sqe3-2026-group2
npm ci
cp .env.example .env
```

Fill `.env` with the values of your workspace. `.env` is ignored by git and must never be committed.

| Variable                                                                 | Required           | Used by                                                    |
| ------------------------------------------------------------------------ | ------------------ | ---------------------------------------------------------- |
| `NOTION_BASE_URL`                                                        | Yes                | All suites (`https://api.notion.com/v1`)                   |
| `NOTION_VERSION`                                                         | Yes                | All suites (`2025-09-03`)                                  |
| `NOTION_TOKEN`                                                           | Yes                | Internal integration secret                                |
| `NOTION_ROOT_PAGE_ID` / `PARENT_PAGE_ID`                                 | Yes                | Root page shared with the integration, parent of test data |
| `NOTION_PAGE_ID`, `NOTION_DATABASE_ID`, `NOTION_USER_ID`                 | Module specific    | Fixed resources used by some suites                        |
| `RESTRICTED_TOKEN`                                                       | Optional           | 403 cases (integration without user capabilities)          |
| `NOTION_UNSHARED_PAGE_ID`, `NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_B`... | Optional           | Pages cases that are skipped when the value is missing     |
| `OAUTH_*`                                                                | OAuth suite only   | Public integration credentials                             |
| `PAGES_SLA_MS`                                                           | Optional (5000)    | Response time limit of the Pages module                    |
| `RETRY_ON_429`                                                           | Optional (`false`) | Enables the 429 retry in every client of `RequestManager`  |
| `PERF_METRICS_ENABLED`                                                   | Optional (`false`) | Adds `responseBytes` to the request logs                   |
| `LOG_LEVEL`                                                              | Optional (`info`)  | pino log level                                             |

Unit tests do not call Notion, so they only need `NOTION_TOKEN` set to any value.

## Project structure

The framework follows three layers. Each layer only depends on the one below it.

```text
core/                      Layer 1. Generic HTTP and utilities, no Notion business rules
  api/RequestManager.ts    Axios singleton, auth, headers, timing, 429 retry with Retry-After
  api/SchemaValidator.ts   Ajv validator for the JSON schemas
  utils/                   assertions, logger (pino), logReporter, envConfig, dataFactory
  **/__tests__/            Unit tests of the core (project "unit")

main/api/                  Layer 2. Notion business layer
  endpoints/*API.ts        One class per module (pagesAPI, blocksAPI, databasesAPI, ...)
  resources/schemas/       JSON schemas and TypeScript schemas per module
  resources/data/          Datasets for data-driven tests and their specifications

tests/                     Layer 3. Test cases
  hooks/<module>/          Preconditions, cleanup and helpers of each module
  scenarios/<module>/      Test suites (project "scenarios")

scripts/                   Coverage analyzers and result summaries
postman/                   Postman collections (manual and performance runs)
labs/                      Lab documents of the course
.github/workflows/ci.yml   CI pipeline
```

Modules under test are `pages`, `blocks`, `databases`, `search`, `dataSources`, `comments`, `fileUploads`, `users` and `oauth`.

## Running the tests

Scenario suites call the real Notion API, so they need a valid `.env`. Files run one after another because Notion allows about 3 requests per second per integration.

| Script                                         | What it runs                                         |
| ---------------------------------------------- | ---------------------------------------------------- |
| `npm test`                                     | Everything (unit and scenarios)                      |
| `npm run test:unit`                            | Unit tests of the core, no network                   |
| `npm run test:coverage`                        | Unit tests with code coverage and the quality gate   |
| `npm run test:smoke`                           | Smoke suite, every test tagged `p1`                  |
| `npm run test:regression`                      | All scenario suites                                  |
| `npm run test:regression:parallel`             | All scenario suites with 3 workers                   |
| `npm run test:e2e`                             | Chained E2E flows (tag `e2e`)                        |
| `npm run test:pages`                           | Pages module                                         |
| `npm run test:pages:smoke` / `test:pages:p1p2` | Pages smoke, or priorities 1 and 2                   |
| `npm run test:pages:stateless`                 | Pages cases without preconditions                    |
| `npm run test:pages:e2e`                       | Pages E2E flows                                      |
| `npm run test:perf:pages`                      | Pages performance checks (latency, size, rate limit) |
| `npm run test:blocks`                          | Blocks module                                        |
| `npm run test:databases` / `test:search`       | Databases and Search modules                         |
| `npm run test:ui`                              | Vitest UI                                            |

Any script accepts extra Vitest arguments after `--`, for example `npm run test:pages -- --bail=1` to stop at the first failure or `npm run test:pages -- -t "TC_PAGES_GET_012"` to run one case.

## Tags

Tags are declared once in `vitest.config.mts` (Vitest native tags). Run `npx vitest --list-tags` to print them.

| Kind     | Tags                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------- |
| Module   | `pages`, `blocks`, `databases`, `search`, `users`, `oauth`, `dataSources`, `comments`, `fileUploads` |
| Type     | `happy-path`, `negative`, `boundary`, `contract`, `e2e`, `unit`                                      |
| Priority | `p1` (smoke, every push), `p2` (regression), `p3` (full regression)                                  |
| Defects  | `product-bug`, `documentation-bug`, `flaky` (retried twice)                                          |

```bash
npx vitest run --tags-filter="pages && negative"
npx vitest run --tags-filter="p1 || p2"
```

## Reports and coverage

Every run writes its reports to `reports/` (ignored by git and published as CI artifacts).

| Output                                           | Produced by                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| `reports/html/index.html`                        | Vitest HTML reporter                                                  |
| `reports/junit.xml`, `reports/test-results.json` | JUnit and JSON reporters                                              |
| `reports/summary.md`                             | `npm run report:summary`, results by module and owner                 |
| `reports/log-report.html` / `.json`              | `npm run report:logs`, log report (errors, 429 count, response sizes) |
| `coverage/`                                      | `npm run test:coverage`, code coverage of `core/`                     |
| `reports/pages-coverage.md` / `.json`            | `npm run coverage:pages:report`, Pages endpoint x status matrix       |

There are two kinds of coverage.

- **Code coverage** of the framework core. `npm run test:coverage` fails when a component drops below its threshold in `vitest.config.mts`. `RequestManager`, `SchemaValidator` (both validators), `assertions`, `envConfig`, `logger` and `dataFactory` must stay at 100 %. `logReporter` must stay at 95 % because its CLI entry point only runs as a script.
- **API coverage** of the Notion endpoints. `npm run coverage:pages` reads the Pages test files and prints the endpoint x status code matrix (200, 400, 401, 403, 404, 409, 429). `npm run coverage:databases` does the same for Databases and Search. `--min=<pct>` turns the Pages report into a quality gate. The API coverage scripts are run locally and are not part of the CI pipeline.

## Test data and datasets

Data-driven values live in `main/api/resources/data/`, next to a specification that explains the categories, expected codes and how the data was generated.

| Dataset                      | Specification                   | Module            |
| ---------------------------- | ------------------------------- | ----------------- |
| `pages_dataset.json`         | `pages_dataset.spec.md`         | Pages             |
| `blocks_dataset.json`        | (metadata inside the file)      | Blocks            |
| `databases_invalid_ids.csv`  | `databases_invalid_ids.spec.md` | Databases         |
| `databases_api_catalog.json` | (used by `coverage:databases`)  | Databases, Search |

To add a value, add an entry to the dataset with its expected status and the IDs of the cases that use it. Parametrized cases (`it.each`) pick it up without code changes.

## Rate limit handling (429)

Notion returns `429 rate_limited` with a `Retry-After` header when an integration sends too many requests. `RequestManager` can retry these responses (options `retryOn429`, `maxRetries429`, `maxRetryWaitMs`, `baseBackoffMs`, or `RETRY_ON_429=true` for every client). It waits for `Retry-After` and falls back to exponential backoff.

The Pages business layer (`PagesAPI`) enables this retry by default for every request, including the request under test. A case that must see the raw 429, such as `TC_PAGES_PERF_007`, passes `{ retry429: false }`.

## CI pipeline

The pipeline is defined in `.github/workflows/ci.yml` and runs on GitHub Actions with Node.js 22.

| Trigger                                    | Jobs that run                                      |
| ------------------------------------------ | -------------------------------------------------- |
| Push or pull request to `main` or `week_*` | `quality` and `smoke`                              |
| Push to `main`                             | `quality`, `smoke` and `regression`                |
| Nightly schedule (06:00 UTC, 02:00 La Paz) | `quality`, `smoke`, `regression` and failure issue |
| Manual run (`workflow_dispatch`)           | `quality`, `smoke` and the selected suite          |

```text
quality ──► smoke ──► regression ──► notify-nightly-failure (only when the nightly run fails)
```

1. **quality** (no secrets). `npm ci`, ESLint, Prettier check, `tsc --noEmit` and unit tests with the coverage gate. Uploads `coverage/` and `reports/`.
2. **smoke** (live API). Runs `npm run test:smoke`. Pull requests use `--bail=1` to save time and API quota. Then it builds the summary by module and the log report, and uploads `reports/` and `logs/`.
3. **regression** (live API). Runs on `main`, nightly and on manual runs. A manual run can pick the suite (`smoke`, `regression`, `e2e`, `blocks`, `pages`, `databases`) and enable fail fast.
4. **notify-nightly-failure**. Opens a GitHub issue with the run link when the nightly run fails.

The workflow uses `concurrency: notion-api`, so two runs never call Notion at the same time. Secrets (`NOTION_TOKEN`, `RESTRICTED_TOKEN`, `OAUTH_*`) are stored as repository secrets, and resource IDs (`NOTION_ROOT_PAGE_ID`, `NOTION_PAGE_ID`, ...) as repository variables. Pull requests from forks do not get secrets, so their live jobs are skipped.

Artifacts are kept for 30 days. Download `smoke-reports-<run>` or `regression-reports-<run>` from the run page to open the HTML report, the JUnit file and the logs.

## Code quality

```bash
npm run lint          # ESLint
npm run lint:fix
npm run format        # Prettier
npm run format:check
npm run typecheck     # tsc --noEmit
```

Branches follow the flow `week_N` → `main` through pull requests. CI must be green before merging.
