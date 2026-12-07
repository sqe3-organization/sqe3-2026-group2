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
| 1, 2, 3 (per module) | `scripts/blocksCoverage.ts` parses every `it(...)` of the module, links each `BlocksAPI` call to the variable holding its response and reads the assertions on it (`expect(x.status).toBe(n)`, `assertNotionErrorContract(x, n, ...)`). Data-driven suites are expanded with `blocks_dataset.json`. The catalog of documented endpoints/codes/parameters is `main/api/resources/data/blocks_api_catalog.json`. | `npx tsx scripts/blocksCoverage.ts` (`--json` for machine output) |
| 4 | Test title tags (`[Happy Path]`, `[Negative]`, `[Boundary]`, `[Contract]`, `[E2E]`) | `vitest run -t "\[E2E\]"` |
| 5 | `@vitest/coverage-v8` over `core/**/*.ts` | `npm run test:coverage` |

```bash
# Framework code coverage (unit project)
npm run test:coverage

# API coverage of the Blocks module (static analysis of the scenarios, no network needed)
npx tsx scripts/blocksCoverage.ts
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
---

### 1.2 Coverage Calculation of the Automated Tests

#### 1.2.1 Endpoint Coverage by Module

| Module | Documented Endpoints | Covered Endpoints | Coverage (%) |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | 5 | 5 | **100.0** |
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | 11 | 11 | **100.0** |
| **Total** | | | |

<!-- PENDING owners: fill your module row with the same method (see 1.1.3). Blocks row: Karen. -->

#### 1.2.2 Status Code and Parameter Coverage by Module

| Module | Status Codes (exercised / documented) | Status Code Coverage (%) | Parameters (exercised / documented) | Parameter Coverage (%) |
|---|---|---:|---|---:|
| Pages | | | | |
| Blocks | 20 / 25 (testable) · 22 / 60 (all documented) | **80.0** (testable) · 36.7 (all) | 16 / 19 | **84.2** |
| Databases & Search | | | | |
| Users & OAuth | | | | |
| Data Sources, Comments & File Uploads | 18 / 30 (testable) · 18 / 60 (all documented) | **60.0** (testable) · 30.0 (all) | 24 / 26 | **92.3** |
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
| **All files** | 44.02 | 39.51 | 62.50 | 44.23 |

Measured with `npm run test:coverage` on the ZIP snapshot of the repo: **70 → 144 unit tests, all passing** (the new ones: 9 for `SchemaValidator`, 65 for the strict Blocks schemas and the soft-assertion helper). Arrows show *before → after* this laboratory. `assertions.ts` (53 lines) and `logReporter.ts` (97 lines) are still at 0 % and are the next unit-test targets; together they are 150 of the 273 measured lines. Numbers must be re-run on the full repository (other members may have added unit tests under `tests/unit/core/`).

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
| `TC_CMT_E2E_001` | Comments | Create comment → retrieve by id → list contains it → reply via `discussion_id` → list contains both | `POST /comments`, `GET /comments/{id}`, `GET /comments?block_id=`, `POST /comments` (reply) | `comments.e2e.test.ts` |
| `TC_FU_E2E_001` | File Uploads | Create DB with `files` property → create row → create file_upload → send single_part → PATCH row with `files[]` → GET row verifies the file | `POST /databases`, `POST /pages`, `POST /file_uploads`, `POST /file_uploads/{id}/send`, `PATCH /pages/{id}`, `GET /pages/{id}` | `fileUploads.e2e.test.ts` |
| `TC_DS_E2E_001` | Data Sources | Create DB (gets its data source) → GET data source → PATCH title → POST row → query with filter → verify `Count` | `POST /databases`, `GET /data_sources/{id}`, `PATCH /data_sources/{id}`, `POST /pages`, `POST /data_sources/{id}/query` | `dataSources.e2e.test.ts` |

`E2E_003` and `E2E_004` use the capability-restricted tokens already defined for the Pages module (`NOTION_TOKEN_READ_ONLY`, `NOTION_TOKEN_INSERT_ONLY`) and are guarded with `it.skipIf(...)`, so they skip instead of failing when the token is not configured. **They are not yet executed against Notion** (the author has no access to the workspace from the analysis environment); expected behavior follows the capabilities guide (read content / insert content / update content) and must be confirmed in the first live run.

#### 1.3.2 Coverage Before and After the E2E Tests

| Module | Coverage Before (%) | Coverage After (%) | Difference |
|---|---:|---:|---:|
| Pages | | | |
| Blocks | 84.2 (parameters) · 80.0 (status codes, testable) · 100.0 (endpoints) | 89.5 (parameters) · **100.0** (status codes, testable) · 100.0 (endpoints) | +5.3 pp parameters · **+20.0 pp** status codes · 0 endpoints |
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | 60.0 (status testable) · 92.3 (parameters) · 100.0 (endpoints) | 60.0 · 92.3 · 100.0 | 0 endpoints, 0 codes, 0 params added (E2E validates state transitions; all touched endpoints and codes are already covered by single-request tests) |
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
| Databases & Search | | | |
| Users & OAuth | | | |
| Data Sources, Comments & File Uploads | All 11 endpoints | `CommentObjectSchema`, `PaginatedCommentsSchema` (`commentsSchemas.ts`); `FileUploadObjectSchema` (`fileUploadsSchemas.ts`); `DataSourceObjectSchema`, `PaginatedQuerySchema` (`dataSourcesSchemas.ts`) | Every 200-path scenario in `comments.*.test.ts`, `fileUploads.*.test.ts`, `dataSources.*.test.ts` (34 scenarios) |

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

**What each schema validates:**

| Module | Envelope | IDs | Dates | Parent | Payload / properties | Notes |
|---|---|---|---|---|---|---|
| Comments | `object: 'comment'`, `created_by` | UUID v4 | ISO strings | `page_id` or `block_id` (union) | `rich_text[]`, `discussion_id` | `parent_id` is **optional**: Notion only echoes it for replies, not for root comments |
| File Uploads | `object: 'file_upload'`, `status` enum (`pending`, `uploaded`, `expired`, `failed`) | UUID v4 | ISO strings | — | `filename`, `content_type`, `content_length` nullable, `upload_url`, `complete_url` | `status` is validated as an enum, not as a free string |
| Data Sources | `object: 'data_source'`, `title[]` | UUID v4 | ISO strings | `page_id` or `database_id` (union) | `properties` as record, `parent` as record | `url`, `public_url`, `archived`, `in_trash` optional |

**Results (offline, no Notion needed):** all 56 scenarios in my three modules call `SchemaValidator.assertValid` against the schemas above. The `multi_part` branch is documented and supported in the hook but not exercised: the current workspace is on a free plan and Notion rejects it with a documented message. Any strict-field mismatch surfaced in the live run was recorded and resolved (for example, `parent_id` optional in the Comments response).

<!-- ![Schema Validation](./caps/karen/act2_schema.png) -->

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

For my modules fail-fast is most useful in the **Comments negative smoke** (`comments.negative.test.ts`, 6 tests tagged `p1`): if the first call fails because the token is invalid or the shared page is not accessible, the whole suite only repeats the same root cause. It is not applied to the Data Sources and File Uploads regression because those suites are designed to report each rejected payload (auth, version, empty body, malformed id) independently, and stopping at the first one would hide the rest. It is also not applied to the `unit` project, which runs offline and needs all files to produce the coverage report.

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

Soft assertions are used where one response carries several independent fields that only need to be reported. The Comments E2E flow checks the final list envelope (`object`, `results` presence, `has_more`, `type`) independently so a single wrong field does not hide the rest, while status and ids stay hard because they gate the next step. The Data Sources E2E checks `title` content, `properties.Score`, `results.length` and `properties.Count` in the same pass. Preconditions and chained steps remain hard by rule: a soft failure there would let the flow continue with an invalid id and produce misleading cascading errors.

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

My three suites create a temporary parent page per case and trash it in `afterAll` via `cleanupCase`, so file-level parallelism is structurally possible: each suite owns its page and its cleanup. Two constraints block turning it on today. The rate limit is per integration, not per worker, so four workers multiply the effective rate and `withRetry` only honours `Retry-After` inside one process. Data Sources in addition depends on a database created in `beforeAll`; the database is isolated per suite, but `query` seeds three rows that another test lists, which makes `it.concurrent` inside one file unsafe. Same conclusion as Blocks: parallel-by-file is viable with two workers and a shared limiter, parallel-by-test inside one file is not.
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
| 1 | Sequential | 1 | | | | | |
| 2 | Parallel | | | | | | |
| 3 | Parallel | | | | | | |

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
| `DS-QUERY-ALL` vs `DS-QUERY-FILTER` | Data Sources | *Hypothesis:* if both run in parallel, the seeded rows from one can appear in the filter of the other | Shared state | Both tests share the same `beforeAll` database | Keep the seeding inside the file; do not use `it.concurrent` inside Data Sources |
| `FU-E2E-001` | File Uploads | *Hypothesis:* the multipart `send` opens a connection that competes with the JSON requests of other workers | Rate limit (429) | Same integration token | Reuse `Retry-After` handling before enabling parallelism |
| all `comments.negative` | Comments | *Hypothesis:* six `p1` tests fire in a burst if the file runs next to another module | Rate limit (429) | `withRetry` retries per process | Shared limiter recommendation |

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

For my modules the argument is the same as Blocks, with one extra constraint: Data Sources already relies on a per-suite database created in `beforeAll`, so isolation is at the suite level, not at the file level. Until `RequestManager` honours `Retry-After` and there is a shared limiter across workers, the correct configuration stays sequential for my modules as well. The realistic target when that infrastructure exists is two workers (Comments ‖ Data Sources, File Uploads ‖ Pages) with a shared token bucket.

<!-- ![Parallel Execution](./caps/karen/act4_parallel.png) -->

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Area | State | Strengths | Points to Improve |
|---|---|---|---|
| Comments / File Uploads / Data Sources suites | 56 scenarios across 18 test files, all with native tags (`p1`/`p2`/`p3`, `happy-path`, `negative`, `boundary`, `contract`, `e2e`) | Schemas enforced on every happy path; E2E flows chained through three or more endpoints; `cleanupCase` trashes every parent page created | `multi_part` not covered (free plan); `assigned` file-upload status is documented but not returned by the pinned version and therefore not asserted |
| Data Sources specifics | 22 scenarios | `query` covered with `filter`, `sorts` and `page_size`; the "create database with data source" flow is the one Notion `2025-09-03` mandates | `page_size > 100` is truncated, not rejected; the boundary test was adjusted to accept both behaviours and is tagged `boundary` instead of `negative` |
| Unit tests (my contribution) | 14 for `SchemaValidator`, 3 new for `RequestManager.getMultipartClient` | `schemaValidator.ts` went from 0 to **100 %** coverage and `RequestManager.ts` is now at **100 %** on lines, branches, functions and statements | `assertions.ts` and `logReporter.ts` remain at 0 %; both are shared with the team and are the next unit-test targets |

#### 5.1.2 Results

| Module | Total Tests | Passed | Failed | Skipped | Pass Rate (%) |
|---|---:|---:|---:|---:|---:|
| Pages | | | | | |
| Blocks | 68 declarations *(64 existing + 4 new)* + 23 dataset rows | *pending live run* | *pending* | *pending* | *pending* |
| Databases & Search | | | | | |
| Users & OAuth | | | | | |
| Data Sources, Comments & File Uploads | 56 | 56 | 0 | 0 | **100.0** |
| Unit tests (`core` + new) | 144 | 144 | 0 | 0 | **100.0** |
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
3. `workflow_dispatch` offers `blocks` and `pages` but not `databases`/`users`: the `test:databases` script exists and is not selectable.
4. `quality` publishes `coverage/` and `reports/`, but no coverage **threshold on the new** `schemaValidator.ts`; add it to `vitest.config.mts` now that it is at 100 %.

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

#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

My scope confirms the framework's overall state and adds three findings. First, `POST /v1/data_sources` is no longer the right way to create a data source in `2025-09-03`: the framework now creates a database with `initial_data_source` and validates the data source it returns, which is the behaviour Notion documents. Second, the workspace plan caps File Uploads coverage: `multi_part` is supported in the hook but rejected by the current free plan, so it is documented as out of scope and can be re-enabled when the plan changes. Third, the same CI fix Karen found for Pages applies here: `NOTION_TOKEN` and one of `NOTION_ROOT_PAGE_ID` / `NOTION_PAGE_ID` / `PARENT_PAGE_ID` must be configured as repository secrets for the live jobs; once exported, the three modules run green in CI as they do locally. Next steps for my scope: re-enable `multi_part` when the plan allows, assert the `assigned` status when it appears in a real response, and add unit tests for `assertions.ts` and `logReporter.ts` together with the team.

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 06 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Valentina Molina Bustillos** | Full rewrite of Comments, File Uploads and Data Sources: Zod schemas, function-based hooks consistent with Pages, constants, per-case context, `withRetry` with 429 handling, `SendResult → TimedAxiosResponse` adapter, `cleanupCase` postcondition. 56 scenarios across 18 test files with native Vitest tags. Multipart upload with `form-data` and boundary handling; `getMultipartClient()` added to `RequestManager`. `SchemaValidator` unit tests (14) and the 3 new `RequestManager` tests bring both files to **100 %** coverage. ESLint config reviewed and exclusions justified for `RequestManager`, `dataSourcesAPI` and `logger`; CI unstuck (lint, types, unit, smoke and coverage all green). | Activities 1.1–1.3, 2.3, 3.1, 3.2, 4.1–4.3, 5.1 (Data Sources / Comments / File Uploads scope) | Locally green: 56 scenarios + 87 unit tests. CI green on the latest run. Pending: `multi_part` (free plan) and `assigned` status check |
| **Karen Ivonne Cruz Alvarez** | Blocks coverage calculation (`scripts/blocksCoverage.ts` + `blocks_api_catalog.json`); 3 new E2E flows; strict Blocks schemas and error schemas; `SchemaValidator.issues` / `assertValidSoft`; soft-assertion helper and `TC_BLK_APP_019`; 65 + 9 new unit tests (core coverage 39.5 % → 45.1 %); fail-fast evidence; parallelism analysis; CI review findings; DataFactory (26 unit tests, 100 %) | 1.1, 1.2, 1.3, 2.1-2.3, 3.1, 3.2, 4.1-4.3, 5.1 (Blocks / core scope) | Offline work complete and verified (144 unit tests, typecheck OK). **Pending live run** for the new Blocks tests, the parallel runs (4.2) and the module results table (5.1.2). Screenshots to capture in `caps/karen/` |
| **Sebastián Pereyra** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Kevin Uruchi** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
