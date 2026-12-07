<div align="center">

# SQE III Group Laboratory — Week 6 (Lab 06)

<br><br>

![Jala University](https://cdn.prod.website-files.com/6399339694e376ce4ffcc44d/69bb424dd5c0cc3a928d3032_69b2d910d8dd2d14e27711e9_jala%20university%20logo.webp)

<br><br>

Valentina Molina Bustillos  
Gabriel Marcos Guaman Ortuño  
Karen Ivonne Cruz Alvarez  
Sebastián Pereyra  
Kevin Uruchi

<br><br>

Jala University  
Commercial Software Engineering  
Eng. Edson Guerra

<br><br>

Bolivia  
December 6, 2026

<br>

</div>

<div style="page-break-after: always;"></div>

## Table of Contents

1. [Activity #1](#activity-1)
   - [1.1 Proposed Approach to Measure Test Coverage](#11-proposed-approach-to-measure-test-coverage)
   - [1.2 Coverage Calculation of the Automated Tests](#12-coverage-calculation-of-the-automated-tests)
   - [1.3 Coverage Improvement with End-to-End API Tests](#13-coverage-improvement-with-end-to-end-api-tests)
2. [Activity #2](#activity-2)
   - [2.1 Tools to Verify the API Response Schema](#21-tools-to-verify-the-api-response-schema)
   - [2.2 Automating the Retrieval of the Schema from the Application](#22-automating-the-retrieval-of-the-schema-from-the-application)
   - [2.3 Schema Validation Implemented in the Framework](#23-schema-validation-implemented-in-the-framework)
3. [Activity #3](#activity-3)
   - [3.1 Fail Fast (Stop at the First Failed Test)](#31-fail-fast-stop-at-the-first-failed-test)
   - [3.2 Soft Assertions](#32-soft-assertions)
4. [Activity #4](#activity-4)
   - [4.1 Feasibility of Parallel Execution](#41-feasibility-of-parallel-execution)
   - [4.2 Parallel Execution of the Automated Tests](#42-parallel-execution-of-the-automated-tests)
   - [4.3 Results Analysis After the Parallel Execution](#43-results-analysis-after-the-parallel-execution)
5. [Activity #5](#activity-5)
   - [5.1 Full Review of the Automation Framework](#51-full-review-of-the-automation-framework)
6. [Team Participation](#team-participation)

<div style="page-break-after: always;"></div>

## Activity #1

1. Propose a way to measure the coverage of the automated tests over the application.
2. Calculate the coverage of the automated tests over the application.
3. Improve the coverage metric by implementing end-to-end tests of API requests.

---

### 1.1 Proposed Approach to Measure Test Coverage

Notion is a third-party SaaS: its source code is not available, so line/branch coverage of the *application* cannot be measured (the tests are black-box). Coverage is therefore measured against the **documented API contract**: which endpoints, status codes and parameters of the Notion API reference are exercised by at least one automated test. The three first levels reuse the standard of Lab 05 section 3.3. Level 5 measures something different and complementary: how much of **our own framework** (`core/`) is covered by unit tests.

#### 1.1.1 Coverage Criteria

| Level | Criterion | What Is Measured | Source of Truth |
|---|---|---|---|
| 1 | Endpoint coverage | Endpoints with at least one automated test / documented endpoints | Notion API reference (`Notion-Version 2025-09-03`) |
| 2 | Status code coverage | Documented response codes exercised / documented response codes per endpoint | Notion API reference (errors section) |
| 3 | Parameter coverage | Path, query and body parameters exercised / documented parameters | Notion API reference |
| 4 | Test type coverage | Happy Path, Negative, Boundary, Contract and E2E present per endpoint | Framework tags (`vitest.config.mts`) |
| 5 | Framework code coverage | Lines, branches and functions of `core/` covered by unit tests | `@vitest/coverage-v8` (`coverage/coverage-summary.json`) |

#### 1.1.2 Metric Definition

<!-- TODO: Formulas and weights. Example -->

```text
Endpoint coverage (%)    = covered endpoints / total endpoints × 100
Status code coverage (%) = exercised codes / testable codes × 100
Parameter coverage (%)   = exercised parameters / documented parameters × 100
Total API coverage (%)   = 0.40 × Endpoint + 0.35 × Status code + 0.25 × Parameter   (proposed, to be agreed by the team)
```

Two decisions make the metric reliable instead of inflated:

1. **Status codes are split into *testable* and *not reproducible on demand*.** The reference documents 12 codes for the Blocks endpoints (`200, 400, 401, 403, 404, 406, 409, 429, 500, 503, 504, 529`). The *testable* set is `200, 400, 401, 403, 404`. The rest cannot be triggered deterministically: `406` is database-only, `5xx/529` are server faults, and `409/429` only appear under concurrent load (they are observed opportunistically by `TC_BLK_APP_018`, and a deliberate rate-limit test would hurt the nightly run). The percentage over *all documented* codes is reported next to it, so nothing is hidden.
2. **Deprecated parameters stay in the denominator** while the API still accepts them (`after`, `archived`), and the replacement (`position`) is added, so the metric shows the migration gap.

#### 1.1.3 Tooling and Automation of the Metric

<!-- TODO: How the metric is obtained (manual matrix, script in scripts/, tags + JSON report, coverage-v8 for core/). Commands used. -->

| Level | How it is obtained | Command |
|---|---|---|
| 1, 2, 3 (per module) | `scripts/blocksCoverage.ts` parses every `it(...)` of the module, links each `BlocksAPI` call to the variable holding its response and reads the assertions on it (`expect(x.status).toBe(n)`, `assertNotionErrorContract(x, n, ...)`). Data-driven suites are expanded with `blocks_dataset.json`. The catalog of documented endpoints/codes/parameters is `main/api/resources/data/blocks_api_catalog.json`.<br><br>`scripts/databasesCoverage.ts` parses every `it(...)` AST in `tests/scenarios/databases/` and `tests/scenarios/search/` against `main/api/resources/data/databases_api_catalog.json` (expanding the 15 rows of `databases_invalid_ids.csv`), computing both the 5-level contract metrics (`--baseline` / live / `--include-conditional`) and the class status × test-type matrix (`20·Smoke + 30·Functional + 10·Boundary + 40·E2E`). | `npx tsx scripts/blocksCoverage.ts` (`--json` for machine output)<br>`npm run coverage:databases` (`--baseline`, `--include-conditional`, `--json`) |
| 4 | Test title tags (`[Happy Path]`, `[Negative]`, `[Boundary]`, `[Contract]`, `[E2E]`) | `vitest run -t "\[E2E\]"` |
| 5 | `@vitest/coverage-v8` over `core/**/*.ts` | `npm run test:coverage` |

```bash
# Framework code coverage (unit project)
npm run test:coverage

# API coverage of the Blocks module (static analysis of the scenarios, no network needed)
npx tsx scripts/blocksCoverage.ts

# API coverage of Databases & Search (AST + CSV dataset analysis, baseline vs live vs conditional)
npx tsx scripts/databasesCoverage.ts --baseline
npm run coverage:databases
npx tsx scripts/databasesCoverage.ts --include-conditional
```

**Limitation (stated on purpose):** levels 1-3 are computed statically, i.e. a status code counts as "exercised" when a test *asserts* it, not when a run actually received it. The live run (`npm run test:blocks`) confirms that those tests pass; a failing or skipped test (for example one guarded by `it.skipIf` when a token is missing) lowers the *real* coverage even if the static figure does not.

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks (and DataFactory)

No Blocks-specific criterion is needed: Blocks follows the team standard above. The only module-specific input is the catalog `blocks_api_catalog.json`, which lists the five Blocks endpoints with their documented parameters:

| Endpoint | Documented parameters |
|---|---|
| `PATCH /v1/blocks/{block_id}/children` | `block_id`, `Notion-Version`, `children` (max 100), `position`, `after` *(deprecated)*, `notifications` |
| `GET /v1/blocks/{block_id}` | `block_id`, `Notion-Version` |
| `GET /v1/blocks/{block_id}/children` | `block_id`, `Notion-Version`, `start_cursor`, `page_size` |
| `PATCH /v1/blocks/{block_id}` | `block_id`, `Notion-Version`, type content, `in_trash`, `archived` *(legacy)* |
| `DELETE /v1/blocks/{block_id}` | `block_id`, `Notion-Version` |

The parameters and status codes of the append and retrieve-children endpoints were read from the OpenAPI fragment that Notion publishes in its API reference; the other three endpoints are marked in the catalog (`specVerifiedFor`) as pending confirmation by the sync script proposed in 2.2.

#### Sebastián Pereyra - Databases & Search

Databases & Search evaluates **both** the team's 5-level contract catalog (`scripts/databasesCoverage.ts` + `main/api/resources/data/databases_api_catalog.json`) and the status × test-type matrix (`Row = 20·Smoke + 30·Functional + 10·Boundary + 40·E2E`) across the 5 module operations (`Notion-Version: 2025-09-03`):

| Endpoint | Wrapper Method | Testable Status Codes | Documented Parameters (33 total) |
|---|---|---|---|
| `POST /v1/databases` | `DatabasesAPI.createDatabase` | `200, 400, 401, 403, 404` | `Notion-Version`, `parent`, `title`, `description`, `is_inline`, `icon`, `cover`, `initial_data_source` |
| `GET /v1/databases/{database_id}` | `DatabasesAPI.getDatabase` | `200, 400, 401, 403, 404` | `database_id`, `Notion-Version` |
| `PATCH /v1/databases/{database_id}` | `DatabasesAPI.updateDatabase` | `200, 400, 401, 403, 404` | `database_id`, `Notion-Version`, `parent`, `title`, `description`, `is_inline`, `icon`, `cover`, `in_trash`, `archived` *(legacy)* |
| `POST /v1/data_sources/{data_source_id}/query` | `DatabasesAPI.queryDatabase` | `200, 400, 401, 403, 404` | `database_id`, `Notion-Version`, `filter`, `sorts`, `start_cursor`, `page_size`, `filter_properties` |
| `POST /v1/search` | `SearchAPI.search` | `200, 400, 401, 403` *(no path ID for `404`)* | `Notion-Version`, `query`, `sort`, `filter`, `start_cursor`, `page_size` |

Two honesty guards are built into `scripts/databasesCoverage.ts`: (1) `POST /v1/search` has 4 testable codes (`404` is not applicable without a path ID, giving 24 testable pairs instead of 25, while keeping the 60-code denominator visible), and (2) tests guarded by `it.skipIf(...)` (such as `TC_DB_E2E_003` when `NOTION_TOKEN_READ_ONLY` is unset) are excluded from the **executed-live** metric and only counted under `--include-conditional`.

---

### 1.2 Coverage Calculation of the Automated Tests

#### 1.2.1 Endpoint Coverage by Module

| Module | Documented Endpoints | Covered Endpoints | Coverage (%) |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | 5 | 5 | **100.0** |
| Databases & Search | 5 | 5 | **100.0** |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

<!-- PENDING owners: fill your module row with the same method (see 1.1.3). Blocks row: Karen. -->

#### 1.2.2 Status Code and Parameter Coverage by Module

| Module | Status Codes (exercised / documented) | Status Code Coverage (%) | Parameters (exercised / documented) | Parameter Coverage (%) |
|---|---|---:|---|---:|
| Pages | | | | |
| Blocks | 20 / 25 (testable) · 22 / 60 (all documented) | **80.0** (testable) · 36.7 (all) | 16 / 19 | **84.2** |
| Databases & Search | 18 / 24 (testable) · 18 / 60 (all documented) | **75.0** (testable) · 30.0 (all) | 25 / 33 | **75.8** |
| Users & OAuth | | | | |
| Data Sources, Comments & File Uploads | | | | |
| **Total** | | | | |

#### 1.2.3 Framework Code Coverage (Unit Tests)

| File | Lines (%) | Branches (%) | Functions (%) | Statements (%) |
|---|---:|---:|---:|---:|
| `core/api/RequestManager.ts` | 100 | 100 | 100 | 100 |
| `core/utils/assertions.ts` | 0 | 0 | 0 | 0 |
| `core/utils/dataFactory.ts` | 100 | 100 | 100 | 100 |
| `core/utils/envConfig.ts` | 100 | 100 | 100 | 100 |
| `core/utils/logger.ts` | 100 | 100 | 100 | 100 |
| `core/utils/logReporter.ts` | 0 | 0 | 0 | 0 |
| `core/utils/schemaValidator.ts` | 0 → **100** | 0 → **100** | 0 → **100** | 0 → **100** |
| **All files** | 39.46 → **45.05** | 36.94 → **40.95** | 57.44 → **64.00** | 39.69 → **45.45** |

Measured with `npm run test:coverage` on the ZIP snapshot of the repo: **70 → 144 unit tests, all passing** (the new ones: 9 for `SchemaValidator`, 65 for the strict Blocks schemas and the soft-assertion helper). Arrows show *before → after* this laboratory. `assertions.ts` (53 lines) and `logReporter.ts` (97 lines) are still at 0 % and are the next unit-test targets; together they are 150 of the 273 measured lines. Numbers must be re-run on the full repository (other members may have added unit tests under `tests/unit/core/`).

*Verified live run on `week_6_sebastianpereyra` (`npm run test:coverage`):* **70 → 76 unit tests passing (`5/5` files)** after adding `core/utils/__tests__/schemaValidator.soft.test.ts` (6 tests covering `validate`, `assertValid`, `issues`, and `assertValidSoft`), bringing `core/utils/schemaValidator.ts` to **100 %** across Lines / Branches / Functions / Statements and total `core/` line coverage from **39.46 % → 45.05 %** (`45.25 %` statements, `41.50 %` branches, `64.00 %` functions). Threshold enforced in `vitest.config.mts`.

<!-- ![Coverage Report](./caps/<member>/act1_coverage.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks (and DataFactory)

**Blocks module (static analysis of the 68 test declarations of the module plus the 23 rows of `blocks_dataset.json`, with `scripts/blocksCoverage.ts`):**

| Endpoint | Tests | Status codes exercised (testable) | Missing | Parameters exercised | Missing |
|---|---:|---|---|---|---|
| `PATCH /blocks/{id}/children` | 34 | 200, 400, 401, 403, 404 | – | 5 / 6 | `notifications` |
| `GET /blocks/{id}` | 22 | 200, 400, 401, 403, 404 | – | 2 / 2 | – |
| `GET /blocks/{id}/children` | 26 | 200, 400, 401, 403, 404 | – | 4 / 4 | – |
| `PATCH /blocks/{id}` | 20 | 200, 400, 401, 403, 404 | – | 4 / 5 | `archived` |
| `DELETE /blocks/{id}` | 16 | 200, 400, 401, 403, 404 | – | 2 / 2 | – |

*(The table shows the state **after** section 1.3; the baseline before it is in 1.3.2.)* Before this laboratory the suite exercised 20 of the 25 testable endpoint/status pairs: **`403 restricted_resource` was not tested on any endpoint**.

**DataFactory (framework utility owned by Karen):** `core/utils/dataFactory.ts` has 26 unit tests (`title`, `uuid`, `text`, `url`, `integer`, `pick`; boundaries, `Math.random` stubbing, empty-array error) and **100 % lines / branches / functions / statements** (12/12 lines). Evidence: `unit-results.json` of the run on `tests/unit/core/dataFactory.test.ts`: 26 passed, 0 failed. `DataFactory.title` and `DataFactory.text` generate the names and contents of the isolated containers and seed blocks of the Blocks suites, and its quality gate is 100 % in `vitest.config.mts`.

<!-- ![Coverage Report](./caps/karen/act1_coverage.png) -->

#### Sebastián Pereyra - Databases & Search

**Baseline before Lab 06 E2E (`npx tsx scripts/databasesCoverage.ts --baseline`, 54 existing executions including 15 CSV rows):**

| Endpoint | Tests | Status Codes Exercised (Testable) | Missing Codes | Parameters Exercised | Missing Parameters | Matrix Score (%) |
|---|---:|---|---|---|---|---:|
| `POST /v1/databases` | 10 | 200, 400, 401, 404 | `403` | 7 / 8 | `description` | 30.0 |
| `GET /v1/databases/{database_id}` | 28 | 200, 400, 401, 404 | `403` | 2 / 2 | – | 42.0 |
| `PATCH /v1/databases/{database_id}` | 11 | 200, 400, 401, 404 | `403` | 7 / 10 | `parent`, `is_inline`, `archived` | 46.0 |
| `POST /v1/data_sources/{id}/query` | 4 | 200, 400, 404 | `401`, `403` | 3 / 7 | `filter`, `sorts`, `start_cursor`, `filter_properties` | 24.0 |
| `POST /v1/search` | 9 | 200, 400, 401 *(+422)* | `403` | 6 / 6 | – | 32.0 |
| **Total / Average** | **54** | **18 / 24 (75.0 %)** | `401` (query), `403` (×5) | **25 / 33 (75.8 %)** | **8 params** | **34.8 %** |

*(Note: during the baseline live run, `TC_DB_POST_002` failed with `400 validation_error` because Notion now rejects `cover` on `is_inline: true` databases; fixed in `databases.create.test.ts` by validating `is_inline: true` with `icon` and full-page `is_inline: false` with `icon` and `cover`.)*

---

### 1.3 Coverage Improvement with End-to-End API Tests

The Blocks module already had three E2E flows (`TC_BLK_DEL_012` lifecycle, `TC_BLK_DEL_013` ordered insert + restore, `TC_BLK_CHL_015` paginated traversal). Running the coverage script with and without them showed that **they add 0 endpoints, 0 status codes and 0 parameters**: they validate state transitions, but everything they touch is already covered by the single-request tests. To improve the *metric* with E2E, the new flows target the gaps found in 1.2: `403` on every endpoint and the `position` parameter.

#### 1.3.1 New End-to-End Flows

| ID | Module | Flow (Chained Requests) | Endpoints Involved | File |
|---|---|---|---|---|
| `TC_BLK_DEL_012` *(existing)* | Blocks | Append → List → Retrieve → Update → Delete → Verify `in_trash` | append, children, get, update, delete | `blocks.delete.test.ts` |
| `TC_BLK_DEL_013` *(existing)* | Blocks | Insert B after A → delete B → restore B → list | append, children, delete, update | `blocks.delete.test.ts` |
| `TC_BLK_CHL_015` *(existing)* | Blocks | Paginated traversal with cursors, zero duplicates | append, children | `blocks.children.test.ts` |
| `TC_BLK_E2E_003` **new** | Blocks | Full token creates block → read-only token: GET block 200, GET children 200, append/update/delete **403** → full token verifies block untouched | all 5 | `blocks.e2e.test.ts` |
| `TC_BLK_E2E_004` **new** | Blocks | Insert-only token appends 200 → same token GET block/children **403** → full token reads the block 200 | append, get, children | `blocks.e2e.test.ts` |
| `TC_BLK_E2E_005` **new** | Blocks | Append A,B → insert C `position: start` → D `after_block: A.id` → E `position: end` → GET children = `C,A,D,B,E` | append, children | `blocks.e2e.test.ts` |
| `TC_DB_PATCH_010` *(existing)* | Databases | Seed DB title → send rejected `PATCH` (`missing_version`) → `GET` confirms state unaltered | `POST`, `PATCH`, `GET` | `databases.update.test.ts` |
| `TC_SEARCH_009` *(existing)* | Databases & Search | Create DB → poll `POST /search` until discovered → `PATCH in_trash: true` | `POST /databases`, `POST /search`, `PATCH` | `search.test.ts` |
| `TC_DB_E2E_001` **new** | Databases & Search | `POST /databases` (`description`, `is_inline: false`, `icon`) → `GET` → `PATCH` (`is_inline: true`, `description`) → `PagesAPI.createPage` ×2 rows → `queryDatabase` (`sorts`, `page_size=1`, `start_cursor`, `filter`) → trash & restore | `POST /databases`, `GET`, `PATCH`, `Pages`, `data_sources/query` | `databases.e2e.test.ts` |
| `TC_DB_E2E_002` **new** | Databases & Search | Seed DB → `401 unauthorized`, `400`, `404` error-contract flows across all 5 endpoints → `GET` confirms DB state untouched | all 5 Databases & Search endpoints | `databases.e2e.test.ts` |
| `TC_DB_E2E_003` **new** *(skipIf no `NOTION_TOKEN_READ_ONLY`)* | Databases & Search | Read-only token gets `403 restricted_resource` on `POST`/`PATCH` → full token `GET` confirms DB untouched | `POST`, `PATCH`, `GET` | `databases.e2e.test.ts` |

`E2E_003` and `E2E_004` use the capability-restricted tokens already defined for the Pages module (`NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`) and are guarded with `it.skipIf(...)`, so they skip instead of failing when the token is not configured. **They are not yet executed against Notion** (the author has no access to the workspace from the analysis environment); expected behavior follows the capabilities guide (read content / insert content / update content) and must be confirmed in the first live run.

#### 1.3.2 Coverage Before and After the E2E Tests

| Module | Coverage Before (%) | Coverage After (%) | Difference |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | 84.2 (parameters) · 80.0 (status codes, testable) · 100.0 (endpoints) | 89.5 (parameters) · **100.0** (status codes, testable) · 100.0 (endpoints) | +5.3 pp parameters · **+20.0 pp** status codes · 0 endpoints |
| Databases & Search | 75.8 (parameters) · 75.0 (status codes, testable) · 100.0 (endpoints) · 34.8 (class matrix) | **90.9** (parameters) · **79.2** (testable live; 87.5 w/ `403`) · 100.0 (endpoints) · **58.8** (class matrix) | **+15.1 pp** parameters · **+4.2 pp** status codes (+12.5 pp w/ `403`) · **+24.0 pp** class matrix |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

<!-- ![E2E Execution](./caps/<member>/act1_e2e.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks

| Metric (Blocks) | Before | After | Difference |
|---|---:|---:|---:|
| Endpoints | 5 / 5 (100 %) | 5 / 5 (100 %) | 0 |
| Status codes, testable (200/400/401/403/404) | 20 / 25 (80.0 %) | **25 / 25 (100 %)** | **+5 pairs** (`403` ×5) |
| Status codes, all documented (12 per endpoint) | 22 / 60 (36.7 %) | 27 / 60 (45.0 %) | +5 |
| Parameters | 16 / 19 (84.2 %) | 17 / 19 (89.5 %) | +1 (`position`) |
| Weighted total (0.40 / 0.35 / 0.25) | 89.1 % | **97.4 %** | +8.3 pp |

Remaining gaps, with justification: `notifications` (silent-mode flag, needs a user receiving notifications to verify its effect) and `archived` (legacy alias of `in_trash`, already exercised through `in_trash`). The 60-code denominator keeps `406/409/429/5xx/529` visible; they are not reproducible on demand (see 1.1.2).

**Caveat:** "after" is the *projected* figure from static analysis of the new tests; it becomes real only when `TC_BLK_E2E_003/004/005` pass in a live run with the two restricted tokens available (see the CI finding in 5.1.5: they are not exported to the workflow yet).

<!-- ![E2E Execution](./caps/karen/act1_e2e.png) -->

#### Sebastián Pereyra - Databases & Search

Measured with `npm run coverage:databases` and verified live via `npm run test:databases:e2e` (**58/58 active tests passed**, 1 skipped `TC_DB_E2E_003` because `NOTION_TOKEN_READ_ONLY` is unset in `.env`):

| Metric (Databases & Search) | Baseline | After (Executed Live) | After (w/ `NOTION_TOKEN_READ_ONLY`) | Difference (Live) |
|---|---:|---:|---:|---|
| Endpoints | 5 / 5 (100.0 %) | 5 / 5 (100.0 %) | 5 / 5 (100.0 %) | 0 |
| Status codes, testable (24 pairs) | 18 / 24 (75.0 %) | **19 / 24 (79.2 %)** | 21 / 24 (87.5 %) | **+1 pair** (`401` on `queryDatabase`) |
| Status codes, all documented (60 pairs) | 18 / 60 (30.0 %) | 19 / 60 (31.7 %) | 21 / 60 (35.0 %) | +1 pair |
| Parameters | 25 / 33 (75.8 %) | **30 / 33 (90.9 %)** | 30 / 33 (90.9 %) | **+5 params** (`description`, `is_inline`, `filter`, `sorts`, `start_cursor`) |
| Weighted total (0.40 / 0.35 / 0.25) | 85.2 % | **90.4 %** | 93.3 % | **+5.2 pp** |
| Class matrix average (`20·S + 30·F + 10·B + 40·E2E`) | 34.8 % | **58.8 %** | 62.0 % | **+24.0 pp** |

Remaining parameter gaps (`3 / 33`): `PATCH.parent` (moving database parents), `PATCH.archived` (legacy alias of `in_trash`, already verified via `in_trash`), and `queryDatabase.filter_properties` (query-string property projection). Remaining status gap: `403 restricted_resource` (implemented in `TC_DB_E2E_003`, pending `NOTION_TOKEN_READ_ONLY` secret).

---

<div style="page-break-after: always;"></div>

## Activity #2

1. Review tools to verify the API response schema.
2. Review the possibility of automating the process of obtaining the schema from the application and verifying it with the automation framework.
3. Implement schema verification in the test automation framework.

---

### 2.1 Tools to Verify the API Response Schema

The framework validates API *responses* in TypeScript with Vitest, so the evaluation criteria are: static typing of the validated data, readable error paths, fit with the existing code, and the ability to be generated or updated from the Notion contract.

| Tool | Schema Format | TypeScript Support | Advantages | Disadvantages | Fits the Framework? |
|---|---|---|---|---|---|
| Zod | TypeScript-first schemas (code) | Native: `z.infer` gives the type of the parsed data | Already a dependency (`zod ^4`); readable issue paths; `superRefine` for conditional rules (payload must match `type`); `z.fromJSONSchema` can build schemas from JSON Schema | Schemas are code, so they are not a language-neutral artifact; Notion's OpenAPI is not consumed directly | **Yes (selected)** |
| Ajv | JSON Schema | Types need a generator (`json-schema-to-ts`) | Fastest validator; consumes JSON Schema / OpenAPI 3.1 schemas directly | New dependency; error messages are harder to read; no inferred types without extra tooling | Yes, as the engine for a spec-driven approach |
| Joi | Joi schemas | Weak (types are not inferred) | Mature, expressive | Designed for server-side input validation, not for TypeScript test code; another schema language to maintain | No |
| OpenAPI validators (e.g. `openapi-response-validator`) | OpenAPI 3 | None | Validates against the contract itself | Needs one merged OpenAPI document; Notion publishes it as a fragment per endpoint page, and the validators lag behind OpenAPI 3.1 | Not now |
| TypeScript SDK types (`@notionhq/client`) | TS declarations | Compile-time only | Official, always in step with the API | Types disappear at runtime: cannot validate a real response | Complementary only |

**Selected tool: Zod.** It is already in the project and used by all modules, it produces precise issue paths (`results.0.in_trash`), it infers the TypeScript type of each validated response, and its `superRefine` expresses the rule that matters most for Notion blocks (the payload key must match the block `type`). Ajv remains the natural engine if the team later decides to validate straight from the published OpenAPI schemas (see 2.2.3).

---

### 2.2 Automating the Retrieval of the Schema from the Application

**Finding (checked on the official reference, December 2026):** every endpoint page of `developers.notion.com/reference/<endpoint>.md` ends with an **`## OpenAPI` section containing a complete OpenAPI 3.1 document** for that endpoint (parameters, request body, response schemas per status code, shared `components`). The plain-markdown form of the page is served by the same URL with the `.md` extension, and `llms.txt` at the root of the docs lists all the pages. So the schema **can** be retrieved automatically, even though Notion does not ship one single downloadable `openapi.json`.

#### 2.2.1 Available Sources for the Schema

| Source | Machine-Readable? | Official? | Notes |
|---|---|---|---|
| Notion API reference, HTML pages | No (human readable) | Yes | What the team used in Labs 02-05 |
| Notion API reference, `<endpoint>.md` pages with embedded **OpenAPI 3.1 YAML** | **Yes** | **Yes** | One document per endpoint; error schemas enumerate the valid `code` values per status. Documents **only the newest versions** (`Notion-Version` enum `2026-03-11`, `2026-12-01`) |
| `developers.notion.com/llms.txt` | Yes (index of pages) | Yes | Lets a script discover every endpoint page |
| `@notionhq/client` TypeScript types | Partly (types, no runtime) | Yes | Useful as a cross-check, not for runtime validation |
| Recorded real responses | Yes (generated) | No | Fallback to detect drift in the pinned version `2025-09-03`, which the spec no longer lists |

#### 2.2.2 Proposed Automation Flow

```mermaid
flowchart LR
    A[Schema source] --> B[Schema retrieval / generation]
    B --> C[Schema files in the repo]
    C --> D[schemaValidator.ts]
    D --> E[Assertions in the test scenarios]
```

#### 2.2.3 Conclusion on Feasibility

**Possible, with one important limitation.**

*How it would work:* a script `scripts/syncNotionSchemas.ts` (proposed; **not implemented in this laboratory**) reads the endpoint list from `llms.txt`, downloads each `<endpoint>.md`, extracts the YAML block that follows `## OpenAPI`, resolves the `$ref`s against `components`, and writes either (a) JSON Schema files under `main/api/resources/schemas/generated/` consumed through Ajv or Zod's `z.fromJSONSchema`, or (b) a **diff report** against the hand-written Zod schemas. Option (b) is the recommended first step: the hand-written schemas stay the source of truth (they are readable and tolerate version differences), and the script only *alerts* when Notion adds a block type, a color, an error code or a required field. In CI it would run in the nightly workflow and open an issue when the diff is not empty (the workflow already has an issue-opening job for nightly failures).

*Limitations found:*
1. The published spec describes the **latest** versions (`2026-03-11`, `2026-12-01`); the framework pins `2025-09-03`, which is no longer listed. Fields differ between versions (for example the spec requires `in_trash` and no longer lists `archived`, while the pinned version still returns it), so a generated schema cannot be applied blindly: version-dependent fields must stay optional.
2. Each endpoint is a separate document; `components` are repeated in every page, so duplicates must be merged.
3. Documentation can differ from real behavior (the framework already tracks such cases with the `documentation-bug` tag), so generated schemas need a contract run against the live API before being trusted.
4. This laboratory's analysis environment could not reach `developers.notion.com` from the shell, so the extraction was done by reading the pages directly; the script itself must be developed and tested from a machine or CI runner with internet access.

*What was done instead (Activity 2.3):* the strict Blocks schemas were written by hand **from that OpenAPI** (colors, rich text, parents, per-type payloads, error codes per status), and the catalog of documented endpoints/status codes/parameters used for coverage is derived from the same source.

---

### 2.3 Schema Validation Implemented in the Framework

`SchemaValidator` (shared, `core/utils/schemaValidator.ts`) keeps its two original methods and gains two additive ones, so no existing test changes. Strict schemas for Blocks live in a **new file**, `main/api/resources/schemas/blocksStrictSchemas.ts`; the legacy `BlockObjectSchema` / `BlockChildrenListSchema` are untouched and keep protecting the existing 64 scenarios.

#### 2.3.1 Implementation

```ts
// core/utils/schemaValidator.ts (new methods)
static issues(schema: z.ZodType, data: unknown): string[] {
  const result = schema.safeParse(data);
  if (result.success) return [];
  return result.error.issues.map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`);
}

// Soft variant: one expect.soft failure per violated field, the test keeps running (see 3.2)
static assertValidSoft<T>(schema: z.ZodSchema<T>, data: unknown, label = 'response') {
  const result = schema.safeParse(data);
  if (result.success) return { success: true, data: result.data };
  for (const issue of SchemaValidator.issues(schema, data)) {
    expect.soft(false, `Schema violation in ${label} -> ${issue}`).toBe(true);
  }
  return { success: false, error: JSON.stringify(result.error.issues) };
}
```

```ts
// main/api/resources/schemas/blocksStrictSchemas.ts (core idea)
export const StrictBlockObjectSchema = BlockEnvelopeSchema.superRefine((block, ctx) => {
  const payload = block[block.type];                         // the payload key must match `type`
  if (payload == null || typeof payload !== 'object') { ctx.addIssue({ code: 'custom', path: [block.type], message: `Missing payload object "${block.type}"` }); return; }
  const content = BLOCK_CONTENT_SCHEMAS[block.type];         // 27 block types with a dedicated schema
  if (content) { /* re-emit its issues under the path [type, ...] */ }
});

export function notionErrorSchemaFor(status) {               // code limited to the documented enum of that status
  return z.object({ object: z.literal('error'), status: z.literal(status), code: z.enum(NOTION_ERROR_CODES_BY_STATUS[status]), message: z.string().min(1), ... });
}
```

#### 2.3.2 Schemas by Module and Endpoint

| Module | Endpoint | Schema (File / Name) | Tests Using It |
|---|---|---|---|
| Pages | | | |
| Blocks | all 5 endpoints (list and single block responses) | `StrictBlockObjectSchema`, `StrictBlockChildrenListSchema`, `notionErrorSchemaFor(status)` (`blocksStrictSchemas.ts`); legacy `BlockObjectSchema`, `BlockChildrenListSchema` (`blocksSchemas.ts`) | Legacy: all 64 existing scenarios (`SchemaValidator.assertValid` on every 200). Strict: `TC_BLK_APP_019`, `TC_BLK_E2E_003/004/005`. Errors: `assertNotionErrorContract` in 44 negative assertions |
| Databases & Search | `POST /v1/databases`, `GET /v1/databases/{id}`, `PATCH /v1/databases/{id}`, `POST /v1/data_sources/{id}/query`, `POST /v1/search`, error responses | `StrictDatabaseObjectSchema`, `StrictDatabaseQueryListSchema`, `StrictSearchListSchema`, `notionDatabaseErrorSchemaFor(status)` (`databasesStrictSchemas.ts`); legacy `DatabaseObjectSchema`, `SearchListSchema` (`databasesSchemas.ts`) | Legacy: all 54 baseline scenarios. Strict: `TC_DB_CONTRACT_001` (via `assertDatabaseContractSoft`, `assertDatabaseQueryListContractSoft`, `assertSearchListContractSoft`), `TC_DB_CONTRACT_002`, `TC_DB_E2E_001/002` (`assertStrictDatabaseErrorContract`) |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |

#### 2.3.3 Results

<!-- TODO: Execution results, schema mismatches found and how they were resolved. -->

<!-- ![Schema Validation](./caps/<member>/act2_schema.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks

**What the strict schema adds over the legacy one** (the legacy `BlockObjectSchema` used `.passthrough()` and never looked inside the block payload):

| Aspect | Legacy | Strict |
|---|---|---|
| Envelope fields, UUIDs, booleans | ✔ | ✔ + ISO date-time for `created_time` / `last_edited_time` |
| `parent` | any string `type` | one of the 6 documented parent types, each with its own id |
| Payload of the block (`paragraph`, `to_do`, `code`, …) | **not validated** | validated for 27 block types; payload key must match `type` |
| `rich_text` items | not validated | `plain_text`, `href`, `annotations`, 2000-char limit, text / mention / equation |
| `color` | not validated | the 20 documented values |
| Error `code` | any non-empty string | restricted to the codes documented for that status |
| List envelope | `object`, `results`, cursor | + `type: 'block'` and the empty `block` object required by the spec |

**Results (offline, no Notion needed):** 65 new unit tests all passing, 144 in the whole unit project; `schemaValidator.ts` from 0 % to 100 % coverage. The tests include 27 valid block fixtures (one per type with a dedicated schema), 13 contract violations with their exact error path, the 6 parent types, 11 error statuses × every documented code, and the cross-status rejection (a `404` code under `400` fails). **Not yet confirmed live:** the strict schemas have been validated against fixtures built from the published OpenAPI, not against real responses of version `2025-09-03`. The tolerance points (`archived`, `icon`, `is_toggleable` optional) exist for that reason; the first live run of `TC_BLK_APP_019` will confirm or correct them, and any mismatch must be recorded here as a schema finding.

<!-- ![Schema Validation](./caps/karen/act2_schema.png) -->

#### Sebastián Pereyra - Databases & Search

`main/api/resources/schemas/databasesStrictSchemas.ts` replaces the permissive `.passthrough()` and `z.record(z.string(), z.unknown())` fields of `databasesSchemas.ts` with contract-grade Zod v4 validation:

| Aspect | Legacy (`databasesSchemas.ts`) | Strict (`databasesStrictSchemas.ts`) |
|---|---|---|
| Timestamps & URLs | non-empty strings | `StrictIsoDateTimeSchema` (ISO-8601 regex + parseable check) and `z.string().url()` |
| `parent` | `type` enum + optional IDs without cross-check | `StrictParentSchema` with `.superRefine` verifying that the matching ID key (or `workspace: true`) is present |
| `title` & `description` | `z.array(z.record(...))` | `StrictRichTextItemSchema` (`text`, `mention`, `equation`, `plain_text`, `annotations` color enum, 2000-char limit) |
| `icon` & `cover` | untyped records | `StrictIconSchema` (`emoji`, `external`, `file`, `custom_emoji`) and `StrictCoverSchema` (`external`, `file`) with payload checks |
| Query & Search results | `z.record(z.string(), z.unknown())` | `StrictDatabaseQueryListSchema` and `StrictSearchListSchema` typing `object`, `id`, timestamps, and `parent` |
| Error `code` | any non-empty string | `notionDatabaseErrorSchemaFor(status)` constraining `code` to `DATABASES_ERROR_CODES_BY_STATUS[status]` |

**Live verification against Notion `2025-09-03`:** `TC_DB_CONTRACT_001`, `TC_DB_CONTRACT_002`, `TC_DB_E2E_001`, and `TC_DB_E2E_002` all passed against live API responses, confirming strict compatibility with real Database, Data Source Query, Search, and error payloads. During live execution, `TC_DB_POST_002` surfaced a documented business validation rule: Notion rejects `cover` when `is_inline: true` (`400 validation_error: "Cover images are not supported for inline databases. Only full-page databases can have covers."`), so the scenario was split to validate inline+icon and full-page+cover independently.

---

<div style="page-break-after: always;"></div>

## Activity #3

1. Review the possibility of implementing fail-fast functionality and stopping the test execution at the first failed test.
2. Review the possibility of implementing soft assertions, describing whether it is possible or not.

---

### 3.1 Fail Fast (Stop at the First Failed Test)

Vitest supports it natively through the `bail` option.

#### 3.1.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | **Yes.** `test.bail` (config) / `--bail=<n>`: the run stops after `n` failed tests. |
| Configuration (CLI / config file) | CLI: `vitest run --bail=1`. Config: `bail: 1` inside `test`. A CLI flag is preferred: the same config serves smoke (stop early) and nightly (run everything). |
| Behavior with parallel files | With `fileParallelism: false` (current `scenarios` project) the order is deterministic: the first failure stops the next test and the remaining files do not start. With parallel workers, tests already running in other workers are not interrupted, so "stops at the first failure" becomes "stops soon after". |
| Recommended suites | **Smoke (`@smoke`/P1)** on push and PR: a failed health check makes the rest pointless and saves Notion quota and CI minutes. **`quality` unit job**: fast feedback. Preconditioned suites (`beforeAll` that seeds blocks): if the seed fails, every test fails, so `--bail=1` shortens the run. |
| Not recommended suites | **Regression / nightly:** its purpose is to report *all* the failures in one run to triage them (Notion has known defects tracked with `product-bug` tags). Stopping at the first one hides the rest. Also not for E2E flows run on their own: a test already stops at its first failed hard assertion. |

#### 3.1.2 Implementation and Evidence

```bash
# Evidence: 2 files, the 2nd test of the first file fails (offline demo, no Notion)
npx vitest run --project unit a.test.ts b.test.ts              # without bail
npx vitest run --project unit a.test.ts b.test.ts --bail=1     # with bail

# Proposed scripts (package.json)
"test:smoke:failfast": "vitest run --project scenarios -t \"@smoke|\\[Smoke\\]\" --bail=1"
"test:blocks:failfast": "vitest run tests/scenarios/blocks --bail=1"
"test:databases:failfast": "vitest run tests/scenarios/databases tests/scenarios/search --bail=1"
"test:databases:smoke:failfast": "vitest run tests/scenarios/databases tests/scenarios/search -t \"\\[Smoke\\]\" --bail=1"
```

| Run | Tests executed | Result |
|---|---|---|
| Without `--bail` | 5 of 5 (A1 ✔, **A2 ✘**, A3 ✔, B1 ✔, B2 ✔) | `1 failed \| 4 passed (5)` |
| `--bail=1` | **2 of 5** (A1 ✔, **A2 ✘**); A3 and the whole file B never ran | `1 failed \| 1 passed (3)` |

For CI, `smoke` would call `npm run test:smoke:failfast`; `regression` keeps `npm run test:regression` untouched.

<!-- ![Fail Fast](./caps/<member>/act3_failfast.png) -->

#### 3.1.3 Conclusion

**Possible and trivial to adopt.** It is a runner feature, not a framework change. It must be applied selectively: **on** for smoke and unit jobs, **off** for regression and the nightly run, where the complete list of failures is the deliverable.

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks

For Blocks, fail-fast is most useful on `TC_BLK_*` tagged `@smoke` (5 tests, one per endpoint): if the first call fails because of a bad token or an unshared parent page (`PARENT_PAGE_ID`), the `beforeAll` of every suite fails and the remaining 60+ tests would only repeat the same error. It is **not** applied to the Blocks regression because the data-driven suites (`blocks_dataset.json`) are designed to report each rejected payload independently.

#### Sebastián Pereyra - Databases & Search

- Added `test:databases:failfast` and `test:databases:smoke:failfast` (`--bail=1`) to `package.json`.
- **Live verification (`npm run test:databases:smoke:failfast`):** 6/6 Smoke cases passed across `search`, `databases.update`, `databases.create`, `databases.get`, and `databases.query` (`25.62s`).
- **Controlled failure comparison (running Smoke with an invalid `NOTION_TOKEN`):**

| Run Mode | Files Executed | Tests Result | Duration | Impact |
|---|---|---|---|---|
| Without `--bail` | `5` failed \| `3` skipped (`8`) | `2 failed \| 57 skipped (59)` | `9.02s` | `3` extra `beforeAll` hooks (`update`, `get`, `query`) wasted `POST /databases` calls that failed `401` |
| With `--bail=1` | **`1` failed (`8`)** | **`1 failed \| 8 skipped (9)`** | **`1.71s`** | Stopped immediately on `TC_SEARCH_001` (`-81.0%` duration); remaining 7 files never launched |

Fail-fast is recommended for `test:databases:smoke:failfast`, and **not** for `test:databases:regression` or `databases.data-driven.test.ts` (so all 15 CSV invalid-ID vectors report independently).

---

### 3.2 Soft Assertions

Vitest supports it natively through `expect.soft(...)`. A failed soft assertion marks the test as failed **but does not stop it**; all the soft failures are listed when the test ends. A normal (hard) assertion throws at the first failure.

#### 3.2.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | **Yes**, `expect.soft` is part of Vitest's `expect`; no plugin needed. |
| Interaction with the custom assertions (`core/utils/assertions.ts`) | The existing helpers (`assertCommonHeadersAndSla`, `assertNotionErrorContract`, …) use hard `expect`, so they stop at the first wrong field. They were left unchanged because they also act as preconditions. Soft versions are added where several fields of one object are checked (`assertBlockContractSoft`). A global switch inside the shared helpers was rejected: it would silently change the semantics for every module. |
| Interaction with schema validation | `SchemaValidator.assertValid` throws (hard). New `assertValidSoft` records **one soft failure per violated schema path**, so a response with three wrong fields reports three lines. |
| Effect on reports | The test is a single entry (failed) in HTML / JUnit / JSON reports, with N error messages instead of 1. `summarizeResults.ts` counts tests, so totals do not change; the extra detail is visible in the message of the failure. |

#### 3.2.2 Implementation and Evidence

```ts
// tests/hooks/blocks/blocksAssertions.ts
export function assertBlockContractSoft(block: unknown, expected: ExpectedBlock): void {
  SchemaValidator.assertValidSoft(StrictBlockObjectSchema, block, `block(${expected.type})`);
  expect.soft(b.type, 'type').toBe(expected.type);
  expect.soft(b.has_children, 'has_children').toBe(expected.hasChildren);
  expect.soft(b.in_trash, 'in_trash').toBe(expected.inTrash);
  expect.soft(payload?.rich_text?.[0]?.text?.content, 'rich_text[0].text.content').toBe(expected.text);
}

// tests/scenarios/blocks/blocks.soft.test.ts  (TC_BLK_APP_019)
expect(res.status).toBe(200);                       // HARD: precondition
const list = SchemaValidator.assertValid(StrictBlockChildrenListSchema, res.data);   // HARD
expect(list.results).toHaveLength(5);               // HARD
assertBlockContractSoft(list.results[0], { type: 'paragraph', text: 'Soft paragraph', ... });  // SOFT x5 blocks
```

**Evidence (offline demo, same block checked against 4 wrong expectations):**

| Style | Failures reported by one run |
|---|---|
| Hard `expect` × 3 | **1**: `expected 'paragraph' to be 'heading_1'` (the other two mismatches stay hidden until the first is fixed) |
| `assertBlockContractSoft` | **4**: `type`, `has_children`, `in_trash` and `rich_text[0].text.content`, each with its own message |

<!-- ![Soft Assertions](./caps/<member>/act3_soft.png) -->

#### 3.2.3 Conclusion

**Possible, natively supported and implemented.** It adds value where one response has many independent fields (block contract, `TC_BLK_APP_019` checks 5 blocks × 6 properties in one pass, cutting the "fix one, rerun, find the next" cycle against a rate-limited API where every rerun spends quota). It must **not** be used for preconditions (status 200, ids needed by the next request) nor inside chained E2E steps: a soft failure there would let the flow continue with an invalid id and produce misleading cascading errors. Rule adopted: *hard for what the next step depends on, soft for what only needs to be reported.*

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks

`TC_BLK_APP_019 - [Contract] @P2` (new, `blocks.soft.test.ts`) appends a paragraph, a heading, a to-do, a toggle with a nested child and a divider, then verifies the full contract of the five returned blocks. The helper `assertBlockContractSoft` is unit-tested offline (3 tests, including one that stubs `expect.soft` to prove that all wrong fields are recorded). The live run is pending.

#### Sebastián Pereyra - Databases & Search

- Implemented `SchemaValidator.issues()` and `SchemaValidator.assertValidSoft()` in `core/utils/schemaValidator.ts`, backed by 6 unit tests in `core/utils/__tests__/schemaValidator.soft.test.ts` (`6/6` passing, `100%` coverage on `schemaValidator.ts`, including `UNIT_SV_006` stubbing `expect.soft` to prove 3 simultaneous field failures are recorded in one call).
- Added module soft-assertion helpers in `tests/hooks/databases/databasesHooks.ts`: `assertDatabaseContractSoft`, `assertDatabaseQueryListContractSoft`, and `assertSearchListContractSoft`.
- Created `tests/scenarios/databases/databases.contract.test.ts` (`TC_DB_CONTRACT_001` and `TC_DB_CONTRACT_002`), keeping hard `expect` for preconditions (`status === 200`, `createdId`) and soft assertions for independent response fields (`title`, `description`, `is_inline`, `icon`, `cover`, `in_trash`, `data_sources`, and strict schema checks). Verified live against Notion (`2/2` passing).

---

<div style="page-break-after: always;"></div>

## Activity #4

1. Review the possibility of running the tests in parallel.
2. Run the automated tests in parallel.
3. Review the results after the parallel execution and comment on difficulties or points to improve (such as dependencies or data collisions).

---

### 4.1 Feasibility of Parallel Execution

Vitest offers two levels (measured on a 4-file dummy project with an 0.8 s test per file: sequential 4.5 s; `--fileParallelism` alone 4.4 s, i.e. **no effect** over a project that sets `fileParallelism: false`; `--maxWorkers=2` 2.7 s, i.e. files really run in parallel): **files in parallel** (workers, controlled by `fileParallelism` / `maxWorkers`; default on) and **tests inside one file in parallel** (`describe.concurrent` / `it.concurrent` / `sequence.concurrent`; default off). The `scenarios` project is configured with `fileParallelism: false`, a deliberate choice documented in `vitest.config.mts` ("files run one after another, ~3 req/s limit"). The `unit` project has no such restriction and already runs its files in parallel (no network, no shared state).

Constraints that make parallelism on Notion different from parallelism on a normal API:
- **Rate limit per *integration*, not per worker:** ~3 requests/second average. Four workers share one token, so their requests add up.
- **Throttle is local to each process:** `throttleBlocksRequest()` waits 350 ms *inside one worker*; it cannot coordinate several workers, so under parallelism the effective rate is multiplied by the number of workers.
- **Shared workspace:** every suite creates its blocks under the same `PARENT_PAGE_ID`.

| Level | Mechanism | Current Configuration | Applicable? |
|---|---|---|---|
| Between test files | Vitest workers (`fileParallelism`, `maxWorkers`) | `false` for `scenarios`; `true` (default) for `unit` | **Partly.** Safe for `unit`. For `scenarios`: possible for Blocks because each suite provisions an **isolated container** (`createIsolatedBlockContainer`) and cleans only what it created, but only with 2 workers and a shared rate limiter; the cross-module data (`PARENT_PAGE_ID`, restricted tokens) is not isolated. |
| Between tests of the same file | `it.concurrent`, `describe.concurrent` | Not used | **No for Blocks.** Tests of one suite share `ctx` (`sandboxContainerId`, `activeBlockId`, `todoBlockId`, `lastResponse`, `telemetry`) and several are stateful (`UPD_003` trashes and restores a block). `TC_BLK_APP_018` already fires 6 concurrent requests on purpose. |
| Between CI jobs | `concurrency: group: notion-api, cancel-in-progress: false` in `ci.yml` | **Serialized on purpose** | **No.** The workflow forbids two live-API workflows at once because they would share the same integration rate limit. `quality` (no network) is the only job that could run in parallel and already does. |

---

### 4.2 Parallel Execution of the Automated Tests

```bash
# Run 1 - sequential (current configuration: fileParallelism false)
npx vitest run tests/scenarios/blocks --project scenarios

# Runs 2 and 3 - parallel files. NOTE: --maxWorkers is what overrides the project-level
# `fileParallelism: false`; the flag --fileParallelism on its own did NOT change the behavior
npx vitest run tests/scenarios/blocks --project scenarios --maxWorkers=2
npx vitest run tests/scenarios/blocks --project scenarios --maxWorkers=4

# Same data in report form
npx tsx scripts/summarizeResults.ts reports/test-results.json
```

> **PENDING live execution.** The runs below need the Notion workspace (`.env` with `NOTION_TOKEN` and `PARENT_PAGE_ID`), which was not available in the environment where this document was prepared. The table is left empty on purpose instead of estimating results; send the three console outputs or `reports/test-results.json` of each run to complete 4.2 and 4.3. Run them in this order and wait ~1 minute between runs so that the rate-limit window is clean.

| Run | Mode | Workers | Total Tests | Passed | Failed | Skipped | Duration |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 *(Databases & Search)* | Sequential (`npm run test:databases`) | 1 | 59 | 58 | 0 | 1 | 152.21s |
| 2 *(Databases & Search)* | Parallel (`--file-parallelism --maxWorkers=2`) | 2 | 59 | 58 | 0 | 1 | 61.39s |
| 3 *(Databases & Search)* | Parallel (`--file-parallelism --maxWorkers=4`) | 4 | 59 | 58 | 0 | 1 | 33.35s |

<!-- ![Parallel Execution](./caps/<member>/act4_parallel.png) -->

---

### 4.3 Results Analysis After the Parallel Execution

#### 4.3.1 Difficulties Found

| Test Case | Module | Problem | Category | Cause | Proposed Fix |
|---|---|---|---|---|---|
| `TC_BLK_APP_018` | Blocks | *Hypothesis:* 6 simultaneous appends plus other workers' traffic push the integration over ~3 req/s | Rate limit (429) | The burst test is intentionally concurrent and the per-worker throttle cannot see other workers | Run it alone (`--tags-filter` / separate project) or make it the only test allowed to burst |
| all `TC_BLK_*` suites | Blocks | *Hypothesis:* effective request rate = 1/0.35 s × workers ≈ 2.9 req/s with 1 worker, ≈ 5.7 with 2, ≈ 14 with 5 | Rate limit (429) | `BLOCKS_THROTTLE_MS` is per process | Shared limiter (token bucket in a file/lock), or one worker per token |
| `TC_BLK_UPD_003`, `TC_BLK_DEL_013` | Blocks | *Hypothesis:* trash/restore on a block while another worker lists the same container | Shared state | Containers are isolated per suite, so collisions are only expected if two suites reuse `ctx.sandboxContainerId` | Keep one container per test for stateful cases |
| `TC_BLK_E2E_003/004` | Blocks | Restricted tokens are not isolated: a read-only token and the full token act on the same workspace | Shared state | Same integration quota as every other test | Run in the same worker as the Blocks suites |
| Teardown (`cleanupBlocksContext`) | Blocks | *Hypothesis:* each deletion waits 350 ms; N workers deleting at once exceed the limit and leave orphan blocks | Rate limit (429) | Cleanup loops are throttled per process | Retry-on-429 with `Retry-After` inside `RequestManager` |

*All rows are **predictions from code review**, not observations. Replace them with the real rows from the parallel runs (4.2).*

#### 4.3.2 Points to Improve

1. **Honor `Retry-After` on 429 inside `RequestManager`** (retry with backoff, capped). Today tests *assert* around 429 (`TC_BLK_APP_018` accepts it) but no layer absorbs it, which is the prerequisite for any parallel execution.
2. **Shared rate limiter across workers** (a token bucket persisted in a lock file or a Vitest `globalSetup` service) instead of `setTimeout(350)` per process.
3. **Separate the burst test** into its own project/tag so that concurrency-by-design never runs next to a parallel regression.
4. **One parent page (or one container) per worker** (`process.env.VITEST_POOL_ID` is available to build the label of `createIsolatedBlockContainer`) so cleanups cannot see other workers' blocks.
5. **Parallelize by module, not by file:** a realistic target is 2 workers (Blocks ‖ Pages) with the shared limiter; the nightly can keep the sequential mode because its time budget is 45 min.
6. **Use several integration tokens** (one per worker): rate limits are per integration, so this is the only way to get real throughput.

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks

**Why parallelism is not recommended as-is for the Blocks module** *(argument to be confirmed or corrected by the live runs)*: the suites are already isolated at container level, which is the hard part; what is missing is the infrastructure above (shared limiter and 429 retry). Until then the correct configuration is the current one, and the expected gain from 2 workers is small because the total work is bounded by ~3 req/s, not by CPU: parallel files only help while the throttle sleeps (350 ms per request), so wall-clock time could drop at most to the quota floor.

<!-- ![Parallel Execution](./caps/karen/act4_parallel.png) -->

#### Sebastián Pereyra - Databases & Search

Measured live across all 8 files (`59` tests: `58` active + `1` conditional `TC_DB_E2E_003` skipped without `NOTION_TOKEN_READ_ONLY`) using `--file-parallelism --maxWorkers=2` and `--maxWorkers=4`:

- **Observed speedup:** `152.21s` (1 worker) → **`61.39s`** (2 workers, **`2.48×`** faster) → **`33.35s`** (4 workers, **`4.56×`** faster), with **58/58 passed and zero HTTP `429` errors** across both parallel runs.
- **Why Databases & Search succeeded at 2–4 workers:**
  1. **Isolated fixtures per file:** `createDatabaseFixture()` provisions a separate database per suite and each worker maintains its own `createdDatabaseIds` cleanup list in process memory, preventing cross-file data collisions.
  2. **Natural latency pacing:** real Notion responses (`300–1300 ms`) combined with `throttleDatabasesRequest(350)` kept each worker at ~`0.7–1.2 req/s`, so 4 workers averaged ~`2.7 req/s` across the `33.35s` run (within Notion's ~3 req/s burst tolerance).
- **Remaining parallel risks observed/analyzed:**
  1. **Shared workspace search window (`POST /search`):** while 4 workers create/trash databases concurrently under `PARENT_PAGE_ID`, `TC_SEARCH_004` (`last_edited_time` sort) and `TC_SEARCH_005` (`start_cursor`) scan a mutating workspace index.
  2. **Multi-module contention:** running Databases & Search *together* with Pages/Blocks (`test:regression:parallel`) would multiply concurrent workers above Notion's ~3 req/s bucket and trigger `429` without centralized `Retry-After` handling in `RequestManager`.
- **Recommendation:** `test:databases:parallel` (`--file-parallelism --maxWorkers=2`) is safe as an opt-in local script for Databases & Search (`2.48×` speedup with moderate API load), while keeping `fileParallelism: false` as the default for full team regression in CI.

---

<div style="page-break-after: always;"></div>

## Activity #5

1. Perform a full review of the state of the automation framework, its results, debugging capabilities, reporting functionality, continuous integration and automated continuous test execution.

---

### 5.1 Full Review of the Automation Framework

#### 5.1.1 Framework State

Review based on the repository snapshot in the ZIP, the `vitest.config.mts`, `ci.yml` and `scripts/summarizeResults.ts`. Layers are clean: `core` (transport and utilities, no Notion knowledge), `main` (endpoint classes and schemas), `tests` (scenarios and hooks).

| Area | State | Strengths | Points to Improve |
|---|---|---|---|
| Architecture (`core`, `main`, `tests`) | Three layers respected: tests never call axios directly; endpoint classes delegate to `RequestManager` | Clear separation; typecheck clean (`tsc --noEmit` passes) | Two unit-test locations in use (`core/**/__tests__` in the config vs `tests/unit/core/` in the repo): align `include` |
| Request Manager | Singleton with cached clients, per-request timing (`durationMs`) | 18 unit tests, **100 %** coverage | No automatic retry on 429 / `Retry-After` (blocks parallel execution) |
| Utilities (logger, data factory, assertions, schema validator, env config) | `logger`, `dataFactory`, `envConfig`: **100 %**. `schemaValidator`: 0 → **100 %** in this lab | Gate of 100 % per component in `vitest.config.mts`; `dataFactory` has 26 unit tests | `assertions.ts` (53 lines) and `logReporter.ts` (97 lines) have **no unit tests (0 %)**; add `schemaValidator.ts` to `coverage.thresholds` |
| Test organization and tags | Per-module folders; type and priority encoded in titles (`[Happy Path] @P1`) | Known defects use native tags (`product-bug`, `documentation-bug`) | **Native tags `p1/p2/p3/blocks/e2e` are declared in the config but Blocks scenarios do not use them** (only 3 uses of `tags:`, all for known issues), so `--tags-filter=p1` would select no Blocks test; selection works only through `-t` regex on titles. Pick one mechanism |
| Code quality (TypeScript, ESLint, Prettier) | `strict` TypeScript; lint, format check and typecheck are CI gates | `quality` job runs before any live test | `after:` (deprecated by Notion in favor of `position`) is still used by `APP_003` and `DEL_013`; `NOTION_VERSION` is pinned to `2025-09-03` while the spec now lists `2026-03-11` and `2026-12-01`: plan a version-bump run |

#### 5.1.2 Results

| Module | Total Tests | Passed | Failed | Skipped | Pass Rate (%) |
|---|---:|---:|---:|---:|---:|
| Pages | | | | | |
| Blocks | 68 declarations *(64 existing + 4 new)* + 23 dataset rows | *pending live run* | *pending* | *pending* | *pending* |
| Databases & Search | 59 *(8 files, incl. 15 CSV + E2E + Contract)* | 58 | 0 | 1 (`TC_DB_E2E_003`) | **100.0** *(of 58 executed)* |
| Users & OAuth | | | | | |
| Data Sources, Comments & File Uploads | | | | | |
| Unit tests (`core`, `week_6_sebastianpereyra`) | 76 *(70 baseline + 6 `SchemaValidator`)* | 76 | 0 | 0 | **100.0** |
| **Total** | | | | | |

*Unit row measured. The module rows must be filled with `npm run report:summary` after the live run (the table above has the same columns as that script's output).*

#### 5.1.3 Debugging Capabilities

- **Structured logs:** `logger.ts` (pino, level from `LOG_LEVEL`, 100 % unit-tested) writes to the console and to `logs/test-execution.log`; `logReporter.ts` (`npm run report:logs`) turns the log into a report. Hooks log every provisioning and teardown step (`[BlocksHooks] Seeded sandbox...`, `Teardown complete: tracked=…, archived=…, failed=…`).
- **Per-test telemetry:** `recordBlocksTelemetry` stores status and latency of the last response of each Blocks test.
- **On failure:** assertions include the response body in the message (`Expected Notion error schema, got: {...}`), and the new schema helpers add the exact field path (`results.0.in_trash: ...`).
- **Running a single test:** `npx vitest run tests/scenarios/blocks -t "TC_BLK_UPD_003"`; per module `npm run test:blocks`; Vitest UI available (`@vitest/ui` is installed): `npx vitest --ui`.
- **Improvement:** `logReporter.ts` is the largest file without tests and the one people use to debug the nightly run.

#### 5.1.4 Reporting Functionality

Three reporters plus console are configured once for all projects: **HTML** (`reports/html/index.html`, single file), **JUnit** (`reports/junit.xml`, for CI platforms) and **JSON** (`reports/test-results.json`, input of `scripts/summarizeResults.ts`). The summary script groups results by module and owner (Markdown table + list of failed cases, appended to `GITHUB_STEP_SUMMARY` in CI). Coverage reporters: `text`, `html`, `lcov`, `json-summary`. New in this lab: `scripts/blocksCoverage.ts` (API coverage report, `--json` available). **Observation:** `summarizeResults.ts` maps module by folder under `tests/scenarios/`; it does not read the `unit` project, so unit results are not in the per-module table (they appear in the coverage report).

#### 5.1.5 Continuous Integration

`ci.yml` has four jobs: `quality` (lint, format, typecheck, unit tests with coverage; no secrets), `smoke` (needs `quality`; skipped for fork PRs so secrets are never exposed), `regression` (needs `smoke`; on nightly, push to `main` and manual dispatch with a `suite` choice) and `notify-nightly-failure` (opens an issue). Good practices already present: `concurrency: notion-api` with `cancel-in-progress: false` (protects the rate limit), minimal `permissions`, timeouts per job, artifacts retained 30 days, `if: always()` on report steps.

Findings:
1. **Missing environment variables.** `.env.example` defines `NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`, `NOTION_TOKEN_B`, `NOTION_REVOKED_TOKEN` and `NOTION_STATUS_DATA_SOURCE_ID`, but none is exported in the `smoke` or `regression` job. Every test guarded by them is **silently skipped in CI**, including the new `TC_BLK_E2E_003/004` that bring Blocks to 100 % testable status coverage. Fix: add the five secrets to the repository and to both `env:` blocks.
2. `NOTION_VERSION` falls back to `2025-09-03`; add a periodic job (or a manual dispatch input) that runs the suite against the latest published version to catch drift early.
3. `workflow_dispatch` offers `blocks` and `pages` but not `databases`/`users`: the `test:databases` script exists and is not selectable. *(Fixed for Databases in `.github/workflows/ci.yml`: `databases` added to `workflow_dispatch.inputs.suite.options` and `case "$SUITE"`.)*
4. `quality` publishes `coverage/` and `reports/`, but no coverage **threshold on the new** `schemaValidator.ts`; add it to `vitest.config.mts` now that it is at 100 %. *(Fixed in `vitest.config.mts`: `core/utils/schemaValidator.ts` 100 % threshold added.)*

#### 5.1.6 Automated Continuous Test Execution

Triggers configured: `push` and `pull_request` on `main` and `week_*` branches (quality + smoke), `schedule` daily at 06:00 UTC = 02:00 La Paz (full regression, issue on failure) and `workflow_dispatch` with a suite selector. The history table must be filled from the Actions tab (links and durations are not available offline).

| Run | Date | Trigger | Suite | Result | Duration | Link |
|---|---|---|---|---|---|---|
| | | | | | | |

<!-- ![CI Pipeline Run](./caps/<member>/act5_pipeline.png) -->

#### 5.1.7 Conclusions and Next Steps

*Draft by Karen for the Blocks / core scope; the team conclusion is to be agreed.*

The framework is structurally sound: layered, typed, with unit-tested core components, three report formats, a protected live-API pipeline and a nightly run that opens an issue on failure. The weak points are about **coverage of the framework itself** (`assertions.ts`, `logReporter.ts`), **drift against the moving Notion contract** (pinned version, deprecated `after`, strict schemas written from a newer spec) and **CI configuration** (five variables never reach the jobs, so some tests never run there).

Next steps, in order of value: (1) export the missing secrets in `ci.yml`; (2) unit tests for `assertions.ts` and `logReporter.ts`; (3) live run of the new Blocks tests and correction of any schema tolerance; (4) migrate `after` → `position` and add a latest-version run; (5) `Retry-After` handling in `RequestManager` before attempting parallel execution; (6) implement the OpenAPI diff script of 2.2.3.

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

#### Karen Ivonne Cruz Alvarez - Blocks and DataFactory

See the specific sections above (1.1, 1.2, 1.3, 2.3, 3.1, 3.2, 4.3). Items for this scope: Blocks API coverage, E2E flows, strict schemas, soft assertions, fail-fast evidence, parallel-execution analysis, and the DataFactory quality gate (26 unit tests, 100 %).

#### Sebastián Pereyra - Databases & Search (and Logger / SchemaValidator)

- **Databases & Search (`59` tests, `8` files):** fixed `TC_DB_POST_002` (inline DB cover restriction) and `TC_SEARCH_009` teardown untracking; built `scripts/databasesCoverage.ts` + `databases_api_catalog.json` (`75.8% → 90.9%` parameters, `75.0% → 79.2%` live testable codes, `34.8% → 58.8%` class matrix); added `TC_DB_E2E_001/002/003`, `databasesStrictSchemas.ts`, and `TC_DB_CONTRACT_001/002` with soft assertions.
- **Core utilities:** extended `core/utils/schemaValidator.ts` (`issues`, `assertValidSoft`) with 6 unit tests (`100%` coverage, threshold enforced in `vitest.config.mts`); `core/utils/logger.ts` remains at `100%` (8 unit tests).
- **Execution & CI:** measured `--bail=1` fail-fast (`9.02s → 1.71s`), 2-worker (`61.39s`) and 4-worker (`33.35s`) parallel runs (`58/58` passed, 0 failures), and exposed `databases` in `.github/workflows/ci.yml` `workflow_dispatch`.
- **Remaining gap:** `core/utils/logReporter.ts` (owned from Lab 04) and `core/utils/assertions.ts` still have `0%` unit coverage and are the next priority to bring `core/` above `45.05%`.

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 06 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Valentina Molina Bustillos** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Karen Ivonne Cruz Alvarez** | Blocks coverage calculation (`scripts/blocksCoverage.ts` + `blocks_api_catalog.json`); 3 new E2E flows; strict Blocks schemas and error schemas; `SchemaValidator.issues` / `assertValidSoft`; soft-assertion helper and `TC_BLK_APP_019`; 65 + 9 new unit tests (core coverage 39.5 % → 45.1 %); fail-fast evidence; parallelism analysis; CI review findings; DataFactory (26 unit tests, 100 %) | 1.1, 1.2, 1.3, 2.1-2.3, 3.1, 3.2, 4.1-4.3, 5.1 (Blocks / core scope) | Offline work complete and verified (144 unit tests, typecheck OK). **Pending live run** for the new Blocks tests, the parallel runs (4.2) and the module results table (5.1.2). Screenshots to capture in `caps/karen/` |
| **Sebastián Pereyra** | API coverage analyzer (`scripts/databasesCoverage.ts` + `databases_api_catalog.json`, baseline vs live vs conditional + class matrix); new E2E flows (`TC_DB_E2E_001/002/003`) & fixed `TC_DB_POST_002`; strict Databases & Search Zod schemas (`databasesStrictSchemas.ts`); `SchemaValidator.issues` / `assertValidSoft` + 6 unit tests (`100%` coverage + threshold in `vitest.config.mts`); soft-assertion helpers & `TC_DB_CONTRACT_001/002`; fail-fast scripts & controlled `--bail=1` evidence (`9.02s → 1.71s`); live 2-worker (`61.39s`) and 4-worker (`33.35s`) parallel runs (`58/58` passed); added `databases` to `ci.yml` `workflow_dispatch` | 1.1, 1.2, 1.3, 2.3, 3.1, 3.2, 4.2, 4.3, 5.1 (Databases & Search / Core scope) | All offline and live runs verified against Notion `2025-09-03` (`58/58` executed passed, `1` skipped `TC_DB_E2E_003` without `NOTION_TOKEN_READ_ONLY`; `76/76` unit tests passed, `45.05%` `core/` line coverage, typecheck & lint clean) |
| **Kevin Uruchi** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
