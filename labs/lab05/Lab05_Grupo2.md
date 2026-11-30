<div align="center">

# SQE III Group Laboratory — Week 5 (Lab 05)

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
November 29, 2026

<br>

</div>

<div style="page-break-after: always;"></div>

## Table of Contents

1. [Activity #1](#activity-1)
   - [1.1 Test Organization by Test Type and Application Area](#11-test-organization-by-test-type-and-application-area)
   - [1.2 Test Organization by Priority and Execution Moment (Smoke, Regression)](#12-test-organization-by-priority-and-execution-moment-smoke-regression)
2. [Activity #2](#activity-2)
   - [2.1 Test Execution Report Generation](#21-test-execution-report-generation)
   - [2.2 Execution Status of the Automation Framework by Team](#22-execution-status-of-the-automation-framework-by-team)
   - [2.3 Suggested Improvements Based on the Execution Status](#23-suggested-improvements-based-on-the-execution-status)
3. [Activity #3](#activity-3)
   - [3.1 Refactoring and Implementation of the Suggested Improvements](#31-refactoring-and-implementation-of-the-suggested-improvements)
   - [3.2 Maintenance of the Automated Tests](#32-maintenance-of-the-automated-tests)
   - [3.3 Coverage Review of the Implemented and Executed Tests](#33-coverage-review-of-the-implemented-and-executed-tests)
4. [Activity #4](#activity-4)
   - [4.1 Unit Tests Generated with GenAI for the Request Manager and Framework Utilities](#41-unit-tests-generated-with-genai-for-the-request-manager-and-framework-utilities)
5. [Activity #5](#activity-5)
   - [5.1 Continuous Integration Structure](#51-continuous-integration-structure)
   - [5.2 Continuous Testing Structure](#52-continuous-testing-structure)
   - [5.3 Consecutive Execution and Maintenance of the Results](#53-consecutive-execution-and-maintenance-of-the-results)
6. [Team Participation](#team-participation)

<div style="page-break-after: always;"></div>

## Activity #1

1. Organize the tests in the automation framework according to the test type and the application area.
2. Organize the tests in the automation framework according to their importance and execution moment (smoke, regression).

---

### 1.1 Test Organization by Test Type and Application Area

For the **Databases & Search** modules (Sebastián Pereyra), tests are classified orthogonally by **test type** (extracted from the scenario title bracket tag) and **application area** (isolated by module folder under `tests/scenarios/databases/` and `tests/scenarios/search/`).

#### 1.1.1 Classification Criteria

| Test Type | Definition | Examples in the Framework |
|---|---|---|
| **Functional (Happy Path)** | Validates standard successful operations (`200 OK`) with valid payloads, verifying response structure, persisted values, and data integrity. | `TC_DB_POST_001` (create database + GET persistence), `TC_DB_GET_001` (retrieve database), `TC_DB_PATCH_001` (update title), `TC_DB_PATCH_003` (trash & restore), `TC_SEARCH_001`–`004` |
| **Negative** | Validates rejection of invalid authentication (`401`), missing `Notion-Version` (`400 missing_version`), malformed JSON (`400 invalid_json`), invalid UUIDs/filters (`400 validation_error`), and nonexistent resources (`404 object_not_found`). | `TC_DB_POST_004`–`009`, `TC_DB_GET_003`–`006`, `TC_DB_PATCH_006`–`009`, `TC_SEARCH_007`–`008`, `TC_DB_DD_001`–`012` (`databases_invalid_ids.csv`) |
| **Boundary** | Evaluates edge inputs and limits: empty titles (`[]`), empty `PATCH` bodies (`{}`), compact 32-char vs. canonical 36-char UUIDs, trailing-slash empty IDs, `page_size=1`, Unicode/emoji strings, and oversized (>250 chars) IDs. | `TC_DB_POST_003`, `TC_DB_GET_002`, `TC_DB_GET_007`, `TC_DB_PATCH_004`–`005`, `TC_DB_QUERY_002`, `TC_SEARCH_005`–`006`, `TC_DB_DD_013`–`015` |
| **Contract / Schema** | Enforces strict Zod v4 schemas (`DatabaseObjectSchema`, `SearchListSchema`, `NotionErrorSchema`), JSON headers, traceability headers, and latency SLAs across every request. | Embedded cross-cuttingly in all 54 **Databases & Search** tests via `assertDatabaseIntegrity()`, `assertDatabaseErrorContract()`, and `SchemaValidator.assertValid()` |
| **E2E (Chained Flows)** | Multi-step workflows chaining creation, retrieval, update/mutation, search discovery with eventual-consistency polling, error-state invariance, and trash teardown. | `TC_DB_PATCH_010` (rejected `PATCH` leaves DB state unaltered in `GET`), `TC_SEARCH_009` (Create → Poll `POST /search` → Archive `in_trash: true`) |

#### 1.1.2 Application Areas (Notion Modules)

| Area | Endpoints | Owner | Scenario Folder |
|---|---|---|---|
| Pages | `POST /pages`, `GET /pages/{id}`, `GET /pages/{id}/properties/{id}`, `PATCH /pages/{id}`, `POST /pages/{id}/move` | Kevin Uruchi | `tests/scenarios/pages/` |
| Blocks | <!-- TODO --> | Karen Cruz | `tests/scenarios/blocks/` |
| Databases & Search | `POST /databases`, `GET /databases/:id`, `PATCH /databases/:id`, `POST /databases/:id/query` *(legacy)*, `POST /search` | Sebastián Pereyra | `tests/scenarios/databases/`, `tests/scenarios/search/` |
| Users & OAuth | `GET /v1/users/me`, `GET /v1/users/{user_id}`, `GET /v1/users`, `POST /v1/oauth/token`, `POST /v1/oauth/revoke`, `POST /v1/oauth/introspect` | Gabriel Guaman | `tests/scenarios/users/`, `tests/scenarios/oauth/` |
| Data Sources, Comments & File Uploads | <!-- TODO --> | Valentina Molina | `tests/scenarios/dataSources/`, `tests/scenarios/comments/`, `tests/scenarios/fileUploads/` |

#### 1.1.3 Tagging Mechanism

In **Databases & Search**, every `it(...)` test title follows a deterministic multi-tag naming convention:

`TC_<MODULE>_<ACTION>_<NNN> - [<Type>] [<Suite>] [<Priority>] <Description>`

- **`<Type>`:** `[Happy Path]`, `[Negative]`, `[Boundary]`, or `[E2E]` (previously inconsistent `[Positive]` tags were normalized to `[Happy Path]`).
- **`<Suite>`:** `[Smoke]` (fast `P1` critical-path checks) or `[Regression]` (full functional, negative, boundary, data-driven, and E2E suite).
- **`<Priority>`:** `[P1]`, `[P2]`, or `[P3]`.
- Data-driven cases from `main/api/resources/data/databases_invalid_ids.csv` dynamically compute their `[Negative]` or `[Boundary]` tag from the CSV `category` column.

```typescript
// Example: tagging by type, execution suite, and priority in Databases & Search
it('TC_DB_POST_001 - [Happy Path] [Smoke] [P1] Create a database with a title and verify persistence via GET', async () => {
  // ...
});

it('TC_DB_PATCH_006 - [Negative] [Regression] [P1] Reject update without Authorization header (401 unauthorized)', async () => {
  // ...
});
```

#### 1.1.4 Organization Diagram

```mermaid
flowchart LR
    %% TODO: Area -> Type -> Suites
    A[tests/scenarios] --> P[pages]
    A --> B[blocks]
    A --> D[databases / search]
    A --> U[users / oauth]
    A --> V[dataSources / comments / fileUploads]
```

#### 1.1.5 Distribution of Tests by Type and Area

| Area | Happy Path | Negative | Boundary | Contract | E2E | Total |
|---|---:|---:|---:|---:|---:|---:|
| Pages | | | | | | |
| Blocks | | | | | | |
| Databases & Search | 11 | 30 | 11 | 0 *(cross-cutting in 54)* | 2 | 54 |
| Users & OAuth | 11 | 34 | 22 | 0 | 4 | 71 |
| Data Sources, Comments & File Uploads | | | | | | |
| **Total** | | | | | | |

---

### 1.2 Test Organization by Priority and Execution Moment (Smoke, Regression)

<!-- TODO: Define what smoke and regression mean for the team, and when each one runs. -->

#### 1.2.1 Execution Suites

| Suite | Purpose | When It Runs | Selection Criteria | Estimated Duration |
|---|---|---|---|---|
| **Smoke** | <!-- TODO --> | <!-- TODO: e.g. every push / PR --> | <!-- TODO: e.g. one happy path per endpoint --> | <!-- TODO --> |
| **Regression** | <!-- TODO --> | <!-- TODO: e.g. merge to main / nightly --> | <!-- TODO --> | <!-- TODO --> |
| **E2E** (optional) | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

#### 1.2.2 Priority Levels

| Priority | Definition | Suite |
|---|---|---|
| `P1` / Critical | Core CRUD/Search happy paths (create, retrieve, update, soft-delete/restore, global search) and mandatory security/contract guards (`401 unauthorized`, `400 missing_version`, `invalid_json`, core `validation_error` / `object_not_found`). | Smoke + Regression |
| `P2` / High | Secondary container attributes (`is_inline`, `icon`, `cover`, `description`), compact 32-char UUID normalization, search sorting/cursor pagination, data-driven invalid IDs (`databases_invalid_ids.csv`), and E2E flows. | Regression |
| `P3` / Medium–Low | Edge boundaries such as untitled creation/clearing (`title: []`), empty `PATCH {}` idempotency, trailing-slash empty path (`/databases/`), and zero-match/Unicode search queries. | Regression |

#### 1.2.3 Implementation in the Framework

For **Databases & Search**, execution suites are selected in Vitest via `--no-file-parallelism` (to respect Notion's ~3 req/s rate limit) combined with `--testNamePattern` (`-t`) matching the bracket tags (`[Smoke]`, `[E2E]`), while the full regression suite runs all scenario files under `tests/scenarios/databases` and `tests/scenarios/search`:

```json
{
  "scripts": {
    "test:databases": "vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism",
    "test:databases:smoke": "vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism -t \"\\[Smoke\\]\"",
    "test:databases:regression": "vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism",
    "test:databases:e2e": "vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism -t \"\\[E2E\\]\"",
    "test:search": "vitest run tests/scenarios/search/search.test.ts"
  }
}
```

#### 1.2.4 Smoke Tests per Module

| Module | Smoke Test Cases | Owner |
|---|---|---|
| Pages | <!-- TODO: e.g. TC_PAGES_001, TC_PAGES_GET_001 --> | Kevin Uruchi |
| Blocks | <!-- TODO --> | Karen Cruz |
| Databases & Search | `TC_DB_POST_001`, `TC_DB_GET_001`, `TC_DB_PATCH_001`, `TC_DB_PATCH_003`, `TC_DB_QUERY_001`, `TC_SEARCH_001` | Sebastián Pereyra |
| Users & OAuth | `TC_USERS_ME_001`, `TC_USERS_GET_001`, `TC_USERS_LIST_001`, `TC_OAUTH_TOKEN_003`, `TC_OAUTH_REVOKE_001`, `TC_OAUTH_INTROSPECT_001` (6/6 passed in 3.49s via `--testNamePattern="\[Smoke\]"`) | Gabriel Guaman |
| Data Sources, Comments & File Uploads | <!-- TODO --> | Valentina Molina |

**Execution evidence:**

<!-- ![Smoke Suite Execution](./caps/<member>/act1_smoke.png) -->
<!-- ![Regression Suite Execution](./caps/<member>/act1_regression.png) -->

---

<div style="page-break-after: always;"></div>

## Activity #2

1. Include the functionality to generate reports of the automated test execution.
2. Present the execution status of the automation framework by team.
3. Suggest improvements that must be implemented based on the execution status.

---

### 2.1 Test Execution Report Generation

For **Databases & Search** (Sebastián Pereyra), test execution reports are generated with **Vitest built-in reporters** (`verbose`, `json`, and `junit` XML), which require zero extra dependencies in `package.json`. Unlike Lab 04's `LogReporter` (which parses Pino NDJSON logs to summarize HTTP request counts and API latencies), Vitest's execution reporters record **suite/case pass, fail, skip, duration, and assertion failure diffs** at the test-runner level. *(Note: Vitest's built-in `html` reporter requires installing `@vitest/ui`; verified locally that `json` and `junit` execute cleanly out of the box.)*

#### 2.1.1 Selected Reporting Tool

| Tool / Reporter | Output | Purpose |
|---|---|---|
| Vitest `json` reporter *(or `html` if `@vitest/ui` is added)* | `reports/databases-report.json` | Structured per-test execution summary (status, duration, errors) |
| Vitest `junit` reporter | `reports/databases-junit.xml` | Standard JUnit XML output for CI/CD test dashboards |
| Vitest `verbose` reporter | Standard output (CLI) | Detailed per-test console trace during local and CI runs |
| `LogReporter` (Lab 04) | `reports/log-report.html` / `.json` | Execution logs and HTTP latency |

#### 2.1.2 Configuration

```typescript
// CLI / Vitest reporter options configured for Databases & Search in package.json
// (or reusable in vitest.config.ts if shared across the team):
// reporters: ['verbose', 'junit', 'json']
// outputFile: { junit: 'reports/databases-junit.xml', json: 'reports/databases-report.json' }
```

```bash
# Run Databases & Search tests and generate JSON + JUnit XML execution reports
npm run test:databases:report
```

#### 2.1.3 Report Contents

- **`reports/databases-report.json`:** Global totals (`numTotalTests`, `numPassedTests`, `numFailedTests`, `numPendingTests`), suite execution timestamps, per-test `ancestorTitles`, `title` (including `[Happy Path]`/`[Negative]`/`[Boundary]`/`[E2E]` and `[Smoke]`/`[Regression]` tags), `duration`, and assertion error messages/stack traces.
- **`reports/databases-junit.xml`:** `<testsuite>` and `<testcase>` nodes grouped by spec file with execution time and `<failure>` details.
- **`reports/logger-report.json` & `reports/logger-junit.xml`:** Verified on the offline `Logger` unit suite (`8/8 passed` in `597 ms`).

<!-- ![Test Execution Report](./caps/sebastian_pereyra/act2_report.png) -->

---

### 2.2 Execution Status of the Automation Framework by Team

Baseline review for **Databases & Search** (Sebastián Pereyra) against `Notion-Version: 2025-09-03` before Lab 05 refactoring (`npm run test:databases` / `npx vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism`). Live execution counts remain pending local `.env` credentials (`NOTION_TOKEN` and `NOTION_ROOT_PAGE_ID` / `PARENT_PAGE_ID`).

#### 2.2.1 Overall Status

| Metric | Value |
|---|---|
| Execution date | <!-- TODO --> |
| Total test cases | <!-- TODO --> |
| Passed | <!-- TODO --> |
| Failed | <!-- TODO --> |
| Skipped | <!-- TODO --> |
| Pass rate | <!-- TODO --> |
| Total duration | <!-- TODO --> |

#### 2.2.2 Status by Module / Team Member

| Module | Owner | Total | Passed | Failed | Skipped | Pass Rate | Duration |
|---|---|---:|---:|---:|---:|---:|---|
| Pages | Kevin Uruchi | | | | | | |
| Blocks | Karen Cruz | | | | | | |
| Databases & Search | Sebastián Pereyra | 15 *(Lab 04 baseline)* / 54 *(Lab 05)* | <!-- TODO: live .env run --> | <!-- TODO: live .env run --> | <!-- TODO: live .env run --> | <!-- TODO --> | <!-- TODO --> |
| Users & OAuth | Gabriel Guaman | 71 | 58 | 13 | 0 | 81.69% | 18.95s |
| Data Sources, Comments & File Uploads | Valentina Molina | | | | | | |
| **Total** | | | | | | | |

#### 2.2.3 Failure Analysis

| Module | Failed Case | Failed Check | Root Cause | Category |
|---|---|---|---|---|
| Databases & Search | `databases.create.test.ts`, `databases.get.test.ts`, `databases.query.test.ts` (Lab 04 baseline) | `PARENT_PAGE_ID` resolution / `DatabaseObjectSchema.properties` | Suites read `process.env.NOTION_TEST_PAGE_ID` (absent from `.env.example`) and enforced required `properties` despite Notion `2025-09-03` returning `data_sources`. | `environment` / `API change` |
| Databases & Search | `TC_SEARCH_003` (Lab 04 baseline) | `filter: { value: 'database', property: 'object' }` | Notion `2025-09-03` `POST /v1/search` migrated the database object filter to `'data_source'`. | `API change` |
| Users & OAuth | `TC_USERS_ME_006` | `expect(validated.code).toBe('validation_error')` (received `'missing_version'`) | Notion API `2025-09-03` returns `400 missing_version` rather than `validation_error` when an unsupported `Notion-Version` header (`2099-99-99`) is sent. | API change / outdated expectation |
| Users & OAuth | `TC_USERS_LIST_005`, `TC_USERS_LIST_006`, `TC_USERS_LIST_007` | `expect(response.status).toBe(400)` (received `200`) | `GET /v1/users` clamps out-of-range numeric `page_size` values (`0`, `-1`, `101`) to safe server defaults (`1..100`) and returns `200 OK` instead of `400 validation_error`. | API change / outdated expectation |
| Users & OAuth | `TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002` | `expect(res.status).toBe(200)` (received `400`) | `initializeOAuthContext` did not filter `.env` template placeholders (`sample_single_use_auth_code`, `nrt_YOUR_OAUTH_REFRESH_TOKEN`), executing interactive single-use/refresh flows without live credentials instead of skipping cleanly. | Environment |
| Users & OAuth | `TC_OAUTH_TOKEN_014` | `expect(meRes.status).toBe(200)` (received `401`) | `context.initialAccessToken` loaded the placeholder `ntn_YOUR_OAUTH_ACCESS_TOKEN` as truthy and forwarded it to `GET /v1/users/me` instead of falling back to the active workspace token. | Framework bug / environment |
| Users & OAuth | `TC_OAUTH_TOKEN_005`, `TC_OAUTH_REVOKE_004`, `TC_OAUTH_INTROSPECT_010` | Expected `400 missing_version` (received `400 invalid_request` on `/token`, `200 OK` on `/revoke` and `/introspect`) | Notion OAuth 2.0 endpoints (`/v1/oauth/*`) are version-header independent per RFC 6749/7009/7662 and do not enforce `Notion-Version`. | API change / outdated expectation |
| Users & OAuth | `TC_OAUTH_REVOKE_007`, `TC_OAUTH_REVOKE_008`, `TC_OAUTH_INTROSPECT_008` | `expect(response.status).toBe(400)` (received `200`) | Per RFC 7009 §2.2 and RFC 7662 §2.2, Notion accepts empty/whitespace string `token` values with `200 OK` (and `active: false` on introspect), rejecting only missing or non-string `token` fields. | API change / outdated expectation |

---

### 2.3 Suggested Improvements Based on the Execution Status

| # | Finding | Suggested Improvement | Module(s) | Priority | Owner |
|---|---|---|---|---|---|
| `1` | `main/api/resources/data/databases_invalid_ids.csv` has 15 cases (`TC_DB_DD_001`–`015`) but is unused and lacks documentation. | Document a formal CSV specification (`databases_invalid_ids.spec.md`), add `encodeURIComponent()` in `DatabasesAPI`, and run all 15 cases in `databases.data-driven.test.ts`. | Databases | High | Sebastián Pereyra |
| `2` | `Databases` has no `PATCH /databases/:id` or soft-delete (`in_trash`) / restore tests. | Create `tests/scenarios/databases/databases.update.test.ts` covering metadata updates, trash/restore lifecycle, boundaries, negatives, and error-state invariance. | Databases | High | Sebastián Pereyra |
| `3` | Existing `Databases & Search` assertions only check HTTP status and permissive local schemas, without data integrity checks. | Centralize `DatabaseObjectSchema` & `SearchListSchema` in `databasesSchemas.ts` and enforce field-level integrity, `GET` persistence, `last_edited_time` sort ordering, and common headers/SLA in `databasesHooks.ts`. | Databases & Search | High | Sebastián Pereyra |
| `4` | `NOTION_TEST_PAGE_ID` is absent from `.env.example`, no 350 ms throttle exists in `databasesHooks.ts`, and `DatabasesAPI`/`SearchAPI` lack custom header/raw-body options. | Add `resolveParentPageId()` with `SearchAPI` fallback, `throttleDatabasesRequest(350)`, `CustomClientOptions`, and raw-string `transformRequest` support. | Databases & Search | Medium | Sebastián Pereyra |
| `5` | `assertions.ts` still resides in `core/utils/` (importing `vitest` and Notion schemas). | Keep `Databases & Search` assertions isolated in `tests/hooks/databases/databasesHooks.ts` and schedule shared `core/utils/assertions.ts` migration to `tests/hooks/common/`. | All *(team)* | Medium | Team |
| `G1` | Parallel execution of the 6 `Users` & `OAuth` suites triggers burst latency spikes (up to `1.68s`) and risks transient HTTP `429 rate_limited` responses because `UsersAPI` and `OAuthAPI` perform single-shot calls with no retry backoff. | Add a bounded `Retry-After`-aware exponential backoff helper (`executeWithRateLimitRetry`, max 2 retries) inside `UsersAPI` and `OAuthAPI` without modifying `core/api/RequestManager.ts`. | Users & OAuth | High | Gabriel Guaman |
| `G2` | `usersHooks.ts` and `oauthHooks.ts` duplicate identical header/SLA assertions and throttling helpers, while all 6 scenario files repeat status + header + Zod validation boilerplate and emit sparse assertion messages on failures. | Consolidate shared header/SLA, throttling, placeholder detection, and typed `assertSchemaSuccessContract<T>` helpers in `usersHooks.ts` (reused by `oauthHooks.ts`) with response diagnostics (`status`, `durationMs`, body preview). | Users & OAuth | Medium | Gabriel Guaman |
| `G3` | Baseline run produced 13 failures: 3 from unguarded `.env` placeholder OAuth credentials (`TC_OAUTH_TOKEN_001/002/014`) and 10 from contract drift against live Notion API `2025-09-03` and RFC 7009/7662 responses. | Sanitize placeholder OAuth secrets in `initializeOAuthContext` (`hasLive*` flags + Vitest `testCtx.skip(...)` guards for interactive grants) and align the 10 drifted scenarios and `users_oauth_dataset.json` with verified live contracts. | Users & OAuth | High | Gabriel Guaman |

---

<div style="page-break-after: always;"></div>

## Activity #3

1. Refactor and implement the improvements suggested in the previous activity.
2. Perform maintenance tasks on the automated tests.
3. Review the coverage of the implemented and executed automated tests.

---

### 3.1 Refactoring and Implementation of the Suggested Improvements

#### 3.1.1 Kevin Uruchi — Module: Pages

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |

#### 3.1.2 Karen Ivonne Cruz Alvarez — Module: Blocks

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| <!-- TODO --> | | | |

#### 3.1.3 Sebastián Pereyra — Modules: Databases & Search

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| Specify & integrate `databases_invalid_ids.csv` | CSV existed with 15 rows (`TC_DB_DD_001`–`015`) but had no documentation and was not imported by any test. | Documented full CSV specification (`databases_invalid_ids.spec.md`), built an RFC 4180 CSV parser in `databasesHooks.ts`, and automated all 15 cases in `databases.data-driven.test.ts`. | `main/api/resources/data/databases_invalid_ids.spec.md`, `tests/hooks/databases/databasesHooks.ts`, `tests/scenarios/databases/databases.data-driven.test.ts` |
| Add `PATCH` update, soft-delete (`in_trash`), and restore tests | `tests/scenarios/databases/` only had `create`, `get`, and `query` (0 tests for `PATCH /databases/:id`). | Created `databases.update.test.ts` with 10 scenarios covering title/description/icon/cover updates, soft-delete (`in_trash: true`), restore (`in_trash: false`), empty/clear-title boundaries, auth/JSON negatives, and error-invariance E2E. | `tests/scenarios/databases/databases.update.test.ts` |
| Upgrade schema-only assertions to full data integrity | Tests only checked HTTP status and local permissive Zod schemas (`title: z.array(z.any())`, required `properties`). | Centralized `DatabaseObjectSchema` and `SearchListSchema` in `databasesSchemas.ts`; added `assertDatabaseIntegrity()`, `assertDatabaseMetadataInvariance()`, `assertDatabaseCommonHeadersAndSla()`, `assertDatabaseErrorContract()`, and chronological sort checks in `search.test.ts`. | `main/api/resources/schemas/databasesSchemas.ts`, `tests/hooks/databases/databasesHooks.ts`, `tests/scenarios/databases/*.test.ts`, `tests/scenarios/search/search.test.ts` |
| Fix Business Layer URL encoding, raw JSON, and custom auth options | `DatabasesAPI` and `SearchAPI` only exposed `getDefaultClient()`, lacked `encodeURIComponent()`, and could not send raw malformed strings (`{`). | Added `CustomClientOptions` support, raw-string `transformRequest` preservation, and `encodeURIComponent(databaseId)` to prevent path traversal (`../../etc/passwd`) and preserve whitespace/Unicode IDs. | `main/api/endpoints/databasesAPI.ts`, `main/api/endpoints/searchAPI.ts` |
| Fix env resolution, rate-limit throttling, and `2025-09-03` contract alignment | Suites read missing `NOTION_TEST_PAGE_ID`, lacked `beforeEach` throttling, used `[Positive]`, and queried `filter: { value: 'database' }` in `Search`. | Implemented `resolveParentPageId()` (`NOTION_ROOT_PAGE_ID` → `PARENT_PAGE_ID` → `NOTION_PAGE_ID` → `SearchAPI` fallback), `throttleDatabasesRequest(350)`, `initial_data_source` creation, `filter.value: 'data_source'`, and `[Happy Path]`/`[Smoke]`/`[Regression]` tags. | `tests/hooks/databases/databasesHooks.ts`, `tests/scenarios/databases/*.test.ts`, `tests/scenarios/search/search.test.ts`, `package.json` |

#### 3.1.4 Gabriel Marcos Guaman Ortuño — Modules: Users & OAuth

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| `G1` — Rate-limit `429` retry-with-backoff in Business Layer wrappers | `UsersAPI` and `OAuthAPI` executed single-shot Axios requests relying only on static `350ms` `beforeEach` delays, exposing parallel suites and multi-step E2E tests to transient HTTP `429` rate-limit failures. | Added `executeWithRateLimitRetry` (max 2 retries honoring numeric `Retry-After` headers or bounded exponential backoff up to `3000ms`, logging structured `Logger.warn` telemetry) across all `UsersAPI` and `OAuthAPI` methods without modifying `core/api/RequestManager.ts`. | `main/api/endpoints/usersAPI.ts`, `main/api/endpoints/oauthAPI.ts` |
| `G2` — Hook deduplication, typed success contract helper & rich error diagnostics | `usersHooks.ts` and `oauthHooks.ts` duplicated identical header/SLA and throttling implementations; all 6 suites repeated 5-line status + header + Zod boilerplate and surfaced bare `expected 400 to be 200` failures. | Consolidated `assertCommonHeadersAndSla`, `assertSchemaSuccessContract<T>`, `formatResponseDiagnostics`, `isPlaceholderSecret`, and throttling in `usersHooks.ts` (reused by `oauthHooks.ts` as thin aliases) and refactored all 6 suites to use typed contract helpers with status/duration/body diagnostics. | `tests/hooks/users/usersHooks.ts`, `tests/hooks/oauth/oauthHooks.ts`, `tests/scenarios/users/*.test.ts`, `tests/scenarios/oauth/*.test.ts` |
| `G3` — Placeholder-aware OAuth precondition guards & Notion API `2025-09-03` / RFC contract alignment | Baseline run failed 13/71 tests (`81.69%`): `.env` placeholder tokens executed blindly in `TC_OAUTH_TOKEN_001/002/014`, and 10 negative/boundary tests asserted outdated expectations (`validation_error`, `400` on clamped `page_size`, `400` on OAuth missing `Notion-Version` and RFC empty tokens). | Filtered placeholder secrets via `isPlaceholderSecret` (`hasLiveAuthCode`/`hasLiveRefreshToken`/`hasLiveAccessToken`), added explicit `testCtx.skip(...)` guards on interactive grants (`001`/`002`), fixed `TC_OAUTH_TOKEN_014` fallback, and aligned the 10 drifted tests + dataset with verified live contracts -> **69/69 executed passed (0 failed, 2 cleanly skipped, `16.38s`)**. | `tests/hooks/oauth/oauthHooks.ts`, `main/api/resources/data/users_oauth_dataset.json`, `tests/scenarios/users/users.me.test.ts`, `tests/scenarios/users/users.list.test.ts`, `tests/scenarios/oauth/oauth.token.test.ts`, `tests/scenarios/oauth/oauth.revoke.test.ts`, `tests/scenarios/oauth/oauth.introspect.test.ts` |

#### 3.1.5 Valentina Molina Bustillos — Modules: Data Sources, Comments & File Uploads

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| <!-- TODO --> | | | |

---

### 3.2 Maintenance of the Automated Tests

<!-- TODO: Types of maintenance performed (corrective: fix outdated expectations; adaptive: Notion API changes; perfective: readability/duplication; preventive: flaky tests, retries). -->

| Module | Test Case | Maintenance Type | Change Applied | Result After Change |
|---|---|---|---|---|
| Pages | <!-- TODO: e.g. TC_PAGES_PATCH_035 --> | <!-- Corrective / Adaptive / Perfective / Preventive --> | <!-- TODO --> | <!-- Passed / Still failing --> |
| Blocks | <!-- TODO --> | | | |
| Databases & Search | `TC_DB_POST_001`–`009`, `TC_DB_GET_001`–`007`, `TC_DB_PATCH_001`–`010`, `TC_DB_QUERY_001`–`004`, `TC_DB_DD_001`–`015`, `TC_SEARCH_001`–`009` | **Corrective / Adaptive / Perfective / Preventive** | • **Corrective:** Fixed missing `NOTION_TEST_PAGE_ID` lookup via `resolveParentPageId()`; removed local `DatabaseObjectSchema` requiring legacy `properties`; verified actual sort order and values.<br>• **Adaptive:** Aligned `POST /databases` with `initial_data_source`, `POST /search` `TC_SEARCH_003` with `filter.value: 'data_source'` (`Notion-Version: 2025-09-03`), and added `encodeURIComponent()` in `DatabasesAPI`.<br>• **Perfective:** Added `databases.update.test.ts`, `databases.data-driven.test.ts` + CSV spec, data-integrity helpers, and `[Happy Path]`/`[Smoke]`/`[Regression]` tags.<br>• **Preventive:** Added 350 ms `throttleDatabasesRequest()` in `beforeEach` + `afterAll` cleanup, and polling retries in `TC_SEARCH_009`. | Pending live `.env` execution |
| Users & OAuth | `TC_USERS_ME_006`, `TC_USERS_LIST_005–007`, `TC_OAUTH_TOKEN_005`, `TC_OAUTH_REVOKE_004/007/008`, `TC_OAUTH_INTROSPECT_008/010` | Adaptive | Aligned test assertions and `users_oauth_dataset.json` with live Notion API `2025-09-03` (`400 missing_version` on unsupported version, clamped numeric `page_size` returning `200 OK`, OAuth version-header independence) and RFC 7009/7662 empty-string handling. | Passed (10/10) |
| Users & OAuth | `TC_OAUTH_TOKEN_014` | Corrective | Filtered template `.env` placeholder `OAUTH_ACCESS_TOKEN` in `initializeOAuthContext` via `isPlaceholderSecret()` so `/v1/users/me` continuity falls back to the active workspace token instead of sending a placeholder secret. | Passed (1/1) |
| Users & OAuth | `TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002`, all 6 `Users` & `OAuth` suites | Preventive | Added `hasLiveAuthCode`/`hasLiveRefreshToken` guards with `testCtx.skip(...)` for interactive OAuth credentials and `executeWithRateLimitRetry` HTTP `429` backoff in `UsersAPI` and `OAuthAPI`. | Skipped cleanly (2/2 without live interactive codes); 0 failures across 69 executed tests |
| Users & OAuth | All 6 `Users` & `OAuth` scenario files (`71` cases) | Perfective | Organized tests into typed `describe` blocks with `[Smoke]/[P1]/[P2]/[P3]/[Regression]` tags, deduplicated hook helpers across `usersHooks.ts` and `oauthHooks.ts`, and replaced repetitive success assertions with `assertSchemaSuccessContract` + failure diagnostics. | Passed (69/69 executed; suite duration improved from `18.95s` to `16.38s`) |
| Data Sources, Comments & File Uploads | <!-- TODO --> | | | |

**Execution evidence after maintenance:**

<!-- ![Tests After Maintenance](./caps/<member>/act3_maintenance.png) -->

---

### 3.3 Coverage Review of the Implemented and Executed Tests

<!-- TODO: Explain the coverage criteria used: endpoint coverage, acceptance-criteria coverage, test-type coverage, and code coverage of core/ (from Activity #4). -->

#### 3.3.1 Endpoint Coverage

| Module | Endpoints in the API | Endpoints Automated | Coverage |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | | | |
| Databases & Search | 4 *(+1 legacy `POST /databases/:id/query`)* | 5 *(4 active `2025-09-03` + 1 legacy)* | 100% |
| Users & OAuth | 6 | 6 | 100% |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

#### 3.3.2 Planned vs. Executed Test Cases

| Module | Designed | Automated | Executed | Passed | Automation % | Pass % |
|---|---:|---:|---:|---:|---:|---:|
| Pages | | | | | | |
| Blocks | | | | | | |
| Databases & Search | 99 *(84 Lab 01 + 15 CSV)* | 54 *(50 + 4 legacy query)* | <!-- TODO: live run --> | <!-- TODO: live run --> | 54.5% | <!-- TODO: live run --> |
| Users & OAuth | 71 | 71 | 69 | 69 | 100% | 100% (69/69) |
| Data Sources, Comments & File Uploads | | | | | | |
| **Total** | | | | | | |

#### 3.3.3 Coverage Gaps and Next Steps

| Gap | Module | Action Planned |
|---|---|---|
| Restricted capability (`403 restricted_resource`) and unshared database (`404` isolation) tests | Databases & Search | Add optional secondary token (`RESTRICTED_TOKEN`) and `NOTION_UNSHARED_DB_ID` checks with conditional skip when secrets are unset. |
| Rate-limit burst (`429 rate_limited`) and full multi-page DB row queries | Databases & Search | Coordinate `POST /data_sources/:id/query` deprecation coverage vs. legacy `POST /databases/:id/query` and add an isolated burst test (`TC_DB_019` / `TC_SEARCH_016`). |
| Live execution metrics in `2.2` and `3.3.2` | Databases & Search | Execute `npm run test:databases:report` with workspace `.env` credentials and record final pass/fail metrics and screenshots. |
| Interactive single-use OAuth 2.0 browser consent `authorization_code` and live `refresh_token` exchange (`TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002`) cannot be minted headlessly in automated CI runs and therefore skip when only template credentials are present. | Users & OAuth | Provision a dedicated pre-authorized public OAuth sandbox integration with rotated refresh tokens in CI secrets, or schedule a manual release-gate workflow that accepts a short-lived interactive authorization code. |

---

<div style="page-break-after: always;"></div>

## Activity #4

1. Use GenAI to speed up the creation of unit tests, focusing on the request manager and the framework utilities, ensuring the stability of the core logic of the framework. Include the prompt and procedure used with generative AI.

---

### 4.1 Unit Tests Generated with GenAI for the Request Manager and Framework Utilities

#### 4.1.1 Scope of the Unit Tests

| Core Component | File | Unit Test File | Behaviors Covered | Owner |
|---|---|---|---|---|
| `RequestManager` | `core/api/RequestManager.ts` | `tests/unit/core/RequestManager.test.ts` | Singleton lifecycle & reset isolation, `clientCache` hit/miss reuse, `getDefaultClient()` config/headers/`validateStatus`, auth strategies (`bearer`, `basic` explicit/env/empty fallback, `none`), `omitNotionVersion`, custom & `null` `notionVersion`, `extraHeaders` merging, and request/response timing & `Logger.debug` interceptors (`_startTime`, `durationMs`) | Gabriel Guaman |
| `EnvConfig` | `core/utils/envConfig.ts` | <!-- TODO --> | <!-- TODO: defaults, missing NOTION_TOKEN throws, single load --> | |
| `Logger` | `core/utils/logger.ts` | `tests/unit/core/logger.test.ts` | Singleton initialization, default/`LOG_LEVEL`/`DEBUG` level resolution, default & custom `LOG_FILE_PATH`, dual synchronous multistreams, secret redaction paths (`[REDACTED]`), and `normalizeMeta` (`undefined`, object/primitive, `Error`) | Sebastián Pereyra |
| `LogReporter` | `core/utils/logReporter.ts` | <!-- TODO --> | <!-- TODO: NDJSON parsing, malformed lines, metrics --> | |
| `SchemaValidator` | `core/utils/schemaValidator.ts` | <!-- TODO --> | <!-- TODO: validate / assertValid --> | |
| `DataFactory` | `core/utils/dataFactory.ts` | <!-- TODO --> | <!-- TODO: formats, ranges, pick --> | |

#### 4.1.2 Prompt Used

##### Sebastián Pereyra — Logger

```text
Act as a Senior QA Automation Engineer working in TypeScript + Vitest.
Generate unit tests in tests/unit/core/logger.test.ts for core/utils/logger.ts (Logger class powered by Pino).
Requirements:
1. Mock 'pino', 'pino-pretty', and 'dotenv' completely so tests run 100% offline with zero disk log files or network calls.
2. Reset module state (vi.resetModules()) and process.env between tests because Logger stores a private static Pino instance and resolves logFilePath at load time.
3. Cover:
   - Singleton reuse across Logger.info/warn/error/debug calls
   - Log level resolution: default 'info', DEBUG='true' -> 'debug', valid trimmed/case-insensitive LOG_LEVEL priority, invalid LOG_LEVEL fallback
   - LOG_FILE_PATH resolution (default logs/test-execution.log vs custom path relative to process.cwd())
   - Pino multistream config (sync: true, mkdir: true, pino-pretty options) and secret redaction config (censor: '[REDACTED]' and secret paths like Authorization, token, NOTION_TOKEN, OAUTH_CLIENT_SECRET)
   - normalizeMeta behavior: no meta (1-arg log), object/string meta ({ meta }, msg), and Error instance ({ meta: { name, message, stack } }, msg).
4. Follow strict TypeScript (no explicit any) and the repo's ESLint/Prettier conventions.
```

##### Gabriel Marcos Guaman Ortuño — RequestManager

```text
Act as a Senior QA Automation Engineer specializing in TypeScript and Vitest.
Analyze core/api/RequestManager.ts, core/utils/envConfig.ts, and core/utils/logger.ts,
and generate a comprehensive, isolated unit test suite at tests/unit/core/RequestManager.test.ts
with zero real HTTP calls and zero filesystem side effects.

Requirements:
1. Mock axios.create via vi.mock('axios'), EnvConfig.load() via vi.spyOn, and Logger.debug via vi.spyOn.
2. Reset the private RequestManager Singleton instance in beforeEach so every test is deterministic and isolated, and restore process.env.OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET in afterEach.
3. Cover 100% of methods and decision branches:
   - Singleton enforcement (getInstance() returns identical reference; reset creates a new instance).
   - clientCache reuse for identical CustomClientOptions and separate instances for distinct options (including default no-arg getClient()).
   - getDefaultClient() setting Authorization Bearer, Notion-Version, Accept, Content-Type, baseURL, timeout, and validateStatus returning true for 200/400/401/500.
   - Auth strategies: bearer with custom token, bearer with undefined token, basic with explicit credentials (exact Base64), basic falling back to process.env.OAUTH_CLIENT_ID/OAUTH_CLIENT_SECRET, basic defaulting to empty strings when unset, and authType 'none'.
   - Header overrides: omitNotionVersion: true, custom notionVersion, notionVersion: null falling back to env default, and extraHeaders merging/overriding.
   - attachTimingInterceptors: execute registered request/response interceptor callbacks directly to verify _startTime stamping, Logger.debug messages, uppercase method formatting, undefined method fallback, rounded non-negative durationMs on TimedAxiosResponse, and missing _startTime 0ms fallback.
4. Ensure strict TypeScript compilation (npx tsc --noEmit) and zero ESLint/Prettier warnings.
```

#### 4.1.3 Generation and Validation Procedure

##### Sebastián Pereyra — Logger

1. **GenAI tool used:** Gemini (Antigravity assistant).
2. **Input provided:** `core/utils/logger.ts`, `tsconfig.json`, `eslint.config.js`, and `.prettierrc`.
3. **Storage:** `tests/unit/core/logger.test.ts` (`8` unit test cases: `UNIT_LOG_001` to `UNIT_LOG_008`).
4. **Review and adjustments:**
   - Updated the dynamic `import()` path inside `importLogger()` to `../../../core/utils/logger.js` to resolve `TS2835` under `tsconfig.json` (`"moduleResolution": "NodeNext"`).
   - Added explicit typed mock parameters on `vi.fn(...)` factories for `pino` and `pino.destination` so `tsc --noEmit` with `"strict": true` validates `.mock.calls` cleanly without `any`.
   - Added `vi.resetModules()` and `process.env` restoration in `beforeEach` / `afterEach` so module-level `dotenv.config()` and `Logger.logFilePath` re-evaluate cleanly per test case.
   - Verified zero ESLint errors/warnings on `logger.test.ts` and Prettier formatting compliance.
5. **Mocking strategy:** Mocked `pino` (`default`, `.destination`, `.multistream`, `.stdTimeFunctions.isoTime`), `pino-pretty`, and `dotenv` with `vi.mock`, plus isolated `process.env` snapshots so no real files or console side streams are created during unit runs.
6. **Execution:**

```bash
npm run test:unit:logger
# Coverage requires @vitest/coverage-v8 in devDependencies:
# npx vitest run tests/unit/core/logger.test.ts --coverage
```

##### Gabriel Marcos Guaman Ortuño — RequestManager

1. **GenAI tool used:** Google Gemini (Antigravity coding assistant).
2. **Input provided:** `core/api/RequestManager.ts`, `core/utils/envConfig.ts`, `core/utils/logger.ts`, `tsconfig.json`, and `eslint.config.js`.
3. **Storage:** Saved at `tests/unit/core/RequestManager.test.ts` (`18` isolated unit tests: `UT_REQ_MGR_001`–`UT_REQ_MGR_018`).
4. **Review and adjustments:**
   - Replaced `as any` Singleton resets with `Reflect.set(RequestManager, 'instance', undefined)` and `Reflect.get(stampedConfig, '_startTime')` to comply with ESLint `@typescript-eslint/no-explicit-any` with zero warnings.
   - Added explicit edge-branch tests (`UT_REQ_MGR_008` bearer without token, `UT_REQ_MGR_011` basic with unset env vars, `UT_REQ_MGR_018` missing HTTP `method` and missing `_startTime` fallback) so every executable line and conditional branch in `core/api/RequestManager.ts` is verified.
   - Added deterministic `performance.now` mocking and `OAUTH_CLIENT_ID` / `OAUTH_CLIENT_SECRET` save/restore in `beforeEach` / `afterEach`.
5. **Mocking strategy:**
   - `vi.mock('axios')` stubs `axios.create` with a factory returning a typed mock `AxiosInstance` whose `interceptors.request.use` and `interceptors.response.use` capture callback references for direct synchronous invocation (zero HTTP traffic).
   - `vi.spyOn(EnvConfig, 'load')` injects deterministic configuration values (`baseUrl`, `notionVersion`, `token`, `timeoutMs`) without requiring `.env` secrets.
   - `vi.spyOn(Logger, 'debug').mockImplementation(() => undefined)` prevents unit tests from writing to `logs/test-execution.log` or polluting console output.
6. **Execution & verification:**
   - `npx vitest run tests/unit/core/RequestManager.test.ts` -> **18 passed, 0 failed (`11ms` test time, `354ms` total)**.
   - `npx tsc --noEmit` -> **0 errors**.
   - `npx eslint tests/unit/core/RequestManager.test.ts` & `npx prettier --check tests/unit/core/RequestManager.test.ts` -> **0 errors, 0 warnings**.
   - *Coverage provider note:* `@vitest/coverage-v8` is not currently installed in the shared `package.json` (excluded from individual edits); manual branch-by-branch audit confirms all 6 methods and all 14 conditional branches of `core/api/RequestManager.ts` are exercised and ready for automated `--coverage` reporting once the team adds `@vitest/coverage-v8`.

```bash
npx vitest run tests/unit/core/RequestManager.test.ts
npx tsc --noEmit
```

#### 4.1.4 Results

| Component | Unit Tests | Passed | Failed | Line Coverage | Branch Coverage |
|---|---:|---:|---:|---:|---:|
| `RequestManager` | 18 | 18 | 0 | N/A (`@vitest/coverage-v8` not installed) | N/A (`@vitest/coverage-v8` not installed) |
| `EnvConfig` | | | | | |
| `Logger` | 8 | 8 | 0 | Pending (`@vitest/coverage-v8` not installed) | Pending (`@vitest/coverage-v8` not installed) |
| `LogReporter` | | | | | |
| `SchemaValidator` | | | | | |
| `DataFactory` | | | | | |
| **Total `core/`** | | | | | |

<!-- ![Unit Tests Coverage](./caps/<member>/act4_unit_coverage.png) -->

---

<div style="page-break-after: always;"></div>

## Activity #5

1. Establish a continuous integration structure for continuous development on the automation framework.
2. Include the continuous testing execution structure to automate the execution and monitoring of the tests.
3. Execute the automated tests consecutively and maintain the results.

---

### 5.1 Continuous Integration Structure

<!-- TODO: CI platform (GitHub Actions / GitLab CI), branching flow (week_X -> main), triggers. -->

#### 5.1.1 Pipeline Diagram

```mermaid
flowchart LR
    %% TODO: adjust stages
    A[Push / PR to week_X] --> B[Install dependencies]
    B --> C[Lint and format check]
    C --> D[Type check tsc --noEmit]
    D --> E[Unit tests core/]
    E --> F[Smoke tests]
    F --> G{Merge to main?}
    G -->|yes| H[Regression tests]
    H --> I[Publish reports and artifacts]
```

#### 5.1.2 Pipeline Stages

| Stage | Command | Trigger | Fails the Pipeline If |
|---|---|---|---|
| Install | `npm ci` | <!-- TODO --> | <!-- TODO --> |
| Lint | `npm run lint` / `npm run format:check` | <!-- TODO --> | <!-- TODO --> |
| Type check | `npx tsc --noEmit` | <!-- TODO --> | <!-- TODO --> |
| Unit tests | `npm run test:unit` | <!-- TODO --> | <!-- TODO --> |
| Smoke | `npm run test:smoke` | <!-- TODO --> | <!-- TODO --> |
| Regression | `npm run test:regression` | <!-- TODO --> | <!-- TODO --> |

#### 5.1.3 Pipeline Configuration File

```yaml
# TODO: .github/workflows/ci.yml or .gitlab-ci.yml
```

#### 5.1.4 Secrets Management

| Secret / Variable | Stored In | Used By |
|---|---|---|
| `NOTION_TOKEN` | <!-- TODO: repository secrets --> | <!-- TODO --> |
| `NOTION_ROOT_PAGE_ID` | <!-- TODO --> | <!-- TODO --> |
| <!-- TODO --> | | |

---

### 5.2 Continuous Testing Structure

<!-- TODO: Scheduled runs (cron), monitoring of results, notifications, report publishing (artifacts, GitHub Pages), rate-limit considerations. -->

| Element | Implementation | Details |
|---|---|---|
| Scheduled execution | <!-- TODO: cron --> | <!-- TODO --> |
| Report publishing | <!-- TODO --> | <!-- TODO --> |
| Result history | <!-- TODO --> | <!-- TODO --> |
| Notifications | <!-- TODO --> | <!-- TODO --> |
| Rate-limit handling | <!-- TODO: sequential files, throttle --> | <!-- TODO --> |

---

### 5.3 Consecutive Execution and Maintenance of the Results

#### 5.3.1 Execution History

| Run # | Date | Trigger | Suite | Total | Passed | Failed | Skipped | Duration | Link / Evidence |
|---:|---|---|---|---:|---:|---:|---:|---|---|
| `1` | | | | | | | | | |
| `2` | | | | | | | | | |
| `3` | | | | | | | | | |

#### 5.3.2 Stability Analysis (Flaky Tests)

| Test Case | Module | Run 1 | Run 2 | Run 3 | Cause | Action |
|---|---|---|---|---|---|---|
| <!-- TODO --> | | | | | | |

#### 5.3.3 Maintenance of the Results

<!-- TODO: What was fixed between runs, how reports and artifacts are retained, how failures are triaged. -->

<!-- ![CI Pipeline Run](./caps/<member>/act5_pipeline.png) -->

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 05 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | Tagged & organized all 6 `Users` & `OAuth` suites (`71` tests: 6 `[Smoke] [P1] [Regression]`, `[Regression] [P2]`, `[Regression] [P3]`, typed `describe` blocks); executed baseline run (`58/71` passed, `13` failed, `18.95s`); implemented 3 refactoring improvements (`429` `Retry-After` backoff in `UsersAPI`/`OAuthAPI`, deduplicated hooks + `assertSchemaSuccessContract` + failure diagnostics, placeholder-aware OAuth skip guards + live Notion `2025-09-03`/RFC 7009 & 7662 contract alignment -> `69/69` executed passed, `2` cleanly skipped, `0` failed in `16.38s`); authored 18 isolated unit tests for `RequestManager` (`tests/unit/core/RequestManager.test.ts`, `18/18` passed in `11ms`, zero HTTP calls). | `1.1.2`, `1.1.5`, `1.2.4`, `2.2.2`, `2.2.3`, `2.3`, `3.1.4`, `3.2`, `3.3.1`, `3.3.2`, `3.3.3`, `4.1` (`RequestManager`) | Completed — verified with Vitest (`69/69` executed scenario tests + `6/6` smoke + `18/18` unit tests), `npx tsc --noEmit`, ESLint, and Prettier. |
| **Valentina Molina Bustillos** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Karen Ivonne Cruz Alvarez** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Sebastián Pereyra** | • Standardized tagging (`[Happy Path]`, `[Negative]`, `[Boundary]`, `[E2E]`, `[Smoke]`, `[Regression]`), priority rules, and Vitest execution scripts for `Databases & Search` (`1.1`, `1.2`).<br>• Documented reporting configuration and module improvement findings (`2.1`, `2.2`, `2.3`).<br>• Documented formal specification (`databases_invalid_ids.spec.md`) and automated all 15 cases of `databases_invalid_ids.csv` in `databases.data-driven.test.ts`.<br>• Implemented `databases.update.test.ts` (`PATCH` + `in_trash` soft-delete/restore), `databasesSchemas.ts`, `CustomClientOptions`/`encodeURIComponent` support in `DatabasesAPI` & `SearchAPI`, and data-integrity assertions across all suites (`3.1.3`, `3.2`, `3.3`).<br>• Created offline GenAI unit tests for `core/utils/logger.ts` (`tests/unit/core/logger.test.ts`) (`4.1`). | • Activity #1 (`1.1.1`–`1.1.3`, `1.1.5`, `1.2.2`–`1.2.4`)<br>• Activity #2 (`2.1`–`2.3` — Databases & Search)<br>• Activity #3 (`3.1.3`, `3.2`, `3.3`)<br>• Activity #4 (`4.1` — `Logger`) | Offline unit tests (`logger.test.ts`), `tsc --noEmit`, ESLint, and Prettier verified; live Notion API runs (`2.2`, `3.2`, `3.3.2`) pending `.env` credentials. |
| **Kevin Uruchi** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |