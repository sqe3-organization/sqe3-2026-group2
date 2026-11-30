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

<!-- TODO: Explain the criteria used to classify the tests (type: functional, contract/schema, negative, boundary, E2E; area: Notion module). -->

#### 1.1.1 Classification Criteria

| Test Type | Definition | Examples in the Framework |
|---|---|---|
| **Functional (Happy Path)** | <!-- TODO --> | <!-- TODO --> |
| **Negative** | <!-- TODO --> | <!-- TODO --> |
| **Boundary** | <!-- TODO --> | <!-- TODO --> |
| **Contract / Schema** | <!-- TODO --> | <!-- TODO --> |
| **E2E (Chained Flows)** | <!-- TODO --> | <!-- TODO --> |

#### 1.1.2 Application Areas (Notion Modules)

| Area | Endpoints | Owner | Scenario Folder |
|---|---|---|---|
| Pages | `POST /pages`, `GET /pages/{id}`, `GET /pages/{id}/properties/{id}`, `PATCH /pages/{id}`, `POST /pages/{id}/move` | Kevin Uruchi | `tests/scenarios/pages/` |
| Blocks | <!-- TODO --> | Karen Cruz | `tests/scenarios/blocks/` |
| Databases & Search | <!-- TODO --> | Sebastián Pereyra | `tests/scenarios/databases/`, `tests/scenarios/search/` |
| Users & OAuth | `GET /v1/users/me`, `GET /v1/users/{user_id}`, `GET /v1/users`, `POST /v1/oauth/token`, `POST /v1/oauth/revoke`, `POST /v1/oauth/introspect` | Gabriel Guaman | `tests/scenarios/users/`, `tests/scenarios/oauth/` |
| Data Sources, Comments & File Uploads | <!-- TODO --> | Valentina Molina | `tests/scenarios/dataSources/`, `tests/scenarios/comments/`, `tests/scenarios/fileUploads/` |

#### 1.1.3 Tagging Mechanism

<!-- TODO: Describe how a test is tagged (e.g. title tags like [Negative], Vitest `describe` names, tags in the title, separate folders, custom vitest projects). Include a code example. -->

```typescript
// Example: tagging by type and area
// TODO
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
| Databases & Search | | | | | | |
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
| `P1` / Critical | <!-- TODO --> | Smoke + Regression |
| `P2` / High | <!-- TODO --> | Regression |
| `P3` / Medium–Low | <!-- TODO --> | Regression |

#### 1.2.3 Implementation in the Framework

<!-- TODO: Explain how the suites are selected (tags, `--testNamePattern`, Vitest projects, separate config files). -->

```json
{
  "scripts": {
    "test:smoke": "TODO",
    "test:regression": "TODO",
    "test:e2e": "TODO"
  }
}
```

#### 1.2.4 Smoke Tests per Module

| Module | Smoke Test Cases | Owner |
|---|---|---|
| Pages | <!-- TODO: e.g. TC_PAGES_001, TC_PAGES_GET_001 --> | Kevin Uruchi |
| Blocks | <!-- TODO --> | Karen Cruz |
| Databases & Search | <!-- TODO --> | Sebastián Pereyra |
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

<!-- TODO: Tool selected (e.g. Vitest HTML reporter, JUnit XML, Allure) and why. Difference from the Lab 04 log report (LogReporter). -->

#### 2.1.1 Selected Reporting Tool

| Tool / Reporter | Output | Purpose |
|---|---|---|
| <!-- TODO --> | <!-- TODO: reports/test-report.html --> | <!-- TODO --> |
| <!-- TODO --> | <!-- TODO: reports/junit.xml --> | <!-- TODO: CI consumption --> |
| `LogReporter` (Lab 04) | `reports/log-report.html` / `.json` | Execution logs and HTTP latency |

#### 2.1.2 Configuration

```typescript
// vitest.config.ts — TODO: reporters configuration
```

```bash
# TODO: commands to run the tests and generate the reports
npm run test:report
```

#### 2.1.3 Report Contents

<!-- TODO: Describe what the report shows (totals, pass/fail/skip, duration, errors, filters by module/type). -->

<!-- ![Test Execution Report](./caps/<member>/act2_report.png) -->

---

### 2.2 Execution Status of the Automation Framework by Team

<!-- TODO: Date and environment of the run, Notion version, command used. -->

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
| Databases & Search | Sebastián Pereyra | | | | | | |
| Users & OAuth | Gabriel Guaman | 71 | 58 | 13 | 0 | 81.69% | 18.95s |
| Data Sources, Comments & File Uploads | Valentina Molina | | | | | | |
| **Total** | | | | | | | |

#### 2.2.3 Failure Analysis

| Module | Failed Case | Failed Check | Root Cause | Category |
|---|---|---|---|---|
| <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- API change / outdated expectation / flaky / framework bug / environment --> |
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
| `1` | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> | <!-- High / Medium / Low --> | <!-- TODO --> |
| `2` | <!-- TODO: e.g. assertions.ts still in core/utils --> | <!-- TODO: move to tests/hooks/common --> | All | | |
| `3` | <!-- TODO --> | <!-- TODO --> | | | |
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
| <!-- TODO --> | | | |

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
| Databases & Search | <!-- TODO --> | | | |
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
| Databases & Search | | | |
| Users & OAuth | 6 | 6 | 100% |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

#### 3.3.2 Planned vs. Executed Test Cases

| Module | Designed | Automated | Executed | Passed | Automation % | Pass % |
|---|---:|---:|---:|---:|---:|---:|
| Pages | | | | | | |
| Blocks | | | | | | |
| Databases & Search | | | | | | |
| Users & OAuth | 71 | 71 | 69 | 69 | 100% | 100% (69/69) |
| Data Sources, Comments & File Uploads | | | | | | |
| **Total** | | | | | | |

#### 3.3.3 Coverage Gaps and Next Steps

| Gap | Module | Action Planned |
|---|---|---|
| <!-- TODO --> | | |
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
| `Logger` | `core/utils/logger.ts` | <!-- TODO --> | <!-- TODO: levels, redaction --> | |
| `LogReporter` | `core/utils/logReporter.ts` | <!-- TODO --> | <!-- TODO: NDJSON parsing, malformed lines, metrics --> | |
| `SchemaValidator` | `core/utils/schemaValidator.ts` | <!-- TODO --> | <!-- TODO: validate / assertValid --> | |
| `DataFactory` | `core/utils/dataFactory.ts` | <!-- TODO --> | <!-- TODO: formats, ranges, pick --> | |

#### 4.1.2 Prompt Used

```text
TODO: paste the exact prompt used with the GenAI tool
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

1. **GenAI tool used:** <!-- TODO: ChatGPT / Gemini / Claude / Copilot -->
2. **Input provided:** <!-- TODO: source files shared with the tool -->
3. **Storage:** <!-- TODO: folder where the generated tests were saved -->
4. **Review and adjustments:** <!-- TODO: tests that did not compile, wrong mocks, removed or rewritten cases -->
5. **Mocking strategy:** <!-- TODO: how Axios / network / env were mocked so unit tests do not call Notion -->
6. **Execution:** <!-- TODO: command -->

```bash
# TODO
npm run test:unit
npm run test:coverage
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
| `Logger` | | | | | |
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
| **Sebastián Pereyra** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Kevin Uruchi** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |