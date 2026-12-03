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

<!-- TODO: Explain why code coverage of the application is not available (black-box, Notion is a third-party API) and which API-level coverage criteria are used instead. Reuse the three levels from Lab 05 section 3.3 (Kevin - Pages) as the team standard. -->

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
Status code coverage (%) = exercised codes / documented codes × 100
Parameter coverage (%)   = exercised parameters / documented parameters × 100
Total API coverage (%)   = <weights agreed by the team>
```

#### 1.1.3 Tooling and Automation of the Metric

<!-- TODO: How the metric is obtained (manual matrix, script in scripts/, tags + JSON report, coverage-v8 for core/). Commands used. -->

```bash
# Framework code coverage (unit project)
npm run test:coverage
```

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

### 1.2 Coverage Calculation of the Automated Tests

#### 1.2.1 Endpoint Coverage by Module

| Module | Documented Endpoints | Covered Endpoints | Coverage (%) |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | | | |
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

#### 1.2.2 Status Code and Parameter Coverage by Module

| Module | Status Codes (exercised / documented) | Status Code Coverage (%) | Parameters (exercised / documented) | Parameter Coverage (%) |
|---|---|---:|---|---:|
| Pages | | | | |
| Blocks | | | | |
| Databases & Search | | | | |
| Users & OAuth | | | | |
| Data Sources, Comments & File Uploads | | | | |
| **Total** | | | | |

#### 1.2.3 Framework Code Coverage (Unit Tests)

| File | Lines (%) | Branches (%) | Functions (%) | Statements (%) |
|---|---:|---:|---:|---:|
| `core/api/RequestManager.ts` | | | | |
| `core/utils/assertions.ts` | | | | |
| `core/utils/dataFactory.ts` | | | | |
| `core/utils/envConfig.ts` | | | | |
| `core/utils/logger.ts` | | | | |
| `core/utils/logReporter.ts` | | | | |
| `core/utils/schemaValidator.ts` | | | | |
| **All files** | | | | |

<!-- ![Coverage Report](./caps/<member>/act1_coverage.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

### 1.3 Coverage Improvement with End-to-End API Tests

<!-- TODO: Describe the E2E flows added (chained requests that pass data from one response to the next request), the endpoints and status codes they add to the metric, and the before/after comparison. -->

#### 1.3.1 New End-to-End Flows

| ID | Module | Flow (Chained Requests) | Endpoints Involved | File |
|---|---|---|---|---|
| | | | | |

#### 1.3.2 Coverage Before and After the E2E Tests

| Module | Coverage Before (%) | Coverage After (%) | Difference |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | | | |
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

<!-- ![E2E Execution](./caps/<member>/act1_e2e.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

<div style="page-break-after: always;"></div>

## Activity #2

1. Review tools to verify the API response schema.
2. Review the possibility of automating the process of obtaining the schema from the application and verifying it with the automation framework.
3. Implement schema verification in the test automation framework.

---

### 2.1 Tools to Verify the API Response Schema

<!-- TODO: Compare the options and justify the selected one. -->

| Tool | Schema Format | TypeScript Support | Advantages | Disadvantages | Fits the Framework? |
|---|---|---|---|---|---|
| Zod | TypeScript-first schemas | | | | |
| Ajv | JSON Schema | | | | |
| Joi | Joi schemas | | | | |
| OpenAPI validators (e.g. `openapi-response-validator`) | OpenAPI 3 | | | | |
| <!-- other --> | | | | | |

**Selected tool** <!-- TODO -->

---

### 2.2 Automating the Retrieval of the Schema from the Application

<!-- TODO: Analyze whether Notion publishes a machine-readable spec (OpenAPI / JSON Schema) and, if not, the alternatives (generating JSON Schema from recorded responses, converting Zod to JSON Schema, schema snapshots per Notion-Version). State whether it is possible, its limitations, and how it would plug into the framework/CI. -->

#### 2.2.1 Available Sources for the Schema

| Source | Machine-Readable? | Official? | Notes |
|---|---|---|---|
| Notion API reference (docs) | | | |
| <!-- TODO --> | | | |

#### 2.2.2 Proposed Automation Flow

```mermaid
flowchart LR
    A[Schema source] --> B[Schema retrieval / generation]
    B --> C[Schema files in the repo]
    C --> D[schemaValidator.ts]
    D --> E[Assertions in the test scenarios]
```

#### 2.2.3 Conclusion on Feasibility

<!-- TODO -->

---

### 2.3 Schema Validation Implemented in the Framework

<!-- TODO: Describe the implementation in core/utils/schemaValidator.ts and how each module uses it. -->

#### 2.3.1 Implementation

```ts
// core/utils/schemaValidator.ts
// TODO: relevant excerpt
```

#### 2.3.2 Schemas by Module and Endpoint

| Module | Endpoint | Schema (File / Name) | Tests Using It |
|---|---|---|---|
| Pages | | | |
| Blocks | | | |
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | | | |

#### 2.3.3 Results

<!-- TODO: Execution results, schema mismatches found and how they were resolved. -->

<!-- ![Schema Validation](./caps/<member>/act2_schema.png) -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

<div style="page-break-after: always;"></div>

## Activity #3

1. Review the possibility of implementing fail-fast functionality and stopping the test execution at the first failed test.
2. Review the possibility of implementing soft assertions, describing whether it is possible or not.

---

### 3.1 Fail Fast (Stop at the First Failed Test)

<!-- TODO: Is it supported by Vitest (bail option / --bail CLI flag)? How it behaves with the unit and scenarios projects, in which cases it is useful (smoke in CI) and in which it is not (regression / nightly). -->

#### 3.1.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | |
| Configuration (CLI / config file) | |
| Behavior with parallel files | |
| Recommended suites | |
| Not recommended suites | |

#### 3.1.2 Implementation and Evidence

```bash
# TODO: command used
```

<!-- ![Fail Fast](./caps/<member>/act3_failfast.png) -->

#### 3.1.3 Conclusion

<!-- TODO: Possible / not possible and why. -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

### 3.2 Soft Assertions

<!-- TODO: Is it supported (expect.soft in Vitest)? Difference with hard assertions, where it adds value (validating several fields of the same response) and where it does not (preconditions, chained E2E steps). -->

#### 3.2.1 Feasibility Analysis

| Aspect | Finding |
|---|---|
| Native support in the runner | |
| Interaction with the custom assertions (`core/utils/assertions.ts`) | |
| Interaction with schema validation | |
| Effect on reports | |

#### 3.2.2 Implementation and Evidence

```ts
// TODO: example test using soft assertions
```

<!-- ![Soft Assertions](./caps/<member>/act3_soft.png) -->

#### 3.2.3 Conclusion

<!-- TODO: Possible / not possible and why. -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

<div style="page-break-after: always;"></div>

## Activity #4

1. Review the possibility of running the tests in parallel.
2. Run the automated tests in parallel.
3. Review the results after the parallel execution and comment on difficulties or points to improve (such as dependencies or data collisions).

---

### 4.1 Feasibility of Parallel Execution

<!-- TODO: Levels of parallelism available in Vitest (files in parallel through workers/pools, tests in parallel inside a file with concurrent), current configuration in vitest.config.mts and constraints of the Notion API (rate limit per integration ~3 req/s, shared workspace and parent pages). -->

| Level | Mechanism | Current Configuration | Applicable? |
|---|---|---|---|
| Between test files | | | |
| Between tests of the same file | | | |
| Between CI jobs | | | |

---

### 4.2 Parallel Execution of the Automated Tests

```bash
# TODO: sequential vs parallel commands used
```

| Run | Mode | Workers | Total Tests | Passed | Failed | Skipped | Duration |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | Sequential | 1 | | | | | |
| 2 | Parallel | | | | | | |
| 3 | Parallel | | | | | | |

<!-- ![Parallel Execution](./caps/<member>/act4_parallel.png) -->

---

### 4.3 Results Analysis After the Parallel Execution

#### 4.3.1 Difficulties Found

| Test Case | Module | Problem | Category | Cause | Proposed Fix |
|---|---|---|---|---|---|
| | | | Dependency between tests / Data collision / Rate limit (429) / Shared state | | |

#### 4.3.2 Points to Improve

<!-- TODO -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

<div style="page-break-after: always;"></div>

## Activity #5

1. Perform a full review of the state of the automation framework, its results, debugging capabilities, reporting functionality, continuous integration and automated continuous test execution.

---

### 5.1 Full Review of the Automation Framework

#### 5.1.1 Framework State

<!-- TODO: Current architecture (core / main / tests), modules, number of tests and status of each layer. -->

| Area | State | Strengths | Points to Improve |
|---|---|---|---|
| Architecture (`core`, `main`, `tests`) | | | |
| Request Manager | | | |
| Utilities (logger, data factory, assertions, schema validator, env config) | | | |
| Test organization and tags | | | |
| Code quality (TypeScript, ESLint, Prettier) | | | |

#### 5.1.2 Results

| Module | Total Tests | Passed | Failed | Skipped | Pass Rate (%) |
|---|---:|---:|---:|---:|---:|
| Pages | | | | | |
| Blocks | | | | | |
| Databases & Search | | | | | |
| Users & OAuth | | | | | |
| Data Sources, Comments & File Uploads | | | | | |
| Unit tests (`core`) | | | | | |
| **Total** | | | | | |

#### 5.1.3 Debugging Capabilities

<!-- TODO: Logs (pino, logs/test-execution.log, logReporter), request/response details on failure, Vitest UI, running a single test, debugging in the IDE. -->

#### 5.1.4 Reporting Functionality

<!-- TODO: HTML (reports/html), JUnit (reports/junit.xml), JSON (reports/test-results.json), summary script, coverage report. -->

#### 5.1.5 Continuous Integration

<!-- TODO: State of .github/workflows/ci.yml (quality, smoke, regression jobs, artifacts, secrets and variables). -->

#### 5.1.6 Automated Continuous Test Execution

<!-- TODO: Triggers (push, pull request, nightly cron, workflow_dispatch), history of runs and stability. -->

| Run | Date | Trigger | Suite | Result | Duration | Link |
|---|---|---|---|---|---|---|
| | | | | | | |

<!-- ![CI Pipeline Run](./caps/<member>/act5_pipeline.png) -->

#### 5.1.7 Conclusions and Next Steps

<!-- TODO -->

#### Kevin Uruchi Coarite - Pages

<!-- TODO -->

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 06 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Valentina Molina Bustillos** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Karen Ivonne Cruz Alvarez** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Sebastián Pereyra** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Kevin Uruchi** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
