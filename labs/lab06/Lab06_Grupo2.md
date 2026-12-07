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

The application under test is the Notion REST API, a third-party service. The team has no access to its source code, so **code coverage of the application is not possible** (the tests are black-box). A tool such as `@vitest/coverage-v8` only measures the lines of our own framework that the unit tests execute, and says nothing about how much of Notion is tested. Coverage is therefore measured against the **documented API contract**, which endpoints, status codes and parameters of the Notion API reference are exercised by at least one automated test. The first levels reuse the standard of Lab 05 section 3.3, and the matrix by status code and test type presented in class is added. Level 5 measures something different and complementary, how much of **our own framework** (`core/`) is covered by unit tests.

#### 1.1.1 Coverage Criteria

| Level | Criterion | What Is Measured | Source of Truth |
|---|---|---|---|
| 1 | Endpoint coverage | Endpoints with at least one automated test / documented endpoints | Notion API reference (`Notion-Version 2025-09-03`) |
| 2 | Status code coverage | Documented response codes exercised / documented response codes per endpoint | Notion API reference (errors section) |
| 3 | Parameter coverage | Path, query and body parameters exercised / documented parameters | Notion API reference |
| 4 | Test type coverage | Happy Path, Negative, Boundary, Contract and E2E present per endpoint | Framework tags (`vitest.config.mts`) |
| 5 | Framework code coverage | Lines, branches and functions of `core/` covered by unit tests | `@vitest/coverage-v8` (`coverage/coverage-summary.json`) |

#### 1.1.2 Metric Definition

The matrix presented in class combines levels 2 and 4 in one table (used by Pages, Blocks reports the weighted total of the three first levels). Each row of the matrix is one **endpoint and one documented status code** (200, 400, 401, 403 and 404). For each row the team marks which test types exercise it. The types do not weigh the same, because an E2E flow checks the response and also the effect on the next requests, while a boundary case covers the least probable situations.

| Test Type | Weight | Counted When |
|---|---:|---|
| Smoke | 20% | A `p1` / `@smoke` test returns that status code |
| Functional | 30% | A Happy Path or Negative test returns that status code |
| Boundary | 10% | A Boundary test returns that status code |
| E2E | 40% | A step of a chained E2E flow returns that status code |

```text
Row coverage (%)        = 20·Smoke + 30·Functional + 10·Boundary + 40·E2E      (each value is 1 or 0)
Endpoint coverage (%)   = average of the rows of the endpoint
Total API coverage (%)  = average of the endpoints of the module

Endpoint coverage (%)    = covered endpoints / total endpoints × 100
Status code coverage (%) = exercised codes / testable codes × 100        (in the matrix, rows with at least one test / total rows)
Parameter coverage (%)   = exercised parameters / documented parameters × 100
Weighted total (%)       = 0.40 × Endpoint + 0.35 × Status code + 0.25 × Parameter   (used by Blocks, see 1.3)
```

Two decisions make the metric reliable instead of inflated:

1. **Status codes are split into *testable* and *not reproducible on demand*.** The reference documents 12 codes for the Blocks endpoints (`200, 400, 401, 403, 404, 406, 409, 429, 500, 503, 504, 529`). The *testable* set is `200, 400, 401, 403, 404`. The rest cannot be triggered deterministically: `406` is database-only, `5xx/529` are server faults, and `409/429` only appear under concurrent load (they are observed opportunistically by `TC_BLK_APP_018`, and a deliberate rate-limit test would hurt the nightly run). The percentage over *all documented* codes is reported next to it, so nothing is hidden.
2. **Deprecated parameters stay in the denominator** while the API still accepts them (`after`, `archived`), and the replacement (`position`) is added, so the metric shows the migration gap.

#### 1.1.3 Tooling and Automation of the Metric

| Metric | How It Is Obtained |
|---|---|
| Matrix by status code and test type | Google Sheet with one tab per module. Each row has a checkbox per test type, and the formulas compute the coverage per endpoint and the total. The last column lists the test cases that justify each checkbox, so the number can be audited |
| Test types per test | Read from the test title markers (`[Happy Path]`, `[Negative]`, `[Boundary]`, `[E2E]`, `@smoke`) and the native tags of the Pages module (`happy-path`, `negative`, `boundary`, `e2e`, `p1`) |
| Executed and passed tests | `reports/test-results.json` and `npm run report:summary` after each run |
| Framework code coverage | `npm run test:coverage` (unit project) |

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

# Pages, results used to check the matrix (only tests that pass are counted)
npm run test:pages && npm run report:summary

# API coverage of Databases & Search (AST + CSV dataset analysis, baseline vs live vs conditional)
npx tsx scripts/databasesCoverage.ts --baseline
npm run coverage:databases
npx tsx scripts/databasesCoverage.ts --include-conditional
```

**Limitation (stated on purpose):** levels 1-3 are computed statically, i.e. a status code counts as "exercised" when a test *asserts* it, not when a run actually received it. The live run (`npm run test:blocks`) confirms that those tests pass; a failing or skipped test (for example one guarded by `it.skipIf` when a token is missing) lowers the *real* coverage even if the static figure does not.

#### Kevin Uruchi Coarite - Pages

The matrix of Pages covers the 5 endpoints of the Pages section. Trashing and restoring a page is not a separate endpoint, it is `PATCH /v1/pages/{page_id}` with `in_trash`, so it is part of the `PATCH` rows. The two Markdown page operations are outside the matrix because they still have no tests (gap reported in Lab 05).

| Endpoint | Method | Status Codes in the Matrix |
|---|---|---|
| `/v1/pages` | POST | 200, 400, 401, 403, 404 |
| `/v1/pages/{page_id}` | GET | 200, 400, 401, 403, 404 |
| `/v1/pages/{page_id}/properties/{property_id}` | GET | 200, 400, 401, 403, 404 |
| `/v1/pages/{page_id}` | PATCH | 200, 400, 401, 403, 404 |
| `/v1/pages/{page_id}/move` | POST | 200, 400, 401, 403, 404 |

Each checkbox was filled by reading the 7 test files of the module and the status code that each test asserts. Tests that accept two codes (`TC_PAGES_GET_020` accepts 400 or 404) count for both rows.

The coverage sheet is available at https://docs.google.com/spreadsheets/d/1OUb2oGpHDzUg17N2A4ZcrSJkz20zOqxDV9I5zGlTrKY/edit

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

My three modules follow the same five-level standard defined above. The module-specific input is the catalog of documented endpoints, status codes and parameters, read from the Notion API reference for `Notion-Version 2025-09-03` and cross-checked against the OpenAPI fragments published on each endpoint page.

| Endpoint | Documented parameters |
|---|---|
| `POST /v1/comments` | `parent` (`page_id` / `block_id` / `discussion_id`), `rich_text`, `markdown`, `Notion-Version` |
| `GET /v1/comments` | `block_id`, `start_cursor`, `page_size`, `Notion-Version` |
| `GET /v1/comments/{comment_id}` | `comment_id`, `Notion-Version` |
| `POST /v1/file_uploads` | `filename`, `content_type`, `mode` (`single_part` / `multi_part`), `number_of_parts`, `Notion-Version` |
| `GET /v1/file_uploads/{id}` | `file_upload_id`, `Notion-Version` |
| `POST /v1/file_uploads/{id}/send` | `file_upload_id`, multipart body with `file`, `part_number` (multi_part), `Notion-Version` |
| `POST /v1/file_uploads/{id}/complete` | `file_upload_id`, `Notion-Version` |
| `POST /v1/data_sources` | `parent`, `title`, `properties`, `Notion-Version` |
| `GET /v1/data_sources/{id}` | `data_source_id`, `Notion-Version` |
| `PATCH /v1/data_sources/{id}` | `data_source_id`, `title`, `properties`, `Notion-Version` |
| `POST /v1/data_sources/{id}/query` | `data_source_id`, `filter`, `sorts`, `page_size`, `start_cursor`, `Notion-Version` |

Two behaviours found during the live runs shape the suite. First, in `2025-09-03` the endpoint `POST /v1/data_sources` no longer creates a database from scratch; it only adds a second data source to an existing database, so the suites obtain their data source through `POST /v1/databases` with `initial_data_source.properties` and the `create` scenario validates that flow. Second, `multi_part` uploads are not available on a free Notion plan (the API returns `"This workspace is on a free plan and does not support multipart uploads"`), so the `multi_part` scenario is documented as out of scope and the hook keeps support for paid workspaces.

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

The `Users & OAuth` scope follows the team matrix in section 1.1.2 across all **6 documented endpoints** of the Users (3) and OAuth 2.0 (3) resources (`Notion-Version: 2025-09-03`). Because `GET /v1/users/me` returns the calling bot itself (no user-info capability check and no `{user_id}` lookup), its testable status set is `200, 400, 401`. Similarly, `GET /v1/users` has no resource-ID path parameter (`200, 400, 401, 403`), while `GET /v1/users/{user_id}` supports all five (`200, 400, 401, 403, 404`). The three RFC 6749/7009/7662 OAuth endpoints use HTTP Basic Auth and document `200, 400, 401` as testable status codes (total: **21 testable endpoint × status-code rows** and **13 documented parameters**).

| Endpoint | Method | Testable Status Codes | Documented Parameters |
|---|---|---|---|
| `/v1/users/me` | GET | `200`, `400`, `401` | `Notion-Version` (header) |
| `/v1/users/{user_id}` | GET | `200`, `400`, `401`, `403`, `404` | `user_id` (path), `Notion-Version` (header) |
| `/v1/users` | GET | `200`, `400`, `401`, `403` | `start_cursor` (query), `page_size` (query), `Notion-Version` (header) |
| `/v1/oauth/token` | POST | `200`, `400`, `401` | `grant_type`, `code`, `redirect_uri`, `refresh_token`, `external_account` (body) |
| `/v1/oauth/revoke` | POST | `200`, `400`, `401` | `token` (body) |
| `/v1/oauth/introspect` | POST | `200`, `400`, `401` | `token` (body) |

In line with section 1.1.3, only tests that pass in a live execution are counted in the live matrix. Guarded interactive OAuth flows (`TC_OAUTH_TOKEN_001` and `TC_OAUTH_TOKEN_002`, which require a single-use browser-consented `OAUTH_AUTH_CODE` or `OAUTH_REFRESH_TOKEN`) are reported transparently as skipped rather than inflated.
---

### 1.2 Coverage Calculation of the Automated Tests

#### 1.2.1 Endpoint Coverage by Module

| Module | Documented Endpoints | Covered Endpoints | Coverage (%) |
|---|---:|---:|---:|
| Pages | 5 (7 with the 2 Markdown operations) | 5 | 100 (71.4 with Markdown) |
| Blocks | 5 | 5 | **100.0** |
| Databases & Search | 5 | 5 | **100.0** |
| Users & OAuth | 6 | 6 | **100.0** |
| Data Sources, Comments & File Uploads | 11 | 11 | **100.0** |
| **Total** | | | |

<!-- PENDING owners: fill your module row with the same method (see 1.1.3). Blocks row: Karen. -->

#### 1.2.2 Status Code and Parameter Coverage by Module

| Module | Status Codes (exercised / documented) | Status Code Coverage (%) | Parameters (exercised / documented) | Parameter Coverage (%) |
|---|---|---:|---|---:|
| Pages | 18 / 25 | 72 | 9 / 26 | 34.6 |
| Blocks | 20 / 25 (testable) · 22 / 60 (all documented) | **80.0** (testable) · 36.7 (all) | 16 / 19 | **84.2** |
| Databases & Search | 18 / 24 (testable) · 18 / 60 (all documented) | **75.0** (testable) · 30.0 (all) | 25 / 33 | **75.8** |
| Users & OAuth | 19 / 21 (before E2E) · 20 / 21 (after E2E) | **90.5** (before) · **95.2** (after) | 12 / 13 (11 / 13 live) | **92.3** (84.6 live) |
| Data Sources, Comments & File Uploads | 18 / 30 (testable) · 18 / 60 (all documented) | **60.0** (testable) · 30.0 (all) | 24 / 26 | **92.3** |
| **Total** | | | | |

#### 1.2.3 Framework Code Coverage (Unit Tests)

Run of `npm run test:coverage` with the 8 unit test files (129 tests, all passed), including the new `SchemaValidator` of Activity 2, the `schemaValidator.ts` unit tests, and the new `LogReporter` unit tests (`core/utils/__tests__/logReporter.test.ts`).

| File | Lines (%) | Branches (%) | Functions (%) | Statements (%) |
|---|---:|---:|---:|---:|
| `core/api/RequestManager.ts` | 100 | 100 | 100 | 100 |
| `core/api/SchemaValidator.ts` (Ajv, new) | 97.56 | 76.47 | 100 | 91.30 |
| `core/utils/assertions.ts` | 0 | 0 | 0 | 0 |
| `core/utils/dataFactory.ts` | 100 | 100 | 100 | 100 |
| `core/utils/envConfig.ts` | 100 | 100 | 100 | 100 |
| `core/utils/logger.ts` | 100 | 100 | 100 | 100 |
| `core/utils/logReporter.ts` (new unit tests) | 0 → **95.87** | 0 → **97.08** | 0 → **90.90** | 0 → **95.87** |
| `core/utils/schemaValidator.ts` | 0 → **100** | 0 → **100** | 0 → **100** | 0 → **100** |
| **All files** *(merged `week_6` + `LogReporter`, 129 tests)* | **81.93** | **87.09** | **86.88** | **81.34** |


**Note on the Blocks measurement.** Karen measured the coverage on her own snapshot of the repository, with her new unit tests for the Zod `schemaValidator.ts` and the strict Blocks schemas: 70 → 144 unit tests, `core/utils/schemaValidator.ts` 0 → **100%** in every metric, all files 39.46 → **45.05%** of lines. Those tests are not in `week_6` yet, so the table above (`129` tests on `week_6` after merging Valentina, Sebastián, and Gabriel) does not include her Blocks-only unit tests.

*Merged run (`npm run test:coverage`, 122 unit tests across 7 files on `week_6_sebastianpereyra`, all passing):* `core/utils/schemaValidator.ts` (`issues` & `assertValidSoft` + Valentina's unit tests) and `core/api/RequestManager.ts` are at **100 %** across every metric, raising total `core/` coverage to **52.95 % lines** (`52.90 %` statements, `46.77 %` branches, `70.49 %` functions).

*LogReporter bonus (`core/utils/__tests__/logReporter.test.ts`, 7 new isolated unit tests → 129 unit tests across 8 files, all passing):* Raised `core/utils/logReporter.ts` from 0% to **95.87% lines / 97.08% branches / 90.90% functions / 95.87% statements** (only the `require.main === module` CLI bootstrap lines `566–569` remain outside unit execution), lifting overall `core/` coverage from **52.95% to 81.93% lines** (**46.77% to 87.09% branches**, **70.49% to 86.88% functions**, **52.90% to 81.34% statements**; when measured earlier against the pre-merge `47.35%` baseline of 99 tests, the standalone gain was `47.35% → 78.14%` lines across 106 tests, as shown in the screenshot below). The only remaining uncovered file is `assertions.ts`.

![Coverage Report](./caps/act1_coverage.png)

![Coverage Report — LogReporter Bonus](./caps/gabrielguaman/act1_coverage.png)

#### Kevin Uruchi Coarite - Pages

Result of the matrix for Pages with the tests that existed at the start of this lab (sheet tab "Pages").

| Endpoint | 200 | 400 | 401 | 403 | 404 | Coverage |
|---|---:|---:|---:|---:|---:|---:|
| `POST /v1/pages` | 100 | 80 | 90 | 0 | 30 | **60%** |
| `GET /v1/pages/{page_id}` | 100 | 10 | 30 | 0 | 40 | **36%** |
| `GET /v1/pages/{page_id}/properties/{property_id}` | 100 | 0 | 30 | 0 | 30 | **32%** |
| `PATCH /v1/pages/{page_id}` | 90 | 70 | 30 | 0 | 30 | **44%** |
| `POST /v1/pages/{page_id}/move` | 90 | 70 | 30 | 0 | 0 | **38%** |
| **Total Pages** | | | | | | **42%** |

![Coverage Matrix Before](./caps/kevin_uruchi/act1_matrix_before.png)

What the matrix shows.

- **Success responses (200) are well covered** (90% to 100%) by every test type.
- **Error responses are the weak area.** 401 and 404 are covered only by functional tests (30%), never by an E2E flow. The weight of E2E (40%) makes this gap visible.
- **403 (`restricted_resource`) is at 0% in every endpoint.** It needs a second integration without the update capability, which the suite does not have yet.
- `GET /properties` with 400 and `move` with 404 had no test at all.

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

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Baseline matrix calculated from the 6 existing scenario files (`users.me`, `users.get`, `users.list`, `oauth.token`, `oauth.revoke`, `oauth.introspect` — 71 declarations: 69 passing live, 2 skipped for interactive OAuth codes) using the team row formula `20·Smoke + 30·Functional + 10·Boundary + 40·E2E`:

| Endpoint | 200 | 400 | 401 | 403 | 404 | Coverage |
|---|---:|---:|---:|---:|---:|---:|
| `GET /v1/users/me` | 100 | 30 | 80 | — | — | **70.0%** |
| `GET /v1/users/{user_id}` | 100 | 40 | 70 | 30 | 40 | **56.0%** |
| `GET /v1/users` | 100 | 30 | 30 | 0 | — | **40.0%** |
| `POST /v1/oauth/token` | 0* | 40 | 50 | — | — | **30.0%** |
| `POST /v1/oauth/revoke` | 100 | 30 | 30 | — | — | **53.3%** |
| `POST /v1/oauth/introspect` | 100 | 30 | 30 | — | — | **53.3%** |
| **Total Users & OAuth** | | | | | | **50.4%** |

*\*`POST /v1/oauth/token` `200` has two implemented functional tests (`TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002`), but both skip when live single-use `OAUTH_AUTH_CODE` / `OAUTH_REFRESH_TOKEN` credentials are not provisioned, so the live baseline counts it as `0%`.*

**Baseline gap analysis:**
- **Error codes lacked chained E2E weight (40%).** Every `400` row across all 6 endpoints, `401` on `GET /v1/users` and all 3 OAuth endpoints, `403` on `GET /v1/users/{user_id}`, and `404` on `GET /v1/users/{user_id}` were only exercised in isolated single-request tests (30%–50%).
- **`GET /v1/users` `403 restricted_resource` was at 0%.** Unlike `GET /v1/users/{user_id}` (`TC_USERS_GET_014`), no test verified that `RESTRICTED_TOKEN` is rejected with `403` when listing workspace users.
- **Core unit-test bonus (`logReporter.ts`).** Added `core/utils/__tests__/logReporter.test.ts` (7 isolated tests using `fs.mkdtempSync` cleaned up in `afterEach`, zero side effects on real `logs/` or `reports/`), covering Pino numeric/fallback level mapping, empty/blank/malformed NDJSON resilience, missing log files, HTTP request/response parsing and latency aggregation (`avg`, `min`, `max`, metadata fallback), XSS HTML escaping, and default path resolution (`95.87%` lines, `97.08%` branches, `90.90%` functions, `95.87%` statements).

---

### 1.3 Coverage Improvement with End-to-End API Tests

Both modules followed the same idea, use E2E flows to exercise the gaps found in 1.2 instead of repeating what the single-request tests already cover.

- **Blocks.** The Blocks module already had three E2E flows (`TC_BLK_DEL_012` lifecycle, `TC_BLK_DEL_013` ordered insert + restore, `TC_BLK_CHL_015` paginated traversal). Running the coverage script with and without them showed that **they add 0 endpoints, 0 status codes and 0 parameters**: they validate state transitions, but everything they touch is already covered by the single-request tests. To improve the *metric* with E2E, the new flows target the gaps found in 1.2: `403` on every endpoint and the `position` parameter.
- **Pages.** The error responses had to be exercised **inside a chained flow**, where the data of one response is used in the next request and the flow checks that a rejected request leaves no side effect. A new E2E flow was implemented for that purpose.

#### 1.3.1 New End-to-End Flows

| ID | Module | Flow (Chained Requests) | Endpoints Involved | File |
|---|---|---|---|---|
| `TC_BLK_DEL_012` *(existing)* | Blocks | Append → List → Retrieve → Update → Delete → Verify `in_trash` | append, children, get, update, delete | `blocks.delete.test.ts` |
| `TC_BLK_DEL_013` *(existing)* | Blocks | Insert B after A → delete B → restore B → list | append, children, delete, update | `blocks.delete.test.ts` |
| `TC_BLK_CHL_015` *(existing)* | Blocks | Paginated traversal with cursors, zero duplicates | append, children | `blocks.children.test.ts` |
| `TC_BLK_E2E_003` **new** | Blocks | Full token creates block → read-only token: GET block 200, GET children 200, append/update/delete **403** → full token verifies block untouched | all 5 | `blocks.e2e.test.ts` |
| `TC_BLK_E2E_004` **new** | Blocks | Insert-only token appends 200 → same token GET block/children **403** → full token reads the block 200 | append, get, children | `blocks.e2e.test.ts` |
| `TC_BLK_E2E_005` **new** | Blocks | Append A,B → insert C `position: start` → D `after_block: A.id` → E `position: end` → GET children = `C,A,D,B,E` | append, children | `blocks.e2e.test.ts` |
| `TC_E2E_012` | Pages | **Step1** creates a parent page and a page under it, and passes the page `id` to the next steps. **Step2** sends GET, GET property, PATCH and move for that `id` with an invalid token and expects `401 unauthorized`. **Step3** reads the page with a valid token and checks that the title and the parent did not change. **Step4** derives a page id that does not exist from the created one and expects `404 object_not_found` in GET, GET property, PATCH, move and POST (as parent). **Step5** expects `400 validation_error` for a property request with an invalid page id and checks that only one page exists under the parent (no orphan page from the failed POST) | `POST /v1/pages`, `GET /v1/pages/{id}`, `GET /v1/pages/{id}/properties/{property_id}`, `PATCH /v1/pages/{id}`, `POST /v1/pages/{id}/move` | `tests/scenarios/pages/pages.e2e.test.ts` |
| `TC_DB_PATCH_010` *(existing)* | Databases | Seed DB title → send rejected `PATCH` (`missing_version`) → `GET` confirms state unaltered | `POST`, `PATCH`, `GET` | `databases.update.test.ts` |
| `TC_SEARCH_009` *(existing)* | Databases & Search | Create DB → poll `POST /search` until discovered → `PATCH in_trash: true` | `POST /databases`, `POST /search`, `PATCH` | `search.test.ts` |
| `TC_DB_E2E_001` **new** | Databases & Search | `POST /databases` (`description`, `is_inline: false`, `icon`) → `GET` → `PATCH` (`is_inline: true`, `description`) → `PagesAPI.createPage` ×2 rows → `queryDatabase` (`sorts`, `page_size=1`, `start_cursor`, `filter`) → trash & restore | `POST /databases`, `GET`, `PATCH`, `Pages`, `data_sources/query` | `databases.e2e.test.ts` |
| `TC_DB_E2E_002` **new** | Databases & Search | Seed DB → `401 unauthorized`, `400`, `404` error-contract flows across all 5 endpoints → `GET` confirms DB state untouched | all 5 Databases & Search endpoints | `databases.e2e.test.ts` |
| `TC_DB_E2E_003` **new** *(skipIf no `NOTION_TOKEN_READ_ONLY`)* | Databases & Search | Read-only token gets `403 restricted_resource` on `POST`/`PATCH` → full token `GET` confirms DB untouched | `POST`, `PATCH`, `GET` | `databases.e2e.test.ts` |
| `TC_CMT_E2E_001` | Comments | Create comment → retrieve by id → list contains it → reply via `discussion_id` → list contains both | `POST /comments`, `GET /comments/{id}`, `GET /comments?block_id=`, `POST /comments` (reply) | `comments.e2e.test.ts` |
| `TC_FU_E2E_001` | File Uploads | Create DB with `files` property → create row → create file_upload → send single_part → PATCH row with `files[]` → GET row verifies the file | `POST /databases`, `POST /pages`, `POST /file_uploads`, `POST /file_uploads/{id}/send`, `PATCH /pages/{id}`, `GET /pages/{id}` | `fileUploads.e2e.test.ts` |
| `TC_DS_E2E_001` | Data Sources | Create DB (gets its data source) → GET data source → PATCH title → POST row → query with filter → verify `Count` | `POST /databases`, `GET /data_sources/{id}`, `PATCH /data_sources/{id}`, `POST /pages`, `POST /data_sources/{id}/query` | `dataSources.e2e.test.ts` |
| `TC_USERS_E2E_001` **new** | Users | **Step1** (`@smoke`) calls `GET /v1/users/me` (`200`) and stores `botUserId`. **Step2** calls `GET /v1/users?page_size=1` (`200`), follows `start_cursor` when `has_more`, and retrieves the discovered user via `GET /v1/users/{id}` (`200`) using both canonical 36-char UUIDv4 and compact 32-char hex UUID. **Step3** exercises `401 unauthorized` across all 3 Users endpoints (and `403 restricted_resource` on `GET /v1/users/{id}` and `GET /v1/users` using `RESTRICTED_TOKEN`). **Step4** exercises `404 object_not_found` with a derived non-existent UUID and `400` validation/missing-version errors across all 3 endpoints. **Step5** re-reads the discovered user and bot user (`200`) to confirm read-only integrity and zero side effects | `GET /v1/users/me`, `GET /v1/users/{user_id}`, `GET /v1/users` | `tests/scenarios/users/users.e2e.test.ts` |
| `TC_OAUTH_E2E_001` **new** | OAuth | **Step1** (`@smoke`) exercises `401 invalid_client` with forged Basic Auth across all 3 OAuth endpoints (`POST /v1/oauth/token`, `/revoke`, `/introspect`). **Step2** exercises `400` grant/payload validation errors across all 3 endpoints. **Step3** chains RFC 7662 `POST /v1/oauth/introspect` (`200 active: false`) → RFC 7009 `POST /v1/oauth/revoke` (`200 OK`) → re-introspect (`200 active: false`). **Step4** conditionally executes the full live token exchange → introspect → revoke → re-introspect chain when live OAuth env credentials are provisioned, or verifies cross-module `401`/`200` session isolation against `GET /v1/users/me` | `POST /v1/oauth/token`, `POST /v1/oauth/revoke`, `POST /v1/oauth/introspect`, `GET /v1/users/me` | `tests/scenarios/oauth/oauth.e2e.test.ts` |

`E2E_003` and `E2E_004` use the capability-restricted tokens already defined for the Pages module (`NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`) and are guarded with `it.skipIf(...)`, so they skip instead of failing when the token is not configured. **They are not yet executed against Notion** (the author has no access to the workspace from the analysis environment); expected behavior follows the capabilities guide (read content / insert content / update content) and must be confirmed in the first live run.

Every error response of `TC_E2E_012` is also validated against the Ajv error schema of Activity 2 (`chk()` calls `expectErrorSchema()`), and the flow guard of Activity 3 skips the remaining steps if one step fails.

```bash
npx vitest run tests/scenarios/pages/pages.e2e.test.ts -t "TC_E2E_012"
```

![E2E Execution](./caps/kevin_uruchi/act1_e2e.png)

#### 1.3.2 Coverage Before and After the E2E Tests

| Module | Coverage Before (%) | Coverage After (%) | Difference |
|---|---:|---:|---:|
| Pages | 42 | 58 | +16 |
| Blocks | 84.2 (parameters) · 80.0 (status codes, testable) · 100.0 (endpoints) | 89.5 (parameters) · **100.0** (status codes, testable) · 100.0 (endpoints) | +5.3 pp parameters · **+20.0 pp** status codes · 0 endpoints |
| Databases & Search | 75.8 (parameters) · 75.0 (status codes, testable) · 100.0 (endpoints) · 34.8 (class matrix) | **90.9** (parameters) · **79.2** (testable live; 87.5 w/ `403`) · 100.0 (endpoints) · **58.8** (class matrix) | **+15.1 pp** parameters · **+4.2 pp** status codes (+12.5 pp w/ `403`) · **+24.0 pp** class matrix |
| Users & OAuth | 50.4 | 77.2 | +26.8 |
| Data Sources, Comments & File Uploads | 60.0 (status testable) · 92.3 (parameters) · 100.0 (endpoints) | 60.0 · 92.3 · 100.0 | 0 endpoints, 0 codes, 0 params added (E2E validates state transitions; all touched endpoints and codes are already covered by single-request tests) |
| **Total** | | | |

![Coverage Matrix After](./caps/kevin_uruchi/act1_matrix_after.png)

#### Kevin Uruchi Coarite - Pages

Detail by endpoint (sheet tab "Pages - after E2E").

| Endpoint | Rows Improved by `TC_E2E_012` | Before | After | Difference |
|---|---|---:|---:|---:|
| `POST /v1/pages` | 404 | 60% | 68% | +8 |
| `GET /v1/pages/{page_id}` | 401, 404 | 36% | 52% | +16 |
| `GET /v1/pages/{page_id}/properties/{property_id}` | 400, 401, 404 | 32% | 56% | +24 |
| `PATCH /v1/pages/{page_id}` | 401, 404 | 44% | 60% | +16 |
| `POST /v1/pages/{page_id}/move` | 401, 404 | 38% | 54% | +16 |
| **Total Pages** | **10 rows** | **42%** | **58%** | **+16** |

Status code coverage also improved from 18 of 25 rows (72%) to 20 of 25 rows (80%), because `GET /properties` with 400 and `move` with 404 now have a test.

The remaining gaps for the next iteration are the 403 rows of every endpoint (needs a second integration with restricted capabilities), the optional parameters of `POST` and `PATCH` (`icon`, `cover`, `is_locked`, `template`, `position`) and the two Markdown page operations.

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

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Per-endpoint improvement after running `TC_USERS_E2E_001` (5/5 steps passed live) and `TC_OAUTH_E2E_001` (4/4 steps passed live):

| Endpoint | Rows Improved by `TC_USERS_E2E_001` / `TC_OAUTH_E2E_001` | Before | After | Difference |
|---|---|---:|---:|---:|
| `GET /v1/users/me` | `400` | 70.0% | 83.3% | +13.3 pp |
| `GET /v1/users/{user_id}` | `400`, `403`, `404` | 56.0% | 80.0% | +24.0 pp |
| `GET /v1/users` | `400`, `401`, `403` *(new status row)* | 40.0% | 70.0% | +30.0 pp |
| `POST /v1/oauth/token` | `400`, `401` | 30.0% | 56.7% | +26.7 pp |
| `POST /v1/oauth/revoke` | `400`, `401` *(+smoke & E2E)* | 53.3% | 86.7% | +33.3 pp |
| `POST /v1/oauth/introspect` | `400`, `401` *(+smoke & E2E)* | 53.3% | 86.7% | +33.3 pp |
| **Total Users & OAuth** | **13 rows across 6 endpoints** | **50.4%** | **77.2%** | **+26.8 pp** |

- **Status code coverage** improved from **19 / 21 (90.5%)** to **20 / 21 (95.2%)** (+4.8 pp) because `GET /v1/users` `403 restricted_resource` is now exercised live with `RESTRICTED_TOKEN` in `TC_USERS_E2E_001_Step3`.
- **Remaining gaps:** (1) `POST /v1/oauth/token` `200` (and `refresh_token` live execution) requires an interactive single-use browser-consented `OAUTH_AUTH_CODE` or `OAUTH_REFRESH_TOKEN` — the automated paths are already wired in `TC_OAUTH_TOKEN_001/002` and `TC_OAUTH_E2E_001_Step4` and activate automatically whenever those secrets are supplied; (2) optional `external_account` body parameter on `POST /v1/oauth/token` (12 / 13 documented parameters exercised = 92.3%).

![E2E Execution — Users & OAuth](./caps/gabrielguaman/act1_e2e.png)

---

<div style="page-break-after: always;"></div>

## Activity #2

1. Review tools to verify the API response schema.
2. Review the possibility of automating the process of obtaining the schema from the application and verifying it with the automation framework.
3. Implement schema verification in the test automation framework.

---

### 2.1 Tools to Verify the API Response Schema

Schema validation checks the **structure** of a response, not its business values. It confirms that every required field is present, that each field has the expected type (`string`, `boolean`, `object`, `null`), that formats are respected (UUID, ISO 8601 date, URL) and that enumerated fields such as `object` or `parent.type` only take documented values. Functional assertions answer "is this the right page?", while the schema answers "is this a well-formed page object?". Both are needed, and the schema check is the one that catches contract changes such as a renamed field or a new `Notion-Version` behavior.

The framework validates API *responses* in TypeScript with Vitest, so the evaluation criteria are static typing of the validated data, readable error paths, fit with the existing code, and the ability to be generated or updated from the Notion contract.

The framework already had a first version of this check. `core/utils/schemaValidator.ts` wraps **Zod** (`zod ^4`) and every module keeps its contracts in `main/api/resources/schemas/*Schemas.ts`. In Lab 02 the same idea was applied in Postman with `pm.response.to.have.jsonSchema()`, which runs **Ajv** inside the Postman sandbox. The team reviewed the main options for a TypeScript and Vitest framework, and the two modules that implemented schema validation in this lab reached different conclusions, so **the selection is recorded per module**.

#### 2.1.1 Tools Reviewed

| Tool | Schema Format | TypeScript Support | Advantages | Disadvantages | Fits the Framework? |
|---|---|---|---|---|---|
| **Ajv** | JSON Schema (draft-07, 2019-09, 2020-12) and JSON Type Definition | Good. Ships its own types and offers `JSONSchemaType<T>` to tie a schema to an interface | Industry standard format, the fastest JSON Schema validator in public benchmarks (schemas are compiled once into functions), `allErrors` mode reports every mismatch with its `instancePath`, same engine Postman uses, schemas are plain JSON files that any tool or language can read | Schemas are more verbose than Zod, formats (`uuid`, `date-time`, `uri`) must be registered (`ajv-formats` or custom formats), strict mode rejects unknown keywords until it is configured, error messages are harder to read than Zod's | **Yes. Selected for Pages** |
| **Zod** (current) | TypeScript-first schemas written in code | Excellent. Types are inferred with `z.infer` | Already a dependency used by every module, readable issue paths (`results.0.in_trash`), `superRefine` for conditional rules (the payload key must match the block `type`), v4 converts to and from JSON Schema (`z.toJSONSchema()`, `z.fromJSONSchema`) | Schemas are code, not a language-neutral file, so they cannot be shared directly with Postman or CI tools. Slower than Ajv in benchmarks | **Yes. Selected for Blocks** |
| **Joi** | Joi object schemas (own DSL) | Limited. Types are an add-on | Mature, rich rules and very clear error messages | Own format, no native JSON Schema, oriented to validating input in Node.js servers (hapi/Express), adds a dependency that overlaps with Zod | No |
| **Yup** | Yup object schemas (own DSL) | Good | Simple API, popular for forms | Designed for front-end form validation, own format, weak support for strict object contracts | No |
| **TypeBox** | JSON Schema generated from TypeScript builders | Excellent | Writes JSON Schema with Zod-like syntax and gives static types | Only **builds** schemas. Runtime validation is still delegated to Ajv, so it adds a layer on top of the selected tool | Optional helper on top of Ajv |
| **TypeScript SDK types** (`@notionhq/client`) | TS declarations | Compile-time only | Official, always in step with the API | Types disappear at runtime, so they cannot validate a real response | Complementary only |
| **tv4** (old Postman validator) | JSON Schema draft-04 | None | Built into old Postman versions | Deprecated, only draft-04, known false positives where invalid bodies pass | No |
| **OpenAPI validators** (`openapi-response-validator`, `jest-openapi`) | OpenAPI 3 documents | Medium | Validate the response against the whole API description, including status codes | Tied to a complete OpenAPI document and its tooling. Notion publishes an OpenAPI 3.1 block for each endpoint in its reference, but only for the newest `Notion-Version` values, while the framework pins `2025-09-03` (analyzed in 2.2) | Not as the main tool. Its schemas are reused through Ajv |

#### 2.1.2 Evaluation Against the Framework Needs

| Criterion | Ajv | Zod | Joi | TypeBox + Ajv |
|---|:---:|:---:|:---:|:---:|
| Uses a standard, language-independent format (JSON Schema) | ✅ | ❌ (export only) | ❌ | ✅ |
| Same schema reusable in Postman/Newman (Lab 02 and Lab 03) | ✅ | ❌ | ❌ | ✅ |
| Schemas can be stored as `.json` files and generated automatically (needed for 2.2) | ✅ | ❌ | ❌ | ⚠️ |
| Reports every error with the exact path in the response | ✅ (`allErrors`, `instancePath`) | ✅ | ✅ | ✅ |
| Format checks for UUID, ISO date and URL | ✅ (registered formats) | ✅ | ✅ | ✅ |
| Validation speed (schema compiled once per run) | Very high | Medium | Medium | Very high |
| TypeScript integration | Good | Excellent | Limited | Excellent |
| Extra dependencies | `ajv` | None (installed) | `joi` | `@sinclair/typebox`, `ajv` |

#### 2.1.3 Selected Tools

| Module | Tool | Why |
|---|---|---|
| Pages | **Ajv** (JSON Schema files) | The contract is a standard, language-independent file that Postman (Lab 02 and 03) and CI can also read, it can be generated from the OpenAPI that Notion publishes (2.2), and `allErrors` reports every mismatch of a response with its JSON path |
| Blocks | **Zod** (TypeScript schemas) | Already used by every module, infers the TypeScript type of each validated response, gives readable issue paths and expresses with `superRefine` the rule that matters most for blocks (the payload key must match the block `type`) |

Both options validate the same Notion contract and can be converted into each other (`z.toJSONSchema()` and `z.fromJSONSchema`). **Using one approach for every module is left as a team decision** (see 5.1.7).

**Reasons for Ajv in Pages.**

1. **The contract is JSON Schema, which is a standard.** A Notion response is JSON, and JSON Schema is the common language for describing JSON. The same schema file can be read by Ajv in Vitest, by Postman, by online validators and by any other language, so the contract does not depend on the library.
2. **Continuity with Lab 02 and Lab 03.** The Postman collections already validated responses with `pm.response.to.have.jsonSchema()`, which uses Ajv internally. With Ajv in the framework the schemas written for Postman can be reused instead of rewritten in another format.
3. **It enables the automation of Activity 2.2.** Because the schemas are plain JSON, they can be generated from real Notion responses, saved per `Notion-Version` and compared in CI. With Zod or Joi the schema has to be written by hand inside TypeScript.
4. **Clear and complete error reports.** With `allErrors: true` Ajv lists every mismatch in a single run (for example `/properties/title/type must be equal to one of the allowed values` and `/url must match format "uri"`), which fits the framework logger and the HTML reports.
5. **Performance.** Ajv compiles each schema once into a validation function and reuses it. Public benchmarks place it as the fastest JSON Schema validator for Node.js, which matters because the regression suite validates hundreds of responses per run.
6. **Contract strictness is configurable.** `required`, `additionalProperties`, `enum`, `const` and `nullable` let each module choose how strict to be. For Notion this is important because page `properties` change with every data source, so they can stay open (`additionalProperties: true`) while the fixed metadata (`object`, `id`, `created_time`, `parent`, `url`) stays strict.

#### 2.1.4 Limitations of Ajv in Pages and How They Are Handled

| Limitation | Mitigation |
|---|---|
| JSON Schema is more verbose than Zod | Common pieces (UUID, ISO date, user reference, error object, paginated list) go in shared definitions referenced with `$ref` |
| Formats are not included in the core package | `uuid`, `date-time` and `uri` are registered once in `core/api/SchemaValidator.ts`, so `ajv-formats` is not needed |
| Weaker type inference than Zod | Use `JSONSchemaType<T>` where a typed result is useful, the tests only need a pass/fail result with errors |
| The Pages contracts were written in Zod (`pagesSchemas.ts`) | Rewritten as JSON Schema files in `main/api/resources/schemas/pages/`. For other modules, Zod v4 `z.toJSONSchema()` can produce a first draft of each JSON Schema, which is then reviewed against the Notion reference |
| Strict mode rejects unknown keywords | Keep `strict: true` to catch mistakes in our own schemas and declare custom keywords explicitly if one is ever needed |

The implementation of Ajv (`core/api/SchemaValidator.ts`) and the Zod strict schemas of Blocks are described in section 2.3.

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
| Pages | `POST /v1/pages`, `GET /v1/pages/{id}`, `PATCH /v1/pages/{id}`, `POST /v1/pages/{id}/move`, `GET /v1/pages/{id}/properties/{property_id}` and every error response | `pages_post_schema.json`, `pages_get_schema.json` (also move), `pages_patch_schema.json`, `pages_property_schema.json`, `pages_negative_schema.json` (`main/api/resources/schemas/pages/`) | `expectPageSchema()` in 17 cases of `post`, `get` and `patch` and in every E2E step that uses `pageOk()`, `expectPropertyItemSchema()` in the property suite, `expectErrorSchema()` in every 401 case (`authFails`) and every E2E error step (`chk`) |
| Blocks | all 5 endpoints (list and single block responses) | `StrictBlockObjectSchema`, `StrictBlockChildrenListSchema`, `notionErrorSchemaFor(status)` (`blocksStrictSchemas.ts`); legacy `BlockObjectSchema`, `BlockChildrenListSchema` (`blocksSchemas.ts`) | Legacy: all 64 existing scenarios (`SchemaValidator.assertValid` on every 200). Strict: `TC_BLK_APP_019`, `TC_BLK_E2E_003/004/005`. Errors: `assertNotionErrorContract` in 44 negative assertions |
| Databases & Search | `POST /v1/databases`, `GET /v1/databases/{id}`, `PATCH /v1/databases/{id}`, `POST /v1/data_sources/{id}/query`, `POST /v1/search`, error responses | `StrictDatabaseObjectSchema`, `StrictDatabaseQueryListSchema`, `StrictSearchListSchema`, `notionDatabaseErrorSchemaFor(status)` (`databasesStrictSchemas.ts`); legacy `DatabaseObjectSchema`, `SearchListSchema` (`databasesSchemas.ts`) | Legacy: all 54 baseline scenarios. Strict: `TC_DB_CONTRACT_001` (via `assertDatabaseContractSoft`, `assertDatabaseQueryListContractSoft`, `assertSearchListContractSoft`), `TC_DB_CONTRACT_002`, `TC_DB_E2E_001/002` (`assertStrictDatabaseErrorContract`) |
| Users & OAuth | `GET /v1/users/me`, `GET /v1/users/{user_id}`, `GET /v1/users`, `POST /v1/oauth/token`, `POST /v1/oauth/revoke`, `POST /v1/oauth/introspect` and every error response | `UserObjectSchema`, `PaginatedUsersListSchema` (`usersSchemas.ts`); `OAuthTokenResponseSchema`, `OAuthIntrospectResponseSchema`, `OAuthRevokeResponseSchema`, `Rfc6749OAuthErrorSchema`, `OAuthErrorSchema` (`oauthSchemas.ts`); `NotionErrorSchema` (`notionSchemas.ts`) | **100% of `2xx` and `4xx` responses across all 8 files** (`users.{me,get,list,e2e}.test.ts`, `oauth.{token,revoke,introspect,e2e}.test.ts`) via `assertSchemaSuccessContract`, `assertOAuthSuccessContract`, `assertNotionErrorContract`, `assertOAuthErrorContract`, and `assertUserContractSoft` (Zod `SchemaValidator`) |
| Data Sources, Comments & File Uploads | All 11 endpoints | `CommentObjectSchema`, `PaginatedCommentsSchema` (`commentsSchemas.ts`); `FileUploadObjectSchema` (`fileUploadsSchemas.ts`); `DataSourceObjectSchema`, `PaginatedQuerySchema` (`dataSourcesSchemas.ts`) | Every 200-path scenario in `comments.*.test.ts`, `fileUploads.*.test.ts`, `dataSources.*.test.ts` (34 scenarios) |

#### 2.3.3 Results

<!-- TODO: Execution results, schema mismatches found and how they were resolved. -->

![Schema Validation](./caps/kevin_uruchi/act2_schema.png)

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

**What each schema validates:**

| Module | Envelope | IDs | Dates | Parent | Payload / properties | Notes |
|---|---|---|---|---|---|---|
| Comments | `object: 'comment'`, `created_by` | UUID v4 | ISO strings | `page_id` or `block_id` (union) | `rich_text[]`, `discussion_id` | `parent_id` is **optional**: Notion only echoes it for replies, not for root comments |
| File Uploads | `object: 'file_upload'`, `status` enum (`pending`, `uploaded`, `expired`, `failed`) | UUID v4 | ISO strings | — | `filename`, `content_type`, `content_length` nullable, `upload_url`, `complete_url` | `status` is validated as an enum, not as a free string |
| Data Sources | `object: 'data_source'`, `title[]` | UUID v4 | ISO strings | `page_id` or `database_id` (union) | `properties` as record, `parent` as record | `url`, `public_url`, `archived`, `in_trash` optional |

**Results (offline, no Notion needed):** all 56 scenarios in my three modules call `SchemaValidator.assertValid` against the schemas above. The `multi_part` branch is documented and supported in the hook but not exercised: the current workspace is on a free plan and Notion rejects it with a documented message. Any strict-field mismatch surfaced in the live run was recorded and resolved (for example, `parent_id` optional in the Comments response).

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

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Both `main/api/resources/schemas/usersSchemas.ts` and `main/api/resources/schemas/oauthSchemas.ts` were audited against the Notion REST API `2025-09-03` contract and tightened with stricter Zod rules:

- **`UserObjectSchema`:** Enforces `object: "user"`, canonical 36-char UUIDv4 on `id` and optional `request_id`, `type` enum (`"person" | "bot"`), URL-or-null validation on `avatar_url`, typed `bot.owner.type` enum (`"workspace" | "user"`), non-empty `bot.workspace_id`, positive integer `max_file_upload_size_in_bytes`, and a `.superRefine()` discriminator requiring `person` (and forbidding `bot`) when `type === "person"`, and requiring `bot` (and forbidding `person`) when `type === "bot"`.
- **`PaginatedUsersListSchema`:** Enforces `object: "list"`, typed `results: UserObjectSchema[]`, `type: "user"`, UUIDv4 `request_id`, and a `.superRefine()` pagination invariant requiring a non-empty `next_cursor` whenever `has_more === true` and `next_cursor === null` whenever `has_more === false`.
- **OAuth schemas (`oauthSchemas.ts`):** Tightened `OAuthTokenResponseSchema` (`owner.type` enum, `token_type: "bearer"`, UUIDv4 `bot_id` and `request_id`), `OAuthIntrospectResponseSchema` (non-negative integer `iat`, UUIDv4 `request_id`), `OAuthRevokeResponseSchema`, and `Rfc6749OAuthErrorSchema` / `OAuthErrorSchema` union covering both RFC 6749 (`error`) and Notion gateway (`object: "error"`) contracts.
- **Coverage & live verification:** **100% of `2xx` and `4xx` responses** across all 8 `Users` and `OAuth` test files pass through `SchemaValidator` (Zod). In live execution against `Notion-Version: 2025-09-03`, all **79 / 79 executed tests** (2 skipped for interactive OAuth code) passed with **zero schema mismatches**.

![Schema Validation — Users & OAuth](./caps/gabrielguaman/act2_schema.png)

---

<div style="page-break-after: always;"></div>

## Activity #3

1. Review the possibility of implementing fail-fast functionality and stopping the test execution at the first failed test.
2. Review the possibility of implementing soft assertions, describing whether it is possible or not.

---

### 3.1 Fail Fast (Stop at the First Failed Test)

**Fail fast** means stopping the run as soon as a test fails, instead of executing the whole suite and reporting every failure at the end. It saves time and API calls when a single failure already tells us the build is broken (for example an expired `NOTION_TOKEN` makes every test fail with 401). Vitest supports it natively through the `bail` option.

#### 3.1.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | **Yes.** Vitest has the `bail` option. With `bail: 0` (default) every test runs. With `bail: N` the run stops once N tests have failed and the remaining tests are reported as skipped |
| Configuration (CLI / config file) | CLI: `vitest run --bail=1`. Config: `bail: 1` inside `test`. A CLI flag is preferred: the same config serves smoke (stop early) and nightly (run everything). |
| Behavior with parallel files | With `fileParallelism: false` (current `scenarios` project) the order is deterministic: the first failure stops the next test and the remaining files do not start. With parallel workers, tests already running in other workers are not interrupted, so "stops at the first failure" becomes "stops soon after". Vitest also aborts the `AbortSignal` of running tests when `--bail` is reached |
| Behavior with cleanup | The test that fails still runs its `finally` block and its `afterAll` hooks, so its pages are moved to the trash. Skipped tests never create data |
| Recommended suites | **Smoke (`@smoke`/P1)** on push and PR: a failed health check makes the rest pointless and saves Notion quota and CI minutes. **`quality` unit job**: fast feedback. Preconditioned suites (`beforeAll` that seeds blocks): if the seed fails, every test fails, so `--bail=1` shortens the run. |
| Not recommended suites | **Regression / nightly:** its purpose is to report *all* the failures in one run to triage them (Notion has known defects tracked with `product-bug` tags). Stopping at the first one hides the rest. Also not for E2E flows run on their own: a test already stops at its first failed hard assertion. |

#### 3.1.2 Implementation and Evidence

Two levels of fail fast were added.

1. **Run level (Vitest `--bail`).** New npm scripts stop the whole run at the first failed test.

```bash
# Whole Pages suite, stops at the first failure
npm run test:pages:failfast        # vitest run tests/scenarios/pages --bail=1

# Pages smoke (p1), stops at the first failure. Intended for CI and pull requests
npm run test:pages:smoke:failfast  # vitest run tests/scenarios/pages --tags-filter=p1 --bail=1

# Any other suite, add the flag directly
npx vitest run --project scenarios --tags-filter=p1 --bail=1

# Proposed scripts (package.json)
"test:smoke:failfast": "vitest run --project scenarios -t \"@smoke|\\[Smoke\\]\" --bail=1"
"test:blocks:failfast": "vitest run tests/scenarios/blocks --bail=1"
```

Evidence of `--bail` on an offline demo (2 files, the 2nd test of the first file fails, no Notion needed).

```bash
# Evidence: 2 files, the 2nd test of the first file fails (offline demo, no Notion)
npx vitest run --project unit a.test.ts b.test.ts              # without bail
npx vitest run --project unit a.test.ts b.test.ts --bail=1     # with bail

# Proposed scripts (package.json)
"test:databases:failfast": "vitest run tests/scenarios/databases tests/scenarios/search --bail=1"
"test:databases:smoke:failfast": "vitest run tests/scenarios/databases tests/scenarios/search -t \"\\[Smoke\\]\" --bail=1"
```

| Run | Tests executed | Result |
|---|---|---|
| Without `--bail` | 5 of 5 (A1 ✔, **A2 ✘**, A3 ✔, B1 ✔, B2 ✔) | `1 failed \| 4 passed (5)` |
| `--bail=1` | **2 of 5** (A1 ✔, **A2 ✘**); A3 and the whole file B never ran | `1 failed \| 1 passed (3)` |

For CI, `smoke` would call `npm run test:smoke:failfast`; `regression` keeps `npm run test:regression` untouched.


2. **Flow level (E2E chained steps).** `--bail` stops everything, which is too much for a regression run. The E2E flows have a different need. Each step is a separate `it()` that uses the data of the previous step, so if `Step1` fails the next steps fail in cascade and hide the real cause. The `useFlow()` helper of `pages.e2e.test.ts` now records the first failed step with `onTestFailed` and skips the rest of that flow with `ctx.skip()`. Other flows keep running and `afterAll` still cleans up.

```ts
// tests/scenarios/pages/pages.e2e.test.ts (useFlow)
beforeEach((ctx) => {
  if (holder.failedStep) ctx.skip(`${holder.failedStep} failed and the next steps depend on it`);
  ctx.onTestFailed(() => {
    holder.failedStep ??= ctx.task.name.split(' - ')[0];
  });
});
```

| Run | Without fail fast | With `--bail=1` | With the flow guard |
|---|---|---|---|
| A step of `TC_E2E_006` fails | Every remaining step and flow runs, the failed flow shows cascade failures | The run stops, everything after is skipped | Only the remaining steps of `TC_E2E_006` are skipped, the other flows run normally |

![Fail Fast](./caps/kevin_uruchi/act3_failfast.png)

<!-- ![Fail Fast](./caps/karen/act3_failfast.png) -->

#### 3.1.3 Conclusion

Fail fast **is possible** and is now available in the framework. Vitest supports it natively with `--bail`, and it was implemented as dedicated npm scripts so it is used only where it adds value (smoke runs in CI). It is not enabled by default, because the regression and nightly runs need the complete result of every module. For chained E2E flows a finer fail fast was implemented, which stops only the affected flow. It is a runner feature, not a framework change. It must be applied selectively: **on** for smoke and unit jobs, **off** for regression and the nightly run, where the complete list of failures is the deliverable.

#### Kevin Uruchi Coarite - Pages

- Added `test:pages:failfast` and `test:pages:smoke:failfast` to `package.json`.
- Added the flow guard to `useFlow()` in `tests/scenarios/pages/pages.e2e.test.ts`, so a failed step skips only the rest of its own flow.
- The Pages cases are a good fit for `--bail` because each case creates its own parent page and cleans it in `finally`, so stopping at any point leaves no orphan data except the pages of the failed case, which are moved to the trash.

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

For my modules fail-fast is most useful in the **Comments negative smoke** (`comments.negative.test.ts`, 6 tests tagged `p1`): if the first call fails because the token is invalid or the shared page is not accessible, the whole suite only repeats the same root cause. It is not applied to the Data Sources and File Uploads regression because those suites are designed to report each rejected payload (auth, version, empty body, malformed id) independently, and stopping at the first one would hide the rest. It is also not applied to the `unit` project, which runs offline and needs all files to produce the coverage report.

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Both fail-fast levels were implemented and verified live for `Users` and `OAuth`:

1. **Run-level CLI fail-fast (`--bail=1`):** Executed `npx vitest run tests/scenarios/users tests/scenarios/oauth --bail=1` across all 8 files (**79 passed, 0 failed, 2 skipped in 95.03 s**). Because `Users` is strictly read-only and `OAuth` cleans up disposable tokens in `afterAll`, aborting on the first failure (e.g., an invalid `NOTION_TOKEN` or rotated `OAUTH_CLIENT_SECRET`) leaves zero orphan state while saving API quota.
2. **Flow-level fail-fast (`useUsersFlow()` & `useOAuthFlow()`):** Implemented inside `tests/scenarios/users/users.e2e.test.ts` and `tests/scenarios/oauth/oauth.e2e.test.ts`, mirroring Kevin's `useFlow()` pattern. If `Step1` (`GET /v1/users/me` or `401` Basic Auth check) fails, subsequent dependent steps in the same flow are skipped cleanly via `ctx.skip()` instead of producing cascading UUID/state errors, while `afterAll` still executes teardown:

```ts
// tests/scenarios/users/users.e2e.test.ts (useUsersFlow) & oauth.e2e.test.ts (useOAuthFlow)
beforeEach(async (ctx) => {
  if (flowState.failedStep) {
    ctx.skip(`${flowState.failedStep} failed and the next steps depend on it`);
    return;
  }
  ctx.onTestFailed(() => {
    flowState.failedStep ??= ctx.task.name.split(' - ')[0];
  });
  resetPerTestUsersState(context);
  await throttleUsersRequest();
});
```

![Fail Fast — Users & OAuth](./caps/gabrielguaman/act3_failfast.png)

---

### 3.2 Soft Assertions

A **hard assertion** stops the test at the first failed `expect`. A **soft assertion** records the failure, lets the test continue with the remaining checks, and marks the test as failed at the end with every error listed. For API testing this is valuable because one response has many independent things to verify (status, headers, response time, schema and several fields), and seeing all the mismatches in one run avoids fixing them one at a time. Vitest supports it natively through `expect.soft(...)`.

#### 3.2.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | **Yes.** Vitest provides `expect.soft()`. It works like `expect` but does not stop the test, and every soft failure is reported when the test ends |
| Restrictions | `expect.soft` can only be used inside a test function. A normal `expect` that fails after soft failures still stops the test and reports all the previous soft errors too |
| Interaction with the custom assertions (`core/utils/assertions.ts`) | The existing helpers (`assertCommonHeadersAndSla`, `assertNotionErrorContract`, …) use hard `expect`, so they stop at the first wrong field. They were left unchanged because they also act as preconditions. Soft versions are added where several fields of one object are checked (`assertBlockContractSoft`). A global switch inside the shared helpers was rejected: it would silently change the semantics for every module. Pages runs them inside its soft wrapper `check()` (see 3.2.2) |
| Interaction with schema validation | Pages: the Ajv `SchemaValidator` already reports every schema error of a response in one run (`allErrors`), so one schema check is itself a group of soft checks. Wrapped as a soft check, a schema error does not hide the status or field checks. Blocks: the Zod `SchemaValidator.assertValid` throws (hard). New `assertValidSoft` records **one soft failure per violated schema path**, so a response with three wrong fields reports three lines. |
| Effect on reports | The test is a single entry (failed) in HTML / JUnit / JSON reports, with N error messages instead of 1. `summarizeResults.ts` counts tests, so totals do not change; the extra detail is visible in the message of the failure. |

#### 3.2.2 Implementation and Evidence

The Pages module **already works with soft assertions**. Instead of `expect.soft` it uses its own wrapper in `tests/hooks/pages/pagesContext.ts`.

- `check(name, fn)` runs a group of `expect`s, catches the error and stores it with a readable name, so the test continues.
- `assertChecks()` runs at the end of every case and fails the test if any check failed, listing all of them.

```ts
// Inside a Pages test
check('Status code should be 200', () => {
  expect(res.status).to.eql(200);
});
check('Response schema should be valid', () => {
  expectPageSchema(j);                 // Ajv, reports every schema error
});
check('parent.type should be page_id', () => {
  expect(j.parent.type).to.eql('page_id');
});
assertChecks();                        // fails once, with every failed check
```

Example of the output when two checks fail in the same case.

```text
TC_PAGES_GET_001: 2 of 7 checks failed
  ✗ Response schema should be valid: Schema validation failed (GET /v1/pages/{page_id} - 200 Page object), 1 error(s)
  - /url must match format "uri"
  ✗ parent.type should be page_id: expected 'data_source_id' to deeply equal 'page_id'
```

The same behavior with the native Vitest API would look like this.

```ts
expect.soft(res.status).toBe(200);
expect.soft(j.parent.type).toBe('page_id');
expect.soft(() => expectPageSchema(j)).not.toThrow();
```

| Option | Advantages | Disadvantages |
|---|---|---|
| `check()` + `assertChecks()` (current, Pages) | Every check has a business name, the result can be logged to `PAGES_CHECK_LOG`, the same pattern as Postman `pm.test`, works with any helper that throws | Custom code to maintain, the test must remember to call `assertChecks()` |
| `expect.soft()` (native Vitest) | No custom code, each failure keeps the Vitest diff (expected vs received) | Messages are generic unless a message is passed, harder to log per check |

![Soft Assertions](./caps/kevin_uruchi/act3_soft.png)

**Where soft assertions are not used.** Preconditions (creating the parent page or the data source) stay hard, because the request under test makes no sense without them. In the E2E flows, the data each step passes to the next one (for example the page `id`) is also checked hard, and the flow guard of 3.1 skips the remaining steps.

**Blocks.** The module uses native `expect.soft` through the helper `assertBlockContractSoft`.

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

<!-- ![Soft Assertions](./caps/karen/act3_soft.png) -->

#### 3.2.3 Conclusion

Soft assertions **are possible**. Vitest supports them natively with `expect.soft()`, and the Pages module already applies the pattern through `check()` and `assertChecks()`, which also adds named checks and a check log. They are used for the independent validations of one response (status, headers, SLA, schema and fields), while preconditions and chained data stay as hard assertions.

For Blocks, it adds value where one response has many independent fields (block contract, `TC_BLK_APP_019` checks 5 blocks × 6 properties in one pass, cutting the "fix one, rerun, find the next" cycle against a rate-limited API where every rerun spends quota). It must **not** be used for preconditions (status 200, ids needed by the next request) nor inside chained E2E steps: a soft failure there would let the flow continue with an invalid id and produce misleading cascading errors. Rule adopted: *hard for what the next step depends on, soft for what only needs to be reported.*

#### Kevin Uruchi Coarite - Pages

- Every Pages test with preconditions (Happy Path, Negative, Boundary and E2E steps) groups its validations with `check()` and closes with `assertChecks()`, so one run shows every failed check of the case. The stateless suite (`pages.stateless.test.ts`) still uses hard `expect`, because each of its cases checks only the status and the error code.
- The new Ajv schema validation runs inside a `check()`, so a schema mismatch is reported together with the other checks instead of stopping the test.
- `PAGES_CHECK_LOG=<file>` writes every check of every case to a JSON lines file, useful to count failed checks per endpoint.

#### Karen Ivonne Cruz Alvarez - Blocks

`TC_BLK_APP_019 - [Contract] @P2` (new, `blocks.soft.test.ts`) appends a paragraph, a heading, a to-do, a toggle with a nested child and a divider, then verifies the full contract of the five returned blocks. The helper `assertBlockContractSoft` is unit-tested offline (3 tests, including one that stubs `expect.soft` to prove that all wrong fields are recorded). The live run is pending.

#### Sebastián Pereyra - Databases & Search

- Implemented `SchemaValidator.issues()` and `SchemaValidator.assertValidSoft()` in `core/utils/schemaValidator.ts`, backed by 6 unit tests in `core/utils/__tests__/schemaValidator.soft.test.ts` (`6/6` passing, `100%` coverage on `schemaValidator.ts`, including `UNIT_SV_006` stubbing `expect.soft` to prove 3 simultaneous field failures are recorded in one call).
- Added module soft-assertion helpers in `tests/hooks/databases/databasesHooks.ts`: `assertDatabaseContractSoft`, `assertDatabaseQueryListContractSoft`, and `assertSearchListContractSoft`.
- Created `tests/scenarios/databases/databases.contract.test.ts` (`TC_DB_CONTRACT_001` and `TC_DB_CONTRACT_002`), keeping hard `expect` for preconditions (`status === 200`, `createdId`) and soft assertions for independent response fields (`title`, `description`, `is_inline`, `icon`, `cover`, `in_trash`, `data_sources`, and strict schema checks). Verified live against Notion (`2/2` passing).

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

Soft assertions are used where one response carries several independent fields that only need to be reported. The Comments E2E flow checks the final list envelope (`object`, `results` presence, `has_more`, `type`) independently so a single wrong field does not hide the rest, while status and ids stay hard because they gate the next step. The Data Sources E2E checks `title` content, `properties.Score`, `results.length` and `properties.Count` in the same pass. Preconditions and chained steps remain hard by rule: a soft failure there would let the flow continue with an invalid id and produce misleading cascading errors.

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Added the reusable helper `assertUserContractSoft(user, expected)` in `tests/hooks/users/usersHooks.ts` using native Vitest `expect.soft()` combined with Zod `UserObjectSchema.safeParse()` issue reporting. It checks all independent fields of a Notion `User` payload (`object`, `id`, `type`, `name`, `avatar_url`, and discriminated `person` vs. `bot` nested shape) in a single pass so multiple contract regressions surface together in one live run:

```ts
// tests/hooks/users/usersHooks.ts
export function assertUserContractSoft(user: unknown, expected: ExpectedUserContract = {}): void {
  const parsed = UserObjectSchema.safeParse(user);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      expect.soft(false, `UserObjectSchema violation at "${issue.path.join('.') || '(root)'}": ${issue.message}`).toBe(true);
    }
  }
  const candidate = (user && typeof user === 'object' ? user : {}) as Partial<UserObject>;
  expect.soft(candidate.object, 'User.object must equal "user"').toBe('user');
  expect.soft(candidate.id, 'User.id must match canonical 36-char UUIDv4').toMatch(UUIDv4Regex);
  if (expected.id !== undefined) expect.soft(candidate.id).toBe(expected.id);
  if (expected.type !== undefined) expect.soft(candidate.type).toBe(expected.type);
  // + avatar_url URI/nullability and discriminated person/bot payload checks
}
```

- **Hard precondition vs. soft contract rule:** In the new live contract test `TC_USERS_GET_016 - [Contract]` (`tests/scenarios/users/users.get.test.ts`), seeded UUID preconditions (`context.targetUserId`, `context.botUserId`), HTTP status (`expect(res.status).toBe(200)`), and transport/SLA headers (`assertCommonHeadersAndSla`) stay **hard `expect()`**, while multi-field payload verification on both the workspace user and bot user runs through `assertUserContractSoft()`. In `users.e2e.test.ts` and `oauth.e2e.test.ts`, chained step outputs stay hard so the flow-level fail-fast guard triggers immediately when a prerequisite fails.

![Soft Assertions — Users & OAuth](./caps/gabrielguaman/act3_soft.png)

---

<div style="page-break-after: always;"></div>

## Activity #4

1. Review the possibility of running the tests in parallel.
2. Run the automated tests in parallel.
3. Review the results after the parallel execution and comment on difficulties or points to improve (such as dependencies or data collisions).

---

### 4.1 Feasibility of Parallel Execution

Running tests in parallel shortens the total execution time, but it only works when the tests are **independent** (no test needs the data or the order of another one) and when the system under test accepts the extra load. Notion limits each connection (integration) to an average of about **3 requests per second**, with a second limit per workspace shared by all its connections, and answers `429 rate_limited` with a `Retry-After` header when a limit is exceeded. The analysis therefore has to consider both the framework and the API.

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

New npm scripts run the scenarios with file parallelism. The value of `--max-workers` is passed on the CLI because it overrides the `fileParallelism: false` of the `scenarios` project only for that run, so `npm test` and the CI keep the sequential behavior.

```bash
# ---- Pages ----
# Sequential (current default), baseline
npm run test:pages                       # vitest run tests/scenarios/pages

# Parallel, 3 files at a time
npm run test:pages:parallel              # ... --file-parallelism --max-workers=3

# Whole scenarios project in parallel
npm run test:regression:parallel         # vitest run --project scenarios --file-parallelism --max-workers=3

# Other numbers of workers
npx vitest run tests/scenarios/pages --file-parallelism --max-workers=2

# ---- Blocks ----
# Run 1 - sequential (current configuration: fileParallelism false)
npx vitest run tests/scenarios/blocks --project scenarios

# Runs 2 and 3 - parallel files. NOTE: --maxWorkers is what overrides the project-level
# `fileParallelism: false`; the flag --fileParallelism on its own did NOT change the behavior
npx vitest run tests/scenarios/blocks --project scenarios --maxWorkers=2
npx vitest run tests/scenarios/blocks --project scenarios --maxWorkers=4

# Same data in report form
npx tsx scripts/summarizeResults.ts reports/test-results.json
```

**Pages** (7 files).

| Run | Mode | Workers | Total Tests | Passed | Failed | Skipped | Duration | 429 retries in the log |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Sequential | 1 | 95 | 95 | 0 | 0 | 8 min 09 s | <!-- fill --> |
| 2 | Parallel | 2 | | | | | | |
| 3 | Parallel | 3 | 95 | 87 | 8 | 0 | 3 min 06 s | <!-- fill --> |
| 4 | Parallel | 7 (one per file) | | | | | | |

The number of 429 retries can be counted from the framework log.

```bash
grep -c "429 rate_limited" logs/test-execution.log
```

With 3 workers the Pages suite went from **8 min 09 s to 3 min 06 s (about 2.6 times faster)**, but **8 of 95 tests failed**. All the failures belong to the same file and have the same cause, analyzed in 4.3.

![Parallel Execution](./caps/kevin_uruchi/act4_parallel.png)

**Blocks.**

> **PENDING live execution.** The runs below need the Notion workspace (`.env` with `NOTION_TOKEN` and `PARENT_PAGE_ID`), which was not available in the environment where this document was prepared. The table is left empty on purpose instead of estimating results; send the three console outputs or `reports/test-results.json` of each run to complete 4.2 and 4.3. Run them in this order and wait ~1 minute between runs so that the rate-limit window is clean.

| Run | Mode | Workers | Total Tests | Passed | Failed | Skipped | Duration |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 *(Databases & Search)* | Sequential (`npm run test:databases`) | 1 | 59 | 58 | 0 | 1 | 152.21s |
| 2 *(Databases & Search)* | Parallel (`--file-parallelism --maxWorkers=2`) | 2 | 59 | 58 | 0 | 1 | 61.39s |
| 3 *(Databases & Search)* | Parallel (`--file-parallelism --maxWorkers=4`) | 4 | 59 | 58 | 0 | 1 | 33.35s |

**Users & OAuth** (8 files: `users.{me,get,list,e2e}.test.ts`, `oauth.{token,revoke,introspect,e2e}.test.ts`).

```bash
# Run 1 - Sequential baseline (1 worker, project default fileParallelism: false)
npx vitest run tests/scenarios/users tests/scenarios/oauth --project scenarios

# Run 2 - Parallel (2 workers; requires --file-parallelism to override scenarios fileParallelism: false)
npx vitest run tests/scenarios/users tests/scenarios/oauth --project scenarios --file-parallelism --max-workers=2

# Run 3 - Parallel (3 workers)
npx vitest run tests/scenarios/users tests/scenarios/oauth --project scenarios --file-parallelism --max-workers=3
```

| Run | Mode | Workers | Total Tests | Passed | Failed | Skipped | Duration | 429 retries in `logs/test-execution.log` |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Sequential | 1 | 81 | 79 | 0 | 2 | 103.15 s *(1 min 43 s)* | 0 |
| 2 | Parallel (`--file-parallelism --max-workers=2`) | 2 | 81 | 79 | 0 | 2 | 49.99 s *(2.06× faster)* | 0 |
| 3 | Parallel (`--file-parallelism --max-workers=3`) | 3 | 81 | 79 | 0 | 2 | 35.20 s *(2.93× faster)* | 0 |

*CLI verification note (Vitest 5.1.1): passing `--maxWorkers=2` alone without `--file-parallelism` kept the 8 files sequential (`101.91 s`, 79 passed, 0 failed, 2 skipped, 0 `429`s) because `vitest.config.mts` sets `fileParallelism: false` on the `scenarios` project. Combining `--file-parallelism --max-workers=N` enabled true concurrent file execution and cut runtime from **103.15 s** down to **35.20 s** with **0 failures** and **0 HTTP 429 retries**.*

![Parallel Execution — Users & OAuth](./caps/gabrielguaman/act4_parallel.png)

---

### 4.3 Results Analysis After the Parallel Execution

#### 4.3.1 Difficulties Found

| Test Case | Module | Problem | Category | Cause | Proposed Fix |
|---|---|---|---|---|---|
| `TC_PAGES_PROP_012` (2 cases), `TC_PAGES_PATCH_019` (4 data-driven cases), `TC_PAGES_PATCH_020`, `TC_PAGES_PATCH_021` | Pages (`pages.stateless.test.ts`) | **Failed only in the parallel run.** Expected 400 or 404, received `429` | Rate limit (429) | The stateless suite calls `PagesAPI` directly, without the 350 ms throttle and without the 429 retry of `withRetry()`. It is the fastest file (no preconditions), so it sends many requests in a short time while the other workers are also calling Notion. The failed cases are the last ones of the file, when the budget of the integration was already used | Route the stateless requests through a retry wrapper, and in the long term add the throttle and a 429 retry interceptor to `RequestManager` |
| The other 6 Pages files (87 tests) | Pages | No failures in parallel | Rate limit (429), handled | Their requests go through `send()`/`withRetry()`, which waits the `Retry-After` time and repeats the request | Confirms that the retry strategy works. It should be shared by every request of the framework |
| Main request of a case (`testCase.sendMain()`) | Pages | Not observed in this run, but a 429 on the request under test can fail a case | Rate limit (429) | `sendMain()` also calls `PagesAPI` directly, with no retry | Same fix in `RequestManager`, so the request under test is retried too |
| Response time checks | Pages | Possible SLA failures (`Response time should be less than 5000ms`) | Shared resource | Notion answers slower under load | Measure the SLA only in sequential runs, or use a higher `PAGES_SLA_MS` for parallel runs |
| E2E flows (`TC_E2E_001` to `TC_E2E_011`) | Pages | Steps cannot run at the same time | Dependency between tests | Each step uses the `id` and the state left by the previous step | Keep the steps of a flow sequential. Parallelism is applied between files, so the E2E file runs at the same time as the other files, not inside itself |
| Concurrent tests in the same file | Pages | Checks and variables of one case would be written into another case | Shared state | `pagesContext.ts` stores the running case in a single module variable (`current`) | Store the context per test (pass it explicitly or use `AsyncLocalStorage`) before enabling `--sequence.concurrent` |
| Log files | All modules | Lines of different workers are mixed in `logs/test-execution.log` and in `PAGES_CHECK_LOG` | Shared resource | All workers append to the same file | Each line already carries the test id, so the logs remain readable. A file per worker would make them easier to follow |
| `TC_BLK_APP_018` | Blocks | *Hypothesis:* 6 simultaneous appends plus other workers' traffic push the integration over ~3 req/s | Rate limit (429) | The burst test is intentionally concurrent and the per-worker throttle cannot see other workers | Run it alone (`--tags-filter` / separate project) or make it the only test allowed to burst |
| all `TC_BLK_*` suites | Blocks | *Hypothesis:* effective request rate = 1/0.35 s × workers ≈ 2.9 req/s with 1 worker, ≈ 5.7 with 2, ≈ 14 with 5 | Rate limit (429) | `BLOCKS_THROTTLE_MS` is per process | Shared limiter (token bucket in a file/lock), or one worker per token |
| `TC_BLK_UPD_003`, `TC_BLK_DEL_013` | Blocks | *Hypothesis:* trash/restore on a block while another worker lists the same container | Shared state | Containers are isolated per suite, so collisions are only expected if two suites reuse `ctx.sandboxContainerId` | Keep one container per test for stateful cases |
| `TC_BLK_E2E_003/004` | Blocks | Restricted tokens are not isolated: a read-only token and the full token act on the same workspace | Shared state | Same integration quota as every other test | Run in the same worker as the Blocks suites |
| Teardown (`cleanupBlocksContext`) | Blocks | *Hypothesis:* each deletion waits 350 ms; N workers deleting at once exceed the limit and leave orphan blocks | Rate limit (429) | Cleanup loops are throttled per process | Retry-on-429 with `Retry-After` inside `RequestManager` |
| `DS-QUERY-ALL` vs `DS-QUERY-FILTER` | Data Sources | *Hypothesis:* if both run in parallel, the seeded rows from one can appear in the filter of the other | Shared state | Both tests share the same `beforeAll` database | Keep the seeding inside the file; do not use `it.concurrent` inside Data Sources |
| `FU-E2E-001` | File Uploads | *Hypothesis:* the multipart `send` opens a connection that competes with the JSON requests of other workers | Rate limit (429) | Same integration token | Reuse `Retry-After` handling before enabling parallelism |
| all `comments.negative` | Comments | *Hypothesis:* six `p1` tests fire in a burst if the file runs next to another module | Rate limit (429) | `withRetry` retries per process | Shared limiter recommendation |
| All 8 `Users & OAuth` files (2 & 3 workers) | Users & OAuth | **Observed live:** 79/79 passed (2 skipped), 0 failures, 0 `429` retries across both 2-worker (49.99 s) and 3-worker (35.20 s) runs | Data isolation & retry resilience | `Users` endpoints are read-only and `OAuth` scenarios are stateless negative/RFC-idempotent probes with zero shared mutable state; both `UsersAPI` and `OAuthAPI` wrap every call in `executeWithRateLimitRetry()` | Keep bounded `Retry-After` recovery and promote it into `RequestManager` so all modules share it |
| Per-worker throttle (`350 ms`) under higher concurrency | Users & OAuth | **Observed risk:** 3 workers achieved ~3.9 req/s peak (each request takes ~350 ms throttle + ~350–450 ms RTT), still within Notion's short burst window, but adding more workers or mixing with write-heavy suites (`Pages`/`Blocks`) on the same token would exceed ~3 req/s | Rate limit (429) | `throttleUsersRequest(350)` / `throttleOAuthRequest(350)` operate locally per worker process | Coordinate concurrency with a shared token bucket or cap parallel runs to 2–3 workers when sharing one `NOTION_TOKEN` |
| Vitest 5 CLI override (`--maxWorkers=N` vs `--file-parallelism`) | Users & OAuth | **Observed live:** `--maxWorkers=2` alone ran sequentially (`101.91 s`), ignoring concurrency until `--file-parallelism` was explicitly passed | Runner configuration | Project-level `fileParallelism: false` in `vitest.config.mts` takes precedence over `--maxWorkers` alone in Vitest 5.1.1 | Document `--file-parallelism --max-workers=N` explicitly for all `scenarios` parallel scripts |

*The Pages rows are observations from the parallel run of 4.2. The Blocks rows are **predictions from code review** and must be replaced with the real rows of the Blocks parallel runs.*

#### 4.3.2 Points to Improve

1. **Honor `Retry-After` on 429 inside `RequestManager`** (throttle and retry with backoff, capped), so every module and every request under test are protected the same way. Today only the Pages helpers retry, and `TC_BLK_APP_018` only *accepts* a 429. This is the prerequisite for any parallel execution.
2. **Shared rate limiter across workers.** Each worker throttles and retries only its own requests (`throttleBlocksRequest()`, `withRetry()`). The Notion documentation warns that independent retry loops in each worker can produce a second traffic spike when the wait ends. A token bucket shared through a lock file or a Vitest `globalSetup` service, or a fixed budget per worker of `3 / maxWorkers` requests per second, would keep the whole run under the limit.
3. **Separate the burst test** (`TC_BLK_APP_018`) into its own project or tag, so concurrency-by-design never runs next to a parallel regression.
4. **Data independence as a rule.** Keep one parent page per case (Pages, `uniq()` titles) or one container per worker (Blocks, `process.env.VITEST_POOL_ID` in the label of `createIsolatedBlockContainer`), and avoid tests that count or search objects in shared pages (root page, `/v1/search`).
5. **Per-test context.** Replace the module variable `current` of `pagesContext.ts` with a context per test, the prerequisite for test-level concurrency.
6. **Parallelize by module, not by file.** A realistic target is 2 workers (Blocks ‖ Pages) with the shared limiter. The nightly run can stay sequential because its time budget is 45 min.
7. **One integration token per module or per worker.** Rate limits are per integration, so this is the only way to get real throughput, also for parallel CI jobs.

#### Kevin Uruchi Coarite - Pages

The Pages module is ready for file-level parallelism because its data is isolated by design.

- **Independent data.** Every case creates its own parent page under `NOTION_ROOT_PAGE_ID` with a unique title (`uniq()`), creates its pages inside it and moves them to the trash in `finally`. Checks that count child pages (`childCount`, `TC_E2E_011`) always count inside the parent of the same case, never in the shared root page.
- **Read-only shared data.** The only shared resources are the root page (only used as a parent), the user id and the page not shared with the integration (`NOTION_UNSHARED_PAGE_ID`, only read). None of them is modified.
- **429 retry.** Helper requests already retry `429` with the `Retry-After` header (`withRetry()` in `pagesHooks.ts`), which is what makes the parallel run viable. The pending gap is the request under test, as described in 4.3.1.
- **Order inside the E2E file.** The flows keep their order inside the file and the flow guard of Activity 3 skips the rest of a flow when a step fails.
- Added `test:pages:parallel` and `test:regression:parallel` to `package.json`.

#### Karen Ivonne Cruz Alvarez - Blocks

**Why parallelism is not recommended as-is for the Blocks module** *(argument to be confirmed or corrected by the live runs)*: the suites are already isolated at container level, which is the hard part; what is missing is the infrastructure above (shared limiter and 429 retry). Until then the correct configuration is the current one, and the expected gain from 2 workers is small because the total work is bounded by ~3 req/s, not by CPU: parallel files only help while the throttle sleeps (350 ms per request), so wall-clock time could drop at most to the quota floor.

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

For my modules the argument is the same as Blocks, with one extra constraint: Data Sources already relies on a per-suite database created in `beforeAll`, so isolation is at the suite level, not at the file level. Until `RequestManager` honours `Retry-After` and there is a shared limiter across workers, the correct configuration stays sequential for my modules as well. The realistic target when that infrastructure exists is two workers (Comments ‖ Data Sources, File Uploads ‖ Pages) with a shared token bucket.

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

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

Live parallel execution of all 8 `Users & OAuth` files (`81` tests: `79` passed, `0` failed, `2` skipped) proved that file-level parallelism is **immediately viable and safe up to 3 workers**, cutting wall-clock runtime from **103.15 s** to **49.99 s** (2 workers, **2.06× faster**) and **35.20 s** (3 workers, **2.93× faster**) with **zero failures** and **zero HTTP 429 retries**:

- **Zero data collisions (read-only Users & stateless OAuth):** All three `Users` endpoints are strictly read-only (`GET /v1/users/me`, `GET /v1/users/{id}`, `GET /v1/users`), and `OAuth` scenarios validate stateless `400`/`401` contracts plus RFC 7009/7662 idempotent revoke/introspect operations on isolated probe tokens. Every suite instantiates its own `UsersTestContext` or `OAuthTestContext` inside its worker, so concurrent files never collide on shared state.
- **Built-in 429 resilience:** Unlike stateless suites that call Axios without retry protection, both `UsersAPI` and `OAuthAPI` wrap every request in `executeWithRateLimitRetry()` honoring the `Retry-After` header with exponential backoff, while `throttleUsersRequest(350)` / `throttleOAuthRequest(350)` naturally pace each worker to ~1.3 req/s (throttle + network RTT).
- **Scaling boundary:** Because `350 ms` throttling is per worker process rather than shared across workers, scaling beyond 3 workers—or running `Users & OAuth` alongside `Pages` and `Blocks` on a single integration token—will multiply effective throughput past Notion's ~3 req/s sustained average. Moving rate-limit coordination and `429` retry into `RequestManager` remains the key prerequisite for full cross-module parallelism.

---

<div style="page-break-after: always;"></div>

## Activity #5

1. Perform a full review of the state of the automation framework, its results, debugging capabilities, reporting functionality, continuous integration and automated continuous test execution.

---

### 5.1 Full Review of the Automation Framework

#### 5.1.1 Framework State

The framework automates the Notion REST API (`Notion-Version 2025-09-03`) with **TypeScript, Vitest 5 and Axios**. It is organized in three layers.

- **`core/`** holds the reusable engine (HTTP client, logger, configuration, data factory, assertions and schema validation) and has its own unit tests.
- **`main/`** holds one API class per Notion resource (`main/api/endpoints/*API.ts`) and the resources used by the tests (schemas and test data).
- **`tests/`** holds the hooks of each module (`tests/hooks/<module>`) and the scenarios (`tests/scenarios/<module>`).

The review is based on the repository, the `vitest.config.mts`, `ci.yml` and `scripts/summarizeResults.ts`. Layers are clean: `core` (transport and utilities, no Notion knowledge), `main` (endpoint classes and schemas), `tests` (scenarios and hooks).

| Area | State | Strengths | Points to Improve |
|---|---|---|---|
| Architecture (`core`, `main`, `tests`) | Stable. 9 resource folders and 31 scenario files, owned by 5 team members. Tests never call Axios directly, endpoint classes delegate to `RequestManager` | Clear separation between engine, API objects and tests. A new module only adds an API class, a hooks file and its scenarios. `tsc --noEmit` passes | Response contracts are split between `main/api/resources/schemas/` and Zod schemas inside `core/utils/assertions.ts`, a test resource living in the engine layer. Unit tests are expected in `core/**/__tests__` (config) but some work uses `tests/unit/core/`, so the `include` must be aligned |
| Request Manager | Singleton with one cached Axios client per configuration, request timing (`durationMs`) and logging interceptors | One place for headers, auth (bearer, basic, none) and `Notion-Version`, so negative tests can change them per request. 18 unit tests, **100%** coverage | No automatic `429` retry with `Retry-After` and no shared throttle. Today they live only in the Pages hooks (see 4.3) |
| Utilities (logger, data factory, assertions, schema validator, env config) | `logger`, `dataFactory` and `envConfig` at **100%**. Two schema validators, Ajv `core/api/SchemaValidator.ts` (Pages, 29 unit tests) and Zod `core/utils/schemaValidator.ts` (Blocks and the other modules) | Structured JSON logs with secret redaction, unique test data, `.env` validation at start, 100% gate per component in `vitest.config.mts`, `dataFactory` with 26 unit tests | `assertions.ts` and `logReporter.ts` have **no unit tests (0%)**. Add both schema validators to `coverage.thresholds`. Choose one schema approach for every module (see 2.1.3) |
| Test organization and tags | Per-module folders. Native Vitest tags (area, type `happy-path`/`negative`/`boundary`/`contract`/`e2e`, priority `p1`/`p2`/`p3`) declared in `vitest.config.mts`. Title markers (`[Happy Path] @P1`, `[E2E]`) used by the npm scripts | Any subset can be run with `--tags-filter` or `-t`. Test titles carry the test case id. Known defects use native tags (`product-bug`, `documentation-bug`) | Only Pages uses the native type and priority tags. Blocks uses `tags:` only for known issues, so `--tags-filter=p1` selects no Blocks test. The team must pick one mechanism |
| Code quality (TypeScript, ESLint, Prettier) | `strict` TypeScript, ESLint and Prettier are CI gates in the `quality` job | Errors are caught in seconds, before any request to Notion | No pre-commit hook. `after:` (deprecated in favor of `position`) is still used by `APP_003` and `DEL_013`. `NOTION_VERSION` is pinned to `2025-09-03` while the reference lists `2026-03-11` and `2026-12-01`, so a version-bump run is needed |

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Area | State | Strengths | Points to Improve |
|---|---|---|---|
| Comments / File Uploads / Data Sources suites | 56 scenarios across 18 test files, all with native tags (`p1`/`p2`/`p3`, `happy-path`, `negative`, `boundary`, `contract`, `e2e`) | Schemas enforced on every happy path; E2E flows chained through three or more endpoints; `cleanupCase` trashes every parent page created | `multi_part` not covered (free plan); `assigned` file-upload status is documented but not returned by the pinned version and therefore not asserted |
| Data Sources specifics | 22 scenarios | `query` covered with `filter`, `sorts` and `page_size`; the "create database with data source" flow is the one Notion `2025-09-03` mandates | `page_size > 100` is truncated, not rejected; the boundary test was adjusted to accept both behaviours and is tagged `boundary` instead of `negative` |
| Unit tests (my contribution) | 14 for `SchemaValidator`, 3 new for `RequestManager.getMultipartClient` | `schemaValidator.ts` went from 0 to **100 %** coverage and `RequestManager.ts` is now at **100 %** on lines, branches, functions and statements | `assertions.ts` and `logReporter.ts` remain at 0 %; both are shared with the team and are the next unit-test targets |

#### 5.1.2 Results

Latest local runs used for this review.

| Module | Total Tests | Passed | Failed | Skipped | Pass Rate (%) |
|---|---:|---:|---:|---:|---:|
| Pages | 95 | 95 | 0 | 0 | 100 |
| Blocks | 68 declarations *(64 existing + 4 new)* + 23 dataset rows | *pending live run* | *pending* | *pending* | *pending* |
| Databases & Search | 59 *(8 files, incl. 15 CSV + E2E + Contract)* | 58 | 0 | 1 (`TC_DB_E2E_003`) | **100.0** *(of 58 executed)* |
| Users & OAuth | 81 | 79 | 0 | 2 | 100.0 *(of executed)* |
| Data Sources, Comments & File Uploads | 56 | 56 | 0 | 0 | **100.0** |
| Unit tests (`core`) | 99 *(baseline `week_6`)* · 122 *(w/ Valentina + Sebastián)* · **129** *(+ `logReporter.test.ts`)* | 129 | 0 | 0 | **100.0** |
| **Total** | | | | | |

The Pages run (`npm run test:pages`, December 6, 2026) took **8 min 09 s** in sequential mode and already included the new Ajv schema validation. The Users & OAuth run (`npx vitest run tests/scenarios/users tests/scenarios/oauth --project scenarios`, December 6, 2026) took **103.15 s** sequentially (and **35.20 s** with 3 parallel workers) with **79 passed, 0 failed, 2 skipped** (`100.0%` pass rate of executed tests). The other rows are filled with `npm run test:regression` followed by `npm run report:summary`, which prints this same table by module and owner from `reports/test-results.json`.

Framework code coverage (`npm run test:coverage`, unit project, `129` unit tests across `8` files after merging `week_6` + `logReporter.test.ts`). The detail by file is in section 1.2.3.

| Scope | Lines (%) | Branches (%) | Functions (%) |
|---|---:|---:|---:|
| `core/api/` (`RequestManager`, `SchemaValidator` Ajv) | 98.82 | 87.30 | 100 |
| `core/utils/` (`dataFactory`, `envConfig`, `logger`, `schemaValidator` 100%, `logReporter` 95.87%, `assertions` 0%) | 75.84 | 87.02 | 80.48 |
| **All files** | **81.93** | **87.09** | **86.88** |

*The module rows must be filled with `npm run report:summary` after a live run of each module (the table has the same columns as that script's output). The unit row was measured on `week_6` after merging Valentina, Sebastián, and `logReporter.test.ts` (129 tests across 8 files). Karen measured 144 unit tests on her snapshot, which includes her Blocks tests not merged yet (see 1.2.3).*

#### 5.1.3 Debugging Capabilities

| Capability | How it is used | Assessment |
|---|---|---|
| Structured logs | `Logger` (pino) writes JSON lines to `logs/test-execution.log` and readable lines to the console (`pino-pretty`). With `LOG_LEVEL=debug` the `RequestManager` interceptors log every request and response. Tokens and secrets are redacted | Good. Every line has the module prefix (`[PagesHooks]`, `[BlocksHooks]`) |
| Readable failure messages | The soft checks (`check()`/`assertChecks()`) list every failed check of a case with its name. Ajv schema errors include the JSON path of the field (`/parent/page_id must match format "uuid"`) | Good. A failure can usually be understood without rerunning |
| Check log | `PAGES_CHECK_LOG=<file>` writes every check of every Pages case as a JSON line | Good for Pages. Not available in other modules |
| Run a single test or subset | `npx vitest run <file> -t "TC_PAGES_GET_001"`, `--tags-filter`, `npm run test:pages:smoke` | Good |
| Fail fast | `--bail=1` scripts and the E2E flow guard (Activity 3) stop at the real cause instead of cascade failures | Good |
| Vitest UI and IDE debugger | `@vitest/ui` is installed and `npm run test:ui` opens it. The VS Code debugger can attach with `npx vitest --inspect-brk --no-file-parallelism` | Available. Breakpoints are less useful with the live API because the Notion requests can time out while paused |
| Log dashboard | `npm run report:logs` (`core/utils/logReporter.ts`) turns the JSON log into an HTML dashboard with filters by level and HTTP details | Good, but without unit tests |
| Per-test telemetry (Blocks) | `recordBlocksTelemetry` stores the status and latency of the last response of each Blocks test | Good |
| Response body on failure | The shared assertions include the response body in the message (`Expected Notion error schema, got: {...}`) and the Zod schema helpers of Blocks add the field path (`results.0.in_trash: ...`) | Good |

**Improvement.** `logReporter.ts` is the largest file without unit tests and the one used to debug the nightly run.

#### 5.1.4 Reporting Functionality

| Report | Location | Content | Used by |
|---|---|---|---|
| Console (`default`) | Terminal / CI log | Tree of suites and tests, failures with diff | Local runs |
| HTML | `reports/html/index.html` (single file) | Interactive report with every test, duration, tags and errors | Team review, CI artifact |
| JUnit | `reports/junit.xml` | Standard XML | CI platforms and test management tools |
| JSON | `reports/test-results.json` | Raw results | `npm run report:summary` |
| Summary by module and owner | Console (Markdown) | Total, passed, failed, skipped and duration per module and team member, plus the list of failed tests | CI job summary, lab documents |
| Log dashboard | `reports/` (HTML + JSON) | Log entries by level, request details | Debugging failed runs |
| Code coverage | `coverage/` (HTML, `lcov.info`, `coverage-summary.json`) | Coverage of `core/` | Activity 1 (1.2.3) |
| API coverage | Google Sheet per module | Endpoint, status code and test type matrix | Activity 1 |

`reports/`, `coverage/` and `logs/` are in `.gitignore`. They are generated on every run and published as CI artifacts with a retention of 30 days, so the repository only keeps code.

In CI the summary by module is appended to `GITHUB_STEP_SUMMARY`. New in this lab, `scripts/blocksCoverage.ts` produces the API coverage report of Blocks (`--json` available). **Observation.** `summarizeResults.ts` maps each module by its folder under `tests/scenarios/`, so the unit project is not in the per-module table (it appears in the coverage report).

#### 5.1.5 Continuous Integration

The pipeline (`.github/workflows/ci.yml`) has four jobs connected with `needs`, so each one only runs when the previous one passed.

```mermaid
flowchart LR
    Q[quality<br/>lint, format, types, unit tests + coverage] --> S[smoke<br/>@smoke against Notion]
    S --> R[regression<br/>full suite, main / nightly / manual]
    R -. nightly failure .-> I[notify-nightly-failure<br/>opens a GitHub issue]
```

| Aspect | State |
|---|---|
| Secrets and variables | `NOTION_TOKEN`, OAuth credentials and the restricted token are GitHub secrets. Page ids, `NOTION_VERSION` and `PAGES_SLA_MS` are repository variables. Unit tests use a dummy token and never reach the network |
| Pull requests from forks | The live jobs are skipped because secrets are not exposed to forks |
| Rate limit protection | `concurrency: notion-api` prevents two workflows from calling Notion at the same time |
| Artifacts | Unit and coverage reports, smoke reports and regression reports (HTML, JUnit, JSON, logs) for 30 days |
| Pipeline fail fast | Jobs stop at the first failed stage. The proposal of Activity 3 adds `--bail=1` to the smoke of pull requests and an optional `fail_fast` input for manual runs |

Good practices already present: `concurrency: notion-api` with `cancel-in-progress: false` (protects the rate limit), minimal `permissions`, timeouts per job, artifacts retained 30 days, `if: always()` on report steps.

**Findings of the review.**
1. **Missing environment variables.** `.env.example` defines `NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`, `NOTION_TOKEN_B`, `NOTION_REVOKED_TOKEN` and `NOTION_STATUS_DATA_SOURCE_ID`, but none is exported in the `smoke` or `regression` job. Every test guarded by them is **silently skipped in CI**, including the new `TC_BLK_E2E_003/004` that bring Blocks to 100 % testable status coverage. Fix: add the five secrets to the repository and to both `env:` blocks.
2. `NOTION_VERSION` falls back to `2025-09-03`; add a periodic job (or a manual dispatch input) that runs the suite against the latest published version to catch drift early.
3. `workflow_dispatch` offers `blocks` and `pages` but not `databases`/`users`: the `test:databases` script exists and is not selectable. *(Fixed for Databases in `.github/workflows/ci.yml`: `databases` added to `workflow_dispatch.inputs.suite.options` and `case "$SUITE"`.)*
4. `quality` publishes `coverage/` and `reports/`, but there is no coverage **threshold on the schema validators** (`core/api/SchemaValidator.ts`, `core/utils/schemaValidator.ts`). Add them to `vitest.config.mts` once the unit tests of both are merged. *(Updated: `core/utils/schemaValidator.ts` 100 % threshold is now enforced in `vitest.config.mts`.)*

#### 5.1.6 Automated Continuous Test Execution

| Trigger | Branches | Jobs that run | Purpose |
|---|---|---|---|
| `push` | `main`, `week_*` | quality, smoke (+ regression on `main`) | Every change is checked against the real API |
| `pull_request` | `main`, `week_*` | quality, smoke | Gate before merging the weekly branch into the protected `main` |
| `schedule` (cron `0 6 * * *`) | `main` | quality, smoke, regression, issue on failure | **Nightly regression** at 02:00 Bolivia time. Detects changes in Notion even when nobody pushes code |
| `workflow_dispatch` | Any | quality, smoke, selected suite (`smoke`, `regression`, `e2e`, `blocks`, `pages`) | Manual runs, for example after fixing a module |

Recent runs (from the Actions tab or `gh run list --workflow ci.yml --limit 10`).

| Run | Date | Trigger | Suite | Result | Duration | Link |
|---|---|---|---|---|---|---|
| <!-- fill --> | | | | | | |

![CI Pipeline Run](./caps/kevin_uruchi/act5_pipeline.png)

#### 5.1.7 Conclusions and Next Steps

The framework is in a **mature state**. It has a layered architecture, a shared HTTP client, structured logs, tags to run any subset, several reports per run and a pipeline that checks every change and runs the full regression every night. During this lab it gained API coverage metrics, JSON Schema validation with Ajv (Pages) and strict Zod schemas (Blocks), fail fast, soft assertions documented as a team practice and the option to run in parallel. The weak points are about **coverage of the framework itself** (`assertions.ts`, `logReporter.ts`), **drift against the moving Notion contract** (pinned version, deprecated `after`, strict schemas written from a newer spec) and **CI configuration** (five variables never reach the jobs, so some tests never run there).

Next steps, in order of impact.

1. **Export the missing secrets in `ci.yml`** (`NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`, `NOTION_TOKEN_B`, `NOTION_REVOKED_TOKEN`, `NOTION_STATUS_DATA_SOURCE_ID`), so the tests guarded by them stop skipping in CI.
2. **Rate limit handling in `RequestManager`** (throttle and `429` retry with `Retry-After` shared by every module), which also unlocks a stable parallel execution.
3. **One schema approach for all modules.** Pages uses Ajv with JSON Schema files and Blocks uses Zod. The team must choose one (both can be converted into each other) and migrate the rest of the modules.
4. **Unit tests for `assertions.ts` and `logReporter.ts`** to raise the framework coverage above the current 47%.
5. **Live run of the new tests** (`TC_BLK_E2E_003/004/005`, `TC_BLK_APP_019`, `TC_E2E_012`) and correction of any schema tolerance.
6. **Contract drift.** Migrate `after` → `position` and add a run against the latest `Notion-Version`.
7. **Native type tags in every module** (today only Pages), so the API coverage matrix can be generated from the JSON report.
8. **Apply the proposed CI changes** (fail fast on pull requests, `fail_fast` input, check log as artifact) and implement the OpenAPI diff script of 2.2.3.

#### Kevin Uruchi Coarite - Pages

| Item | State |
|---|---|
| Test files | 7 (`post`, `get`, `patch`, `move`, `property`, `stateless`, `e2e`) |
| Tests executed | 95, all passed (100%), 8 min 09 s sequential |
| Tests by type | 47 Negative, 22 Happy Path, 20 E2E steps, 6 Boundary in the reviewed run. 10 of them are smoke (`p1`). `TC_E2E_012` adds 5 E2E steps |
| API coverage (Activity 1) | 58% with the team formula (smoke 20%, functional 30%, boundary 10%, E2E 40%), up from 42% after the new flow `TC_E2E_012` |
| Schema validation | Ajv with 5 JSON Schema files (`post`, `get`, `patch`, error object, property item) and 29 unit tests of the validator |
| Debugging | Named soft checks, check log (`PAGES_CHECK_LOG`), Ajv errors with JSON path, `429` retry logged as a warning |
| Execution modes | Sequential (default), fail fast (`test:pages:failfast`, `test:pages:smoke:failfast`), parallel (`test:pages:parallel`) and E2E flow guard |
| Pending | Schema validation in the `move` and `stateless` suites and in the 400 negative cases that do not use `chk()`, `429` retry for the request under test |

#### Karen Ivonne Cruz Alvarez - Blocks and DataFactory

See the specific sections above (1.1, 1.2, 1.3, 2.3, 3.1, 3.2, 4.3). Items for this scope: Blocks API coverage, E2E flows, strict schemas, soft assertions, fail-fast evidence, parallel-execution analysis, and the DataFactory quality gate (26 unit tests, 100 %).

#### Sebastián Pereyra - Databases & Search (and Logger / SchemaValidator)

- **Databases & Search (`59` tests, `8` files):** fixed `TC_DB_POST_002` (inline DB cover restriction) and `TC_SEARCH_009` teardown untracking; built `scripts/databasesCoverage.ts` + `databases_api_catalog.json` (`75.8% → 90.9%` parameters, `75.0% → 79.2%` live testable codes, `34.8% → 58.8%` class matrix); added `TC_DB_E2E_001/002/003`, `databasesStrictSchemas.ts`, and `TC_DB_CONTRACT_001/002` with soft assertions.
- **Core utilities:** extended `core/utils/schemaValidator.ts` (`issues`, `assertValidSoft`) with 6 unit tests (`100%` coverage, threshold enforced in `vitest.config.mts`); `core/utils/logger.ts` remains at `100%` (8 unit tests).
- **Execution & CI:** measured `--bail=1` fail-fast (`9.02s → 1.71s`), 2-worker (`61.39s`) and 4-worker (`33.35s`) parallel runs (`58/58` passed, 0 failures), and exposed `databases` in `.github/workflows/ci.yml` `workflow_dispatch`.
- **Remaining gap:** `core/utils/logReporter.ts` (owned from Lab 04) and `core/utils/assertions.ts` still have `0%` unit coverage and are the next priority to raise `core/` above `45.05%`.

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

My scope confirms the framework's overall state and adds three findings. First, `POST /v1/data_sources` is no longer the right way to create a data source in `2025-09-03`: the framework now creates a database with `initial_data_source` and validates the data source it returns, which is the behaviour Notion documents. Second, the workspace plan caps File Uploads coverage: `multi_part` is supported in the hook but rejected by the current free plan, so it is documented as out of scope and can be re-enabled when the plan changes. Third, the same CI fix Karen found for Pages applies here: `NOTION_TOKEN` and one of `NOTION_ROOT_PAGE_ID` / `NOTION_PAGE_ID` / `PARENT_PAGE_ID` must be configured as repository secrets for the live jobs; once exported, the three modules run green in CI as they do locally. Next steps for my scope: re-enable `multi_part` when the plan allows, assert the `assigned` status when it appears in a real response, and add unit tests for `assertions.ts` and `logReporter.ts` together with the team.

#### Gabriel Marcos Guaman Ortuño - Users & OAuth (and LogReporter)

| Item | State |
|---|---|
| Test files | 8 (`users.{me,get,list,e2e}.test.ts`, `oauth.{token,revoke,introspect,e2e}.test.ts`) |
| Tests executed | 81 total: 79 passed, 0 failed, 2 skipped (`100.0%` of executed), 103.15 s sequential |
| API coverage (Activity 1) | 6/6 endpoints (`100.0%`), 20/21 testable status codes (`95.2%`, up from `90.5%`), 12/13 documented parameters (`92.3%`); weighted matrix improved from **50.4% → 77.2% (+26.8 pp)** across 13 rows via `TC_USERS_E2E_001` & `TC_OAUTH_E2E_001` |
| Schema validation | **100% of `2xx` and `4xx` responses** validated with strict Zod schemas (`usersSchemas.ts`, `oauthSchemas.ts`, `notionSchemas.ts`) including discriminated `person`/`bot` and pagination invariants; 79/79 live passing |
| Soft assertions & fail fast | `assertUserContractSoft()` using native `expect.soft()` + Zod issues exercised live in `TC_USERS_GET_016` (`[Contract]`); CLI `--bail=1` verified (95.03 s) + E2E flow-level `ctx.skip()` guards in `users.e2e.test.ts` and `oauth.e2e.test.ts` |
| Parallel execution | Verified live with 2 workers (**49.99 s**, 2.06× faster) and 3 workers (**35.20 s**, 2.93× faster): 79/79 passed, 0 failures, 0 HTTP `429` retries |
| Core unit tests | Added `core/utils/__tests__/logReporter.test.ts` (7 isolated tests): `logReporter.ts` 0% → **95.87% lines / 97.08% branches**, raising overall `core/` coverage from **52.95% → 81.93% lines** (129/129 merged unit tests passing; 47.35% → 78.14% on pre-rebase 106-test baseline) |

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 06 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | Users & OAuth API coverage matrix (50.4% → 77.2%, +26.8 pp; status codes 90.5% → 95.2%) and 2 new E2E suites (`users.e2e.test.ts` `TC_USERS_E2E_001`, `oauth.e2e.test.ts` `TC_OAUTH_E2E_001`); strict Zod schema refinements (`usersSchemas.ts`, `oauthSchemas.ts`, 100% `2xx`/`4xx` coverage); native `expect.soft()` helper `assertUserContractSoft()` + live `[Contract]` test (`TC_USERS_GET_016`); CLI `--bail=1` verification and E2E flow-level fail-fast guards (`useUsersFlow`, `useOAuthFlow`); live sequential vs. parallel benchmarks (103.15 s → 49.99 s at 2w → 35.20 s at 3w, 0 failures, 0 429s); `core/utils/__tests__/logReporter.test.ts` bonus (7 tests, `logReporter.ts` 95.87% lines, merged `core/` 52.95% → 81.93% lines) | 1.1, 1.2, 1.3, 2.3, 3.1, 3.2, 4.2, 4.3, 5.1 (Users, OAuth & LogReporter scope) | Complete and live-verified against Notion (`79/79` executed passed, `2` skipped for interactive OAuth code; `129/129` merged unit tests passing; `tsc --noEmit` clean). Screenshots embedded from `caps/gabrielguaman/` |
| **Valentina Molina Bustillos** | Full rewrite of Comments, File Uploads and Data Sources: Zod schemas, function-based hooks consistent with Pages, constants, per-case context, `withRetry` with 429 handling, `SendResult → TimedAxiosResponse` adapter, `cleanupCase` postcondition. 56 scenarios across 18 test files with native Vitest tags. Multipart upload with `form-data` and boundary handling; `getMultipartClient()` added to `RequestManager`. `SchemaValidator` unit tests (14) and the 3 new `RequestManager` tests bring both files to **100 %** coverage. ESLint config reviewed and exclusions justified for `RequestManager`, `dataSourcesAPI` and `logger`; CI unstuck (lint, types, unit, smoke and coverage all green). | Activities 1.1–1.3, 2.3, 3.1, 3.2, 4.1–4.3, 5.1 (Data Sources / Comments / File Uploads scope) | Locally green: 56 scenarios + 87 unit tests. CI green on the latest run. Pending: `multi_part` (free plan) and `assigned` status check |
| **Karen Ivonne Cruz Alvarez** | Blocks coverage calculation (`scripts/blocksCoverage.ts` + `blocks_api_catalog.json`); 3 new E2E flows; strict Blocks schemas and error schemas; `SchemaValidator.issues` / `assertValidSoft`; soft-assertion helper and `TC_BLK_APP_019`; 65 + 9 new unit tests (core coverage 39.5 % → 45.1 %); fail-fast evidence; parallelism analysis; CI review findings; DataFactory (26 unit tests, 100 %) | 1.1, 1.2, 1.3, 2.1-2.3, 3.1, 3.2, 4.1-4.3, 5.1 (Blocks / core scope) | Offline work complete and verified (144 unit tests, typecheck OK). **Pending live run** for the new Blocks tests, the parallel runs (4.2) and the module results table (5.1.2). Screenshots to capture in `caps/karen/` |
| **Sebastián Pereyra** | API coverage analyzer (`scripts/databasesCoverage.ts` + `databases_api_catalog.json`, baseline vs live vs conditional + class matrix); new E2E flows (`TC_DB_E2E_001/002/003`) & fixed `TC_DB_POST_002`; strict Databases & Search Zod schemas (`databasesStrictSchemas.ts`); `SchemaValidator.issues` / `assertValidSoft` + 6 unit tests (`100%` coverage + threshold in `vitest.config.mts`); soft-assertion helpers & `TC_DB_CONTRACT_001/002`; fail-fast scripts & controlled `--bail=1` evidence (`9.02s → 1.71s`); live 2-worker (`61.39s`) and 4-worker (`33.35s`) parallel runs (`58/58` passed); added `databases` to `ci.yml` `workflow_dispatch` | 1.1, 1.2, 1.3, 2.3, 3.1, 3.2, 4.2, 4.3, 5.1 (Databases & Search / Core scope) | All offline and live runs verified against Notion `2025-09-03` (`58/58` executed passed, `1` skipped `TC_DB_E2E_003` without `NOTION_TOKEN_READ_ONLY`; unit tests, typecheck & lint clean) |
| **Kevin Uruchi** | Pages API coverage matrix in Google Sheets (42% → 58%) and new E2E flow `TC_E2E_012`; Ajv `core/api/SchemaValidator.ts` with 5 Pages JSON Schemas and 29 unit tests (core coverage 40.4% → 47.4%); fail fast scripts and E2E flow guard; soft assertions analysis of `check()`/`assertChecks()`; parallel scripts and Pages parallel run (8 min 09 s → 3 min 06 s, 8 failures by 429 analyzed); proposed CI changes (fail fast on PR, check log artifact); `test:ui` script | 1.1, 1.2, 1.3, 2.1, 2.3, 3.1, 3.2, 4.1-4.3, 5.1 (Pages scope) | Pages sequential run 95/95 passed. **Pending** live run of `TC_E2E_012`, 429 retry for `pages.stateless.test.ts`, `ci.yml` changes to be applied by the team |
