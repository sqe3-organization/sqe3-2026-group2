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

Every automated case is classified along two axes: the **application area** (the Notion module it exercises, which maps one-to-one to a folder in `tests/scenarios/`) and the **test type** (what the case is designed to prove, written in its title as `[Type]`). Area is carried by the folder, type by the title tag, so any case can be located and filtered with either.

#### 1.1.1 Classification Criteria


| Test Type | Definition | Examples in the Framework |
|---|---|---|
| **Functional (Happy Path)** — Databases & Search | Validates standard successful operations (`200 OK`) with valid payloads, verifying response structure, persisted values, and data integrity. | `TC_DB_POST_001` (create database + GET persistence), `TC_DB_GET_001` (retrieve database), `TC_DB_PATCH_001` (update title), `TC_DB_PATCH_003` (trash & restore), `TC_SEARCH_001`–`004` |
| **Functional (Happy Path)** — Blocks | Valid request with valid credentials and data; verifies the documented success behavior (status, body shape and persistence via a follow-up GET). | `TC_BLK_APP_001` append a paragraph and verify it with GET; `TC_BLK_UPD_002` toggle a `to_do` and verify persistence |
| **Negative** — Databases & Search | Validates rejection of invalid authentication (`401`), missing `Notion-Version` (`400 missing_version`), malformed JSON (`400 invalid_json`), invalid UUIDs/filters (`400 validation_error`), and nonexistent resources (`404 object_not_found`). | `TC_DB_POST_004`–`009`, `TC_DB_GET_003`–`006`, `TC_DB_PATCH_006`–`009`, `TC_SEARCH_007`–`008`, `TC_DB_DD_001`–`012` (`databases_invalid_ids.csv`) |
| **Negative** — Blocks | Invalid auth, missing/unsupported headers, malformed IDs or bodies, non-existent resources; verifies the error contract (status + Notion `code`). | `TC_BLK_GET_004a` forged Bearer → 401; `TC_BLK_DEL_007` unknown UUID → 404; `TC_BLK_UPD_010` malformed JSON → 400 `invalid_json` |
| **Boundary** — Databases & Search | Evaluates edge inputs and limits: empty titles (`[]`), empty `PATCH` bodies (`{}`), compact 32-char vs. canonical 36-char UUIDs, trailing-slash empty IDs, `page_size=1`, Unicode/emoji strings, and oversized (>250 chars) IDs. | `TC_DB_POST_003`, `TC_DB_GET_002`, `TC_DB_GET_007`, `TC_DB_PATCH_004`–`005`, `TC_DB_QUERY_002`, `TC_SEARCH_005`–`006`, `TC_DB_DD_013`–`015` |
| **Boundary** — Blocks | Values on the edge of a documented limit: 100-block batch, 2000-char rich text, nesting depth, 31/32-char IDs, nil UUID, archive/unarchive state. | `TC_BLK_APP_013` 101 blocks → 400; `TC_BLK_APP_014a/b` 2000 vs 2001 chars; `TC_BLK_APP_016` 31-char hex ID |
| **Contract / Schema** — Databases & Search | Enforces strict Zod v4 schemas (`DatabaseObjectSchema`, `SearchListSchema`, `NotionErrorSchema`), JSON headers, traceability headers, and latency SLAs across every request. | Embedded cross-cuttingly in all 54 **Databases & Search** tests via `assertDatabaseIntegrity()`, `assertDatabaseErrorContract()`, and `SchemaValidator.assertValid()` |
| **Contract / Schema** — Blocks | Response validated against a Zod schema and common headers/SLA (`BlockObjectSchema`, `PaginatedBlockListSchema`, `assertCommonHeadersAndSla`). In Blocks the schema checks are embedded in the Happy Path and Negative cases rather than written as separate cases. | `SchemaValidator.assertValid(BlockObjectSchema, res.data)` inside `TC_BLK_GET_001`; `assertNotionErrorContract` in every negative case |
| **E2E (Chained Flows)** — Databases & Search | Multi-step workflows chaining creation, retrieval, update/mutation, search discovery with eventual-consistency polling, error-state invariance, and trash teardown. | `TC_DB_PATCH_010` (rejected `PATCH` leaves DB state unaltered in `GET`), `TC_SEARCH_009` (Create → Poll `POST /search` → Archive `in_trash: true`) |
| **E2E (Chained Flows)** — Blocks | Several endpoints chained in one scenario, each step depending on the previous one. | `TC_BLK_DEL_012` Append → List → Retrieve → Update → Delete → Verify `in_trash`; `TC_BLK_DEL_013` ordered insert + trash/restore; `TC_BLK_CHL_015` paginated tree traversal |

#### 1.1.2 Application Areas (Notion Modules)

| Area | Endpoints | Owner | Scenario Folder |
|---|---|---|---|
| Pages | `POST /pages`, `GET /pages/{id}`, `GET /pages/{id}/properties/{id}`, `PATCH /pages/{id}`, `POST /pages/{id}/move` | Kevin Uruchi | `tests/scenarios/pages/` |
| Blocks | `PATCH /blocks/{id}/children`, `GET /blocks/{id}`, `GET /blocks/{id}/children`, `PATCH /blocks/{id}`, `DELETE /blocks/{id}` | Karen Cruz | `tests/scenarios/blocks/` |
| Databases & Search | `POST /databases`, `GET /databases/:id`, `PATCH /databases/:id`, `POST /databases/:id/query` *(legacy name, resolved through `POST /data_sources/:id/query`)*, `POST /search` | Sebastián Pereyra | `tests/scenarios/databases/`, `tests/scenarios/search/` |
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

A test carries its metadata in its **title**, so no extra tooling is needed and the tags are visible in every report (console, HTML, JUnit). The convention is:

`<CASE_ID> - [<Type>] <@suite tag> <@priority tag> <description>`

| Tag | Meaning | Used for |
|---|---|---|
| `[Happy Path]` `[Negative]` `[Boundary]` `[Contract]` `[E2E]` | Test type | Reporting and `--testNamePattern` selection (e.g. `\[E2E\]`) |
| `@smoke` | Member of the smoke suite | `npm run test:smoke` |
| `@P1` `@P2` `@P3` | Priority | `npm run test:p1`, risk-based reporting |
| Folder `tests/scenarios/<area>/` | Application area | `npm run test:blocks`, per-module summary |

```typescript
// Example from tests/scenarios/blocks/blocks.append.test.ts
// type = [Happy Path], suite = @smoke, priority = @P1, area = blocks/ folder
it('TC_BLK_APP_001 - [Happy Path] @smoke @P1 Append a single paragraph block and verify persistence via GET (200 OK)', async () => {
  // ...
});

// Data-driven cases take their type from the dataset and share one priority tag
it(`${testCase.caseId} - [${testCase.category}] @P3 ${testCase.description}`, async () => {
  // ...
});
```

Selecting by tag was verified with a throw-away spec: with `--testNamePattern=@smoke` only the matching `it` runs, and the `beforeAll` hook of a `describe` whose tests are all filtered out does **not** run, so a smoke run does not provision Notion blocks for suites it will skip.

#### 1.1.4 Organization Diagram

```mermaid
flowchart LR
    A[tests/scenarios] --> P[pages]
    A --> B[blocks]
    A --> D[databases / search]
    A --> U[users / oauth]
    A --> V[dataSources / comments / fileUploads]
    B --> B1[blocks.append]
    B --> B2[blocks.get]
    B --> B3[blocks.children]
    B --> B4[blocks.update]
    B --> B5[blocks.delete]
    B1 & B2 & B3 & B4 & B5 --> T{Title tags}
    T --> T1["[Happy Path] [Negative] [Boundary] [E2E]"]
    T --> T2["@smoke / @P1 @P2 @P3"]
    T2 --> S1[Smoke suite]
    T2 --> S2[Regression suite]
```

#### 1.1.5 Distribution of Tests by Type and Area

| Area | Happy Path | Negative | Boundary | Contract | E2E | Total |
|---|---:|---:|---:|---:|---:|---:|
| Pages | 22 | 47 | 6 | 0 (embedded) | 20 | 95 |
| Blocks | 16 | 27 | 15 | 0 ¹ | 3 | 61 ² |
| Databases & Search | 11 | 30 | 11 | 0 *(cross-cutting in 54)* | 2 | 54 |
| Users & OAuth | 11 | 34 | 22 | 0 | 4 | 71 |
| Data Sources, Comments & File Uploads | | | | | | |
| **Total** | | | | | | |

¹ Schema/contract assertions are embedded in the Happy Path and Negative cases of Blocks.  
² Static count of `it(...)` cases in `tests/scenarios/blocks/` (append 17, children 11, delete 13, get 9, update 11). The `describe` blocks driven by `blocks_dataset.json` add further cases at run time (one per dataset entry); they are tagged `@P3`.

#### Kevin Uruchi Coarite - Pages

The Pages module follows the same three level structure used by the whole framework. The **area** is the folder, the **endpoint** is the file and the **test type** is a Vitest tag that every test carries. Stateless cases and chained E2E flows live in their own files because they have a different setup. Stateless cases need no preconditions and E2E flows share state between steps.

##### Folder Structure

```text
tests/
├── hooks/pages/
│   ├── pagesContext.ts          # Case context, soft checks (check / assertChecks), variables
│   └── pagesHooks.ts            # Transport with retry, data builders, shared assertions
└── scenarios/pages/
    ├── pages.post.test.ts       # POST /v1/pages
    ├── pages.get.test.ts        # GET /v1/pages/{page_id}
    ├── pages.property.test.ts   # GET /v1/pages/{page_id}/properties/{property_id}
    ├── pages.patch.test.ts      # PATCH /v1/pages/{page_id}
    ├── pages.move.test.ts       # POST /v1/pages/{page_id}/move
    ├── pages.stateless.test.ts  # ID and body validation without preconditions
    └── pages.e2e.test.ts        # Chained workflows across the five endpoints
```

##### Files by Endpoint and Test Type

| File | Endpoint | Happy Path | Negative | Boundary | E2E | Total |
|---|---|---:|---:|---:|---:|---:|
| `pages.post.test.ts` | `POST /v1/pages` | 4 | 8 | 2 | | 14 |
| `pages.get.test.ts` | `GET /v1/pages/{page_id}` | 4 | 1 | 1 | | 6 |
| `pages.property.test.ts` | `GET /v1/pages/{page_id}/properties/{property_id}` | 4 | 2 | 1 | | 7 |
| `pages.patch.test.ts` | `PATCH /v1/pages/{page_id}` | 6 | 6 | | | 12 |
| `pages.move.test.ts` | `POST /v1/pages/{page_id}/move` | 4 | 6 | | | 10 |
| `pages.stateless.test.ts` | POST, GET, GET property and PATCH | | 24 | 2 | | 26 |
| `pages.e2e.test.ts` | All five endpoints | | | | 20 | 20 |
| **Total** | | **22** | **47** | **6** | **20** | **95** |

Contract and schema validation is not a separate file in Pages. Every preconditioned test already validates the response against the Zod schema (`expectPageSchema`, `expectPropertyItemSchema`) and runs the shared contract checks of `commonChecks`, which cover the `Content-Type` header, the response time and the team header contract. A dedicated contract file would only repeat those requests.

##### Tagging Mechanism

The framework uses the native test tags of Vitest (available since version 4.1, the project runs 5.1). The tags are declared once in `vitest.config.mts` at the root of the repository, so a misspelled tag makes the run fail instead of silently skipping a test. Each Pages test has two tags and inherits a third one from its file.

| Tag Group | Values | Where It Is Set |
|---|---|---|
| Area | `pages` (and `blocks`, `databases`, `search`, `users`, `oauth`, `dataSources`, `comments`, `fileUploads` for the rest of the team) | Root `describe` of each file |
| Type | `happy-path`, `negative`, `boundary`, `contract`, `e2e` | Each test |
| Priority | `p1`, `p2`, `p3` | Each test (explained in section 1.2) |

```typescript
// vitest.config.mts (extract)
export default defineConfig({
  test: {
    tags: [
      { name: 'pages', description: 'Pages module' },
      { name: 'happy-path', description: 'Valid request and expected successful behavior' },
      { name: 'negative', description: 'Invalid input, auth or state that the API must reject' },
      { name: 'boundary', description: 'Limits and edge values (min, max, max + 1)' },
      { name: 'e2e', description: 'Chained flows across several endpoints' },
      { name: 'p1', description: 'Critical. Smoke suite' },
      // ...
    ],
  },
});

// tests/scenarios/pages/pages.post.test.ts
describe('Activity #6 — Suite 01: POST /v1/pages', { tags: ['pages'] }, () => {
  it(
    'TC_PAGES_001 - [Happy Path] Verify that a page can be created under a parent page',
    { tags: ['happy-path', 'p1'], timeout: CASE_TIMEOUT_MS },
    async () => { /* ... */ }
  );

  it(
    'TC_PAGES_026 - [Negative] Verify that a property value that does not match the schema type is rejected',
    { tags: ['negative', 'p2'], timeout: CASE_TIMEOUT_MS },
    async () => { /* ... */ }
  );
});
```

The marker in the title (`[Happy Path]`, `[Negative]`, `[Boundary]`) is kept because it makes the console and HTML reports readable, while the tag is what the runner uses to filter. A subset by area and type is selected like this.

```bash
npx vitest run tests/scenarios/pages --tags-filter="pages && negative"   # 47 negative tests
npx vitest run tests/scenarios/pages --tags-filter="boundary"            # 6 boundary tests
npx vitest --list-tags                                                   # every tag with its description
```

##### Organization Diagram (Pages)

```mermaid
flowchart LR
    S[tests/scenarios] --> P[pages]
    P --> POST[pages.post]
    P --> GET[pages.get]
    P --> PROP[pages.property]
    P --> PATCH[pages.patch]
    P --> MOVE[pages.move]
    P --> SL[pages.stateless]
    P --> E2E[pages.e2e]
    POST & GET & PROP & PATCH & MOVE --> T1["happy-path / negative / boundary"]
    SL --> T2["negative / boundary"]
    E2E --> T3["e2e"]
```

---


### 1.2 Test Organization by Priority and Execution Moment (Smoke, Regression)

**Smoke** is the smallest set that answers "is the API reachable, is our authentication valid and do the core endpoints of every module still work?". **Regression** is the whole suite: it re-verifies everything that already worked, including negative, boundary and E2E cases. Smoke is a strict subset of regression.

#### 1.2.1 Execution Suites

| Suite | Purpose | When It Runs | Selection Criteria | Estimated Duration |
|---|---|---|---|---|
| **Smoke** | Fast gate: stops the pipeline early when the API, token or a core endpoint is broken | Every push to `main`/`week_*` and every PR (job `smoke`) | One Happy Path per endpoint, tagged `@smoke` | Target ≤ 2 min (Blocks: 5 cases) |
| **Regression** | Full functional safety net | Push to `main`, nightly cron (02:00 La Paz), manual dispatch | Every case in `tests/scenarios/**` (smoke included) | Target ≤ 30 min, files run sequentially because of Notion's ~3 req/s limit |
| **E2E** (optional) | Chained flows only | Manual dispatch (`suite: e2e`) or locally | Titles containing `[E2E]` | A few minutes |

#### 1.2.2 Priority Levels

| Priority | Definition | Suite |
|---|---|---|
| `P1` / Critical | Core CRUD/Search happy paths (create, retrieve, update, soft-delete/restore, global search) and mandatory security/contract guards (`401 unauthorized`, `400 missing_version`, `invalid_json`, core `validation_error` / `object_not_found`). | Smoke + Regression |
| `P2` / High | Secondary container attributes (`is_inline`, `icon`, `cover`, `description`), compact 32-char UUID normalization, search sorting/cursor pagination, data-driven invalid IDs (`databases_invalid_ids.csv`), and E2E flows. | Regression |
| `P3` / Medium–Low | Edge boundaries such as untitled creation/clearing (`title: []`), empty `PATCH {}` idempotency, trailing-slash empty path (`/databases/`), and zero-match/Unicode search queries. | Regression |

#### 1.2.3 Implementation in the Framework

For **Databases & Search**, execution suites are selected in Vitest via `--no-file-parallelism` (to respect Notion's ~3 req/s rate limit) combined with `--testNamePattern` (`-t`) matching the bracket tags (`[Smoke]`, `[E2E]`), while the full regression suite runs all scenario files under `tests/scenarios/databases` and `tests/scenarios/search`:

Suites are selected with Vitest's `--testNamePattern` over the title tags (see 1.1.3); no test code is duplicated or moved. The `scenarios` project of `vitest.config.mts` runs files sequentially (`fileParallelism: false`) with 30 s test / 60 s hook timeouts. `test:smoke` matches both title conventions of the team, `@smoke` (Blocks and Pages) and `[Smoke]` (Databases and Users), so one command runs the smoke cases of every module.

```json
{
  "scripts": {
    "test:unit": "vitest run --project unit",
    "test:coverage": "vitest run --project unit --coverage",
    "test:smoke": "vitest run --project scenarios -t \"@smoke|\\[Smoke\\]\"",
    "test:p1": "vitest run --project scenarios -t \"@P1|\\[P1\\]\"",
    "test:e2e": "vitest run --project scenarios -t \"\\[E2E\\]\"",
    "test:regression": "vitest run --project scenarios",
    "test:blocks": "vitest run tests/scenarios/blocks",
    "test:databases": "vitest run tests/scenarios/databases tests/scenarios/search",
    "test:databases:smoke": "vitest run tests/scenarios/databases tests/scenarios/search -t \"\\[Smoke\\]\"",
    "test:databases:regression": "vitest run tests/scenarios/databases tests/scenarios/search",
    "test:databases:e2e": "vitest run tests/scenarios/databases tests/scenarios/search -t \"\\[E2E\\]\"",
    "test:search": "vitest run tests/scenarios/search/search.test.ts"
  }
}
```

#### 1.2.4 Smoke Tests per Module


| Module | Smoke Test Cases | Owner |
|---|---|---|
| Pages | `TC_PAGES_001`, `TC_PAGES_002`, `TC_PAGES_012`, `TC_PAGES_GET_001`, `TC_PAGES_PROP_001`, `TC_PAGES_PATCH_001`, `TC_PAGES_MOVE_001`, `TC_E2E_001` | Kevin Uruchi |
| Blocks | `TC_BLK_APP_001`, `TC_BLK_GET_001`, `TC_BLK_CHL_001`, `TC_BLK_UPD_001`, `TC_BLK_DEL_001` (one Happy Path per endpoint, tagged `@smoke @P1`) | Karen Cruz |
| Databases & Search | `TC_DB_POST_001`, `TC_DB_GET_001`, `TC_DB_PATCH_001`, `TC_DB_PATCH_003`, `TC_DB_QUERY_001`, `TC_SEARCH_001` | Sebastián Pereyra |
| Users & OAuth | `TC_USERS_ME_001`, `TC_USERS_GET_001`, `TC_USERS_LIST_001`, `TC_OAUTH_TOKEN_003`, `TC_OAUTH_REVOKE_001`, `TC_OAUTH_INTROSPECT_001` (6/6 passed in 3.49s via `--testNamePattern="\[Smoke\]"`) | Gabriel Guaman |
| Data Sources, Comments & File Uploads | <!-- TODO --> | Valentina Molina |

**Execution evidence:**

> _Pending: run `npm run test:smoke` and `npm run test:regression` with the real `.env` and add the screenshots below._

<!-- ![Smoke Suite Execution](./caps/<member>/act1_smoke.png) -->
<!-- ![Regression Suite Execution](./caps/<member>/act1_regression.png) -->

#### Kevin Uruchi Coarite - Pages

For Pages the **smoke** suite answers one question, which is whether each endpoint of the module works at all with a valid token. It runs in about one minute, so it can run on every push and every pull request. The **regression** suite runs every test of the module and checks that no previous behavior broke. It takes about nine and a half minutes against the real Notion API, so it runs before merging `week_N` into `main` or on a schedule. The priority of each test comes from the risk defined in the Lab 01 test plan, meaning how much of the module stops working if that case fails.

##### Priority Criteria Applied to Pages

| Priority | Criteria Used in Pages | Tests | Suite |
|---|---|---:|---|
| `p1` Critical | The main happy path of each endpoint, the basic authentication check and the core create and read E2E flow. If one of them fails, the module is unusable | 10 | Smoke + Regression |
| `p2` High | The rest of the happy paths, schema and business rule validations, authentication variants, data integrity after trash, restore and move, not found responses and the remaining E2E flows | 63 | Regression |
| `p3` Medium-Low | Boundary values (100/101 blocks, 2,000/2,001 characters, 25/26 relations, `page_size`) and malformed IDs or JSON bodies. They protect limits that rarely change | 22 | Regression |
| **Total** | | **95** | |

##### Test Cases by Priority

| Priority | Test Cases |
|---|---|
| `p1` (smoke) | `TC_PAGES_001`, `TC_PAGES_002`, `TC_PAGES_012`, `TC_PAGES_GET_001`, `TC_PAGES_PROP_001`, `TC_PAGES_PATCH_001`, `TC_PAGES_MOVE_001`, `TC_E2E_001` (Step1 to Step3) |
| `p2` | `TC_PAGES_004`, `007`, `013`, `015`, `019`, `022`, `026`, `027`, `028`, `032`, `048`. `TC_PAGES_GET_002`, `004`, `006`, `010`, `013`. `TC_PAGES_PROP_002`, `003`, `004`, `009`, `012`, `013`. `TC_PAGES_PATCH_002`, `003`, `004`, `009`, `013`, `016`, `017`, `020`, `021`, `024`, `025`, `033`, `034`. `TC_PAGES_MOVE_002`, `004`, `005`, `010`, `013`, `014`, `021`, `022`, `023`. `TC_E2E_002`, `003`, `004`, `006`, `011` |
| `p3` | `TC_PAGES_017`, `021`, `034`, `036`, `044`. `TC_PAGES_GET_012`, `020`, `023`. `TC_PAGES_PATCH_019`. `TC_PAGES_PROP_026` |

##### Smoke and Regression Candidates by Type

| Type | `p1` | `p2` | `p3` | Total |
|---|---:|---:|---:|---:|
| Happy Path | 6 | 16 | | 22 |
| Negative | 1 | 30 | 16 | 47 |
| Boundary | | | 6 | 6 |
| E2E | 3 | 17 | | 20 |
| **Total** | **10** | **63** | **22** | **95** |

##### Parameterized Execution

The suite is chosen with the `--tags-filter` option, so the same files serve every execution moment. Running priority 1 executes only the 10 smoke tests, and running priority 1 and 2 adds the 63 high priority tests, which is the behavior requested for the future pipeline.

```json
{
  "scripts": {
    "test:pages": "vitest run tests/scenarios/pages",
    "test:pages:smoke": "vitest run tests/scenarios/pages --tags-filter=p1",
    "test:pages:p1p2": "vitest run tests/scenarios/pages --tags-filter=\"p1 || p2\"",
    "test:pages:regression": "vitest run tests/scenarios/pages"
  }
}
```

```bash
npm run test:pages:smoke                                   # p1, about 1 min
npm run test:pages:p1p2                                    # p1 + p2, about 8 min
npm run test:pages:regression                              # p1 + p2 + p3, about 9.5 min
npm run test:pages -- --tags-filter="p1 && negative"       # any custom combination
```

The `scenarios` project of `vitest.config.mts` runs the files one after another (`fileParallelism: false`) because the Notion API allows about three requests per second per integration. Running the files in parallel produces `429 rate_limited` responses that slow down the run.

| Suite | Command | When It Runs | Tests | Duration (run of 2026-11-29) |
|---|---|---|---:|---|
| Smoke | `npm run test:pages:smoke` | Every push and pull request to `week_N` | 10 | ~1 min |
| Regression (high) | `npm run test:pages:p1p2` | Pull request to `main` | 73 | ~8 min |
| Full regression | `npm run test:pages:regression` | Before merging to `main` and on a nightly schedule | 95 | ~9.5 min |

The 10 `p1` tests also carry `@smoke @P1` in their title, and the 20 E2E steps carry `[E2E]`, following the title convention used by Blocks and Databases. The native tags are what `npm run test:pages:smoke` uses, while the title markers let the team-wide `npm run test:smoke`, `test:p1` and `test:e2e` of the pipeline include Pages in the same run as the other modules.

**Execution evidence (Pages)**

![Pages Smoke Suite Execution](./caps/kevin_uruchi/act1_smoke.png)

![Pages Regression Suite Execution](./caps/kevin_uruchi/act1_regression.png)

---

<div style="page-break-after: always;"></div>


## Activity #2

1. Include the functionality to generate reports of the automated test execution.
2. Present the execution status of the automation framework by team.
3. Suggest improvements that must be implemented based on the execution status.

---

### 2.1 Test Execution Report Generation

For **Databases & Search** (Sebastián Pereyra), test execution reports are generated with **Vitest built-in reporters** (`verbose`, `json`, and `junit` XML), which require zero extra dependencies in `package.json`. Unlike Lab 04's `LogReporter` (which parses Pino NDJSON logs to summarize HTTP request counts and API latencies), Vitest's execution reporters record **suite/case pass, fail, skip, duration, and assertion failure diffs** at the test-runner level. *(Note: Vitest's built-in `html` reporter requires installing `@vitest/ui`; verified locally that `json` and `junit` execute cleanly out of the box.)*

Lab 04 produced a **log report** (`LogReporter`: severity counts and HTTP latency from `logs/test-execution.log`). Lab 05 adds a **test-result report**: which cases passed, failed or were skipped, per module. The two answer different questions and are produced together. Vitest's built-in reporters were chosen over Allure because they need no extra service or Java runtime, and the JUnit XML is consumed natively by CI tools.

#### 2.1.1 Selected Reporting Tool

| Tool / Reporter | Output | Purpose |
|---|---|---|
| Vitest `json` reporter *(or `html` if `@vitest/ui` is added)* | `reports/databases-report.json` | Structured per-test execution summary (status, duration, errors) |
| Vitest `junit` reporter | `reports/databases-junit.xml` | Standard JUnit XML output for CI/CD test dashboards |
| Vitest `verbose` reporter | Standard output (CLI) | Detailed per-test console trace during local and CI runs |
| Vitest `html` reporter (`@vitest/ui`) | `reports/html/index.html` | Interactive report for people: filter by file, status and tag |
| Vitest `junit` reporter | `reports/junit.xml` | CI consumption (test summaries, history in other tools) |
| Vitest `json` reporter + `scripts/summarizeResults.ts` | `reports/test-results.json`, `reports/summary.md` | Status **by module / team member**, also written to the GitHub job summary |
| `LogReporter` (Lab 04) | `reports/log-report.html` / `.json` | Execution logs and HTTP latency |


#### 2.1.2 Configuration


```typescript
// CLI / Vitest reporter options configured for Databases & Search in package.json
// (the shared reporters live in vitest.config.mts):
// reporters: ['verbose', 'junit', 'json']
// outputFile: { junit: 'reports/databases-junit.xml', json: 'reports/databases-report.json' }
```

```bash
# Run Databases & Search tests and generate JSON + JUnit XML execution reports
npm run test:databases:report
```

```typescript
// vitest.config.mts (extract). Single config of the team with two projects
export default defineConfig({
  test: {
    projects: [
      { extends: true, test: { name: 'unit', include: ['core/**/__tests__/**/*.test.ts'], environment: 'node' } },
      {
        extends: true,
        test: {
          name: 'scenarios',
          include: ['tests/scenarios/**/*.test.ts'],
          environment: 'node',
          fileParallelism: false, // Notion allows ~3 req/s
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
    reporters: [
      'default',
      ['html', { outputDir: './reports/html', singleFile: true }],
      ['junit', { outputFile: './reports/junit.xml' }],
      ['json', { outputFile: './reports/test-results.json' }],
    ],
    // coverage and tags: see sections 1.1.3 and 4.1
  },
});
```

```bash
npm run test:regression      # run everything and write reports/
npm run report:summary       # status by module/owner -> reports/summary.md
npm run report:logs          # Lab 04 log report
npx vite preview --outDir reports/html   # open the HTML report locally
```

#### 2.1.3 Report Contents

- **`reports/databases-report.json`:** Global totals (`numTotalTests`, `numPassedTests`, `numFailedTests`, `numPendingTests`), suite execution timestamps, per-test `ancestorTitles`, `title` (including `[Happy Path]`/`[Negative]`/`[Boundary]`/`[E2E]` and `[Smoke]`/`[Regression]` tags), `duration`, and assertion error messages/stack traces.
- **`reports/databases-junit.xml`:** `<testsuite>` and `<testcase>` nodes grouped by spec file with execution time and `<failure>` details.
- **`reports/logger-report.json` & `reports/logger-junit.xml`:** Verified on the offline `Logger` unit suite (`8/8 passed` in `597 ms`).

- **HTML report:** totals, pass/fail/skip per file and per test, duration, error message and stack of each failure; the `[Type]`, `@smoke` and `@P*` tags are part of every title and can be searched.
- **JUnit XML:** one `<testsuite>` per file with `<testcase>` and `<failure>` nodes.
- **`summary.md`:** table with Total / Passed / Failed / Skipped / Pass rate / Duration for each module and owner, plus the list of failed cases. The grouping is derived from the scenario folder (`blocks/` → Karen Cruz, etc.). The script was validated with a synthetic Vitest JSON report.
- **Log report:** severity counts and latency metrics of the HTTP calls.

> _Pending: add a screenshot of `reports/html/index.html` after a live run._

<!-- ![Test Execution Report](./caps/sebastian_pereyra/act2_report.png) -->

#### Kevin Uruchi Coarite - Pages

The console output of Vitest is useful while writing a test, but it disappears when the terminal closes and a pipeline cannot show it in a visual way. For that reason the framework now generates two report files on every run, and both are written to the `reports/` folder at the root of the repository. The folder is ignored by git because the reports are meant to be published as pipeline artifacts, not committed.

| Reporter | Output | Purpose |
|---|---|---|
| `default` | Console | Quick feedback while developing |
| `html` (`@vitest/ui`) | `reports/html/index.html` | Visual report with every file, suite and test, its status, duration, tags, the failed checks and the stack trace. It is a single self-contained file, so it opens with a double click or can be downloaded from the pipeline |
| `junit` | `reports/junit.xml` | Standard XML that GitHub Actions and GitLab read to show the test summary of a pipeline (Activity 5) |
| `json` | `reports/test-results.json` | Input of `scripts/summarizeResults.ts`, which writes the status by module and owner to `reports/summary.md` |
| `LogReporter` (Lab 04) | `reports/log-report.html` / `.json` | HTTP latency and log analysis, it complements the test report instead of replacing it |

The configuration lives in `vitest.config.mts`, so every member of the team gets the same reports without extra flags.

```typescript
// vitest.config.mts
export default defineConfig({
  test: {
    reporters: [
      'default',
      ['html', { outputDir: './reports/html', singleFile: true }],
      ['junit', { outputFile: './reports/junit.xml' }],
      ['json', { outputFile: './reports/test-results.json' }],
    ],
    // tags: [...] (section 1.1)
  },
});
```

While configuring it I found the same problem shown in class, where the HTML report was written to `.vitest/` instead of the chosen folder. In Vitest 5 the HTML reporter no longer reads `outputFile.html`. It expects the `outputDir` option, and `singleFile: true` embeds the results in the page so it does not need `npx vite preview` to open.

```bash
npm install                      # installs @vitest/ui, added as devDependency
npm run test:report              # whole framework, every module of the team
npm run test:pages               # only Pages (same reports, filtered content)
npm run test:pages:smoke         # reports can also be generated for one suite
```

The HTML report shows the totals of passed, failed and skipped tests, the duration of each file and test, and the failed `check` of each case with its message. It can be filtered by file, by status and by tag, so writing `tag:negative` or `tag:p1` in its search box shows only those tests. This makes the tags of Activity 1 visible inside the report.

**Execution evidence (Pages)**

![Pages HTML Report](./caps/kevin_uruchi/act2_report.png)

---

### 2.2 Execution Status of the Automation Framework by Team

Baseline review for **Databases & Search** (Sebastián Pereyra) against `Notion-Version: 2025-09-03` before Lab 05 refactoring (`npm run test:databases` / `npx vitest run tests/scenarios/databases tests/scenarios/search --no-file-parallelism`). Live execution counts remain pending local `.env` credentials (`NOTION_TOKEN` and `NOTION_ROOT_PAGE_ID` / `PARENT_PAGE_ID`).

> **Status:** the figures below must come from a live run against Notion (`npm run test:regression`, then `npm run report:summary`, Notion-Version `2025-09-03`). The Blocks suite needs `NOTION_TOKEN` and `PARENT_PAGE_ID`, so these cells are left for the team to fill from `reports/summary.md`; no results have been invented.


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
| Pages | Kevin Uruchi | 95 | 95 | 0 | 0 | 100% | ~9.5 min |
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


#### Kevin Uruchi Coarite - Pages

The Pages module was executed on 2026-11-29 on a local machine (Vitest 5.1.1) against the real Notion API with `Notion-Version: 2025-09-03`, using `npm run test:pages`. Four runs were needed until the module reached a stable green state, and each run explains one decision of the maintenance.

| Run | Time | Tests | Passed | Failed | Skipped | Duration | What Changed Before the Run |
|---:|---|---:|---:|---:|---:|---|---|
| 1 | Before the lab | ~228 | ~213 | 15 | 0 | Not recorded | Original suite from Lab 04 |
| 2 | 21:48 | 95 | 88 | 5 | 2 | 10 min 00 s | Suite reduced to the important cases |
| 3 | 22:02 | 95 | 93 | 0 | 2 | 9 min 21 s | SLA limit and E2E_011 fixed |
| 4 | After 22:14 | 95 | 95 | 0 | 0 | ~9.5 min | `NOTION_UNSHARED_PAGE_ID` configured |

##### Failure Analysis of Run 2

| Failed Case | Failed Check | Root Cause | Category |
|---|---|---|---|
| `TC_E2E_004_Step3` | `[Restore] PATCH should return application/json within 2000 ms` (2365 ms) | The 2000 ms limit was copied from Postman. A `PATCH` with restore takes between 2 and 3.5 s in Notion | Outdated expectation |
| `TC_E2E_006_Step4` | `Setting Count before the move ... within 2000 ms` (3383 ms) | Same latency limit | Outdated expectation |
| `TC_PAGES_PATCH_009` | `Response time should be less than 2000ms` (2673 ms) | Same latency limit | Outdated expectation |
| `TC_PAGES_PATCH_013` | `Response time should be less than 2000ms` (2420 ms) | Same latency limit | Outdated expectation |
| `TC_E2E_011_Step2` | `Search should find exactly one page with that title` | `/v1/search` is eventually consistent. The new page was indexed after more than 20 s in one run and after 1.5 s in the next one | Flaky |

In every one of these cases the data checks passed. The page was restored, moved and updated correctly, and only the time or the search index made the test fail. None of the failures was a defect of the Notion API, so no bug report was needed for Pages in this lab.

##### Flaky Tests Found

| Test | Evidence | Why It Is Flaky | Action |
|---|---|---|---|
| `TC_E2E_011_Step2` | Failed after 19.5 s in run 2, passed in 1.5 s in run 3 | Depends on the search index of Notion | The step now reads the children of the parent page, which is consistent at once |
| Response time checks (`stepOk`, `commonChecks`) | `PATCH` requests took between 2.4 and 3.4 s in run 2 while other runs stayed under the limit | Network and Notion load | Limit raised to 5000 ms and made configurable |
| Rate limit cases (`TC_PAGES_033`, `TC_PAGES_PATCH_035`, `TC_E2E_012`) | Run 1 | A burst of 30 requests does not always receive a `429` | Removed from the suite in the reduction of Activity 1 |
| Parallel creates (`TC_E2E_015_Step3`) | Run 1 | Parallel writes under one parent are not always accepted | Removed from the suite |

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
| `B1` | Blocks scenario files redefine the same identifier fixtures (`UNASSIGNED_UUID` ×4, `HEX_31_CHAR` ×3, `NIL_UUID` ×2) | Extract them to one shared module `tests/hooks/blocks/blocksConstants.ts` | Blocks | Medium | Karen Cruz |
| `B2` | `assertions.ts` still lives in `core/utils` although it imports `vitest` and holds module-specific Zod schemas (Core Layer depends on the Test Layer) | Move it to `tests/hooks/common` and keep only technology-agnostic helpers in `core/` (cross-team change, not part of the Blocks refactor) | All | Medium | Team |
| `B3` | Tests carry no priority/suite metadata, so there is no way to run a fast subset in CI | Tag titles with `@smoke` and `@P1/@P2/@P3`; add `test:smoke`, `test:regression`, `test:p1`, `test:e2e` scripts | Blocks (pattern reusable by all) | High | Karen Cruz |
| `B4` | Only the Lab 04 log report exists; there is no pass/fail report per module | Add HTML + JUnit + JSON reporters and `scripts/summarizeResults.ts` | All | High | Karen Cruz |
| `B5` | `DataFactory.title()` can produce a blank/short suffix when `Math.random()` yields a short base-36 string; `integer(min>max)` and `pick([])` fail silently | Pad the suffix to 4 chars; throw `RangeError` / `Error` on invalid input (found while writing the unit tests, Activity 4) | DataFactory | Medium | Karen Cruz |
| `B6` | `TC_BLK_APP_018` deliberately bursts 6 parallel requests and can trigger 429 for the whole integration | Keep it `@P3`, out of smoke; serialize CI runs with a `concurrency` group so two pipelines never share the rate limit | Blocks, CI | Medium | Karen Cruz |

_Findings B1–B6 come from a static review of the code and its structure. Findings based on failing cases are added here after the live run of 2.2._


#### Kevin Uruchi Coarite - Pages

| # | Finding | Suggested Improvement | Module(s) | Priority | Status |
|---|---|---|---|---|---|
| `K1` | The response time limit of 2000 ms was hard coded and caused 4 of the 5 failures | Read the limit from `PAGES_SLA_MS` with a default of 5000 ms | Pages | High | Implemented |
| `K2` | `TC_E2E_011_Step2` depended on `/v1/search`, which is eventually consistent | Verify the created page through the block children of the parent | Pages | High | Implemented |
| `K3` | A suite of ~228 tests was slow to run and had 15 failures caused by outdated expectations | Keep the important cases and classify them by priority so smoke runs in about 1 minute | Pages | High | Implemented (Activity 1) |
| `K4` | There was no way to tell an expected failure from a new one | Tags `product-bug` and `documentation-bug` plus the bug ID in the title of the test, and a `flaky` tag that retries twice while the cause is investigated | All | Medium | Implemented in `vitest.config.mts` |
| `K5` | ESLint reports 247 errors in the Pages files, mostly unused variables in the preconditions and assertions written as `expect(x).to.be.true` | Remove the unused variables and use `toBe(true)` so `npm run lint` can be a pipeline gate | Pages | Medium | Implemented (Activity 3) |
| `K6` | Most of the duration is spent creating preconditions, because parent pages and databases are created again in every test | Create shared preconditions once per file in `beforeAll` and reuse them in read only tests | Pages | Medium | Discarded after analysis (section 3.1.1) |
| `K7` | The reports were only visible in the console | HTML and JUnit reporters in `reports/` | All | High | Implemented (section 2.1) |

When a test fails because of a real defect, it is not deleted or skipped. It keeps running with the tag of the bug type and the ID of the report, so the HTML report and `--tags-filter` show which failures are already known.

```typescript
it(
  'TC_PAGES_XXX - [Negative] [BUG-PAGES-001] Verify that ...',
  { tags: ['negative', 'p2', 'documentation-bug'], timeout: CASE_TIMEOUT_MS },
  async () => { /* ... */ }
);
```

```bash
npx vitest run tests/scenarios/pages --tags-filter="!product-bug && !documentation-bug"   # only unexpected failures
npx vitest run --tags-filter="product-bug || documentation-bug"                           # follow up of open bugs
```

---

<div style="page-break-after: always;"></div>

## Activity #3

1. Refactor and implement the improvements suggested in the previous activity.
2. Perform maintenance tasks on the automated tests.
3. Review the coverage of the implemented and executed automated tests.

---

### 3.1 Refactoring and Implementation of the Suggested Improvements

#### 3.1.1 Kevin Uruchi Coarite - Pages

The improvements K1 to K7 of section 2.3 were reviewed one by one. Six of them were implemented in the framework and one was discarded after analysing its impact.

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| `K1` Configurable response time limit | `PAGES_SLA_MS = 2000` hard coded, 4 functional tests failed only because of latency | `PAGES_SLA_MS = Number(process.env.PAGES_SLA_MS) \|\| 5000`, the limit can change per environment from `.env` or the pipeline | `tests/hooks/pages/pagesHooks.ts` |
| `K2` Remove the dependency on search | `TC_E2E_011_Step2` polled `/v1/search` and failed when the index was slow | The step reads the block children of the parent page, which is consistent at once | `tests/scenarios/pages/pages.e2e.test.ts` |
| `K3` Smaller suite with priorities | ~228 tests, 15 failures, every run executed everything | 95 executions (67 test cases) tagged by type and priority, smoke runs in about 1 minute | All files in `tests/scenarios/pages/`, `vitest.config.mts`, `package.json` |
| `K4` Tracking of known defects | No way to separate an expected failure from a new one | Tags `product-bug`, `documentation-bug` and `flaky` (with `retry: 2`) declared in the config | `vitest.config.mts` |
| `K5` Lint errors and warnings | `npm run lint` reported 247 errors and 146 warnings in Pages (718 errors before Activity 1) | 0 errors and 0 warnings. 176 unused reads of case variables and 15 unused imports were removed, 6 unused bindings kept only the call (`await basicRow(p)`), 49 Chai property assertions such as `expect(x).to.be.false` became `expect(x).toBe(false)`, 49 `console.error` calls became `Logger.error` and 97 `any` became `NotionJson`, a single documented alias for the dynamic JSON of Notion that the Zod schemas validate at runtime | 7 test files of Pages, `pagesHooks.ts`, `pagesContext.ts` |
| `K6` Shared preconditions in `beforeAll` | Every test creates and trashes its own pages and databases | **Discarded.** With tags a run can contain any subset of tests, and a test that depends on data created for another one could fail when it runs alone. Independent preconditions keep every failure isolated and every case runnable by itself. The speed problem is already solved by the smoke suite | None |
| `K7` HTML and JUnit reports | Only console output | `reports/html/index.html` (single file), `reports/junit.xml` and `reports/test-results.json` | `vitest.config.mts`, `package.json` |
| `K8` One Vitest configuration for the team | After merging the branches there were three configs (`vitest.config.ts`, `vitest.unit.config.ts` and `vitest.config.mts`). Vitest loaded `vitest.config.ts` first and ignored the tags, so every Pages file failed in CI with *The Vitest config doesn't define any tags*, and `package.json` had `test:unit` twice | A single `vitest.config.mts` with two projects (`unit` for `core/**/__tests__`, `scenarios` for `tests/scenarios`), the tags of the team, the HTML/JUnit/JSON reporters and the coverage thresholds. Every unit test lives in the `__tests__` folder of its module, the scripts appear once, and `test:smoke` matches `@smoke` and `[Smoke]` so it runs the smoke cases of every module | `vitest.config.mts`, `package.json`, `.github/workflows/ci.yml`, removed `vitest.config.ts` and `vitest.unit.config.ts` |

The refactoring of K5 only removed code without effect. Calls with side effects such as `await basicRow(p)` were kept, `npx tsc --noEmit` still reports no errors and `vitest list` still lists the same 82 entries and the same 10 smoke tests.

```typescript
// Before (TC_PAGES_PATCH_001)
const b = await basicRow(p);           // unused binding
// ...
const p = cv.get('parentPageId');      // unused reads
const id = cv.get('pageId');
expect(j.in_trash).to.be.false;        // no-unused-expressions
} catch (err) {
  console.error(err);                  // no-console
}
const j: any = res.data;               // no-explicit-any

// After
await basicRow(p);
// ...
expect(j.in_trash).toBe(false);
} catch (err) {
  Logger.error('[Pages] Precondition failed', String(err));
}
const j: NotionJson = res.data;

// pagesContext.ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type NotionJson = any; // shape depends on the property type, validated by Zod
```

```bash
npx eslint tests/scenarios/pages tests/hooks/pages
# no output, 0 errors and 0 warnings in the Pages module
```

![Pages Lint After Refactoring](./caps/kevin_uruchi/act3_lint.png)

#### 3.1.2 Karen Ivonne Cruz Alvarez — Module: Blocks

| Improvement (Section 2.3) | Before | After | Files Changed |
|---|---|---|---|
| Shared identifier fixtures (2.3 B1) | `UNASSIGNED_UUID`, `NIL_UUID`, `HEX_31_CHAR` declared as local `const` in 4–5 scenario files | Single module `blocksConstants.ts`, imported by the five scenario files | `tests/hooks/blocks/blocksConstants.ts` (new), `blocks.append/children/delete/update.test.ts` |
| Suite and priority tags (2.3 B3) | Titles only carried `[Type]`; no way to run a subset | All 61 static cases and the data-driven cases carry `@P1/@P2/@P3`; the five endpoint Happy Paths carry `@smoke` | `tests/scenarios/blocks/*.test.ts` |
| Reports (2.3 B4) | Only `LogReporter` | HTML + JUnit + JSON reporters, per-module summary script | `vitest.config.ts` (later merged into `vitest.config.mts`), `scripts/summarizeResults.ts`, `package.json` |
| DataFactory robustness (2.3 B5) | `title()` suffix could be blank/short; `integer(10, 1)` and `pick([])` returned garbage silently | 4-char padded suffix; `RangeError` / `Error` on invalid input | `core/utils/dataFactory.ts` |
| Rate-limit isolation (2.3 B6) | Burst test could run together with other pipelines | `@P3`, excluded from smoke; `concurrency: notion-api` in CI | `blocks.append.test.ts`, `.github/workflows/ci.yml` |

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

Maintenance types applied: **corrective** (fix a defect), **adaptive** (follow a Notion API change), **perfective** (readability, duplication), **preventive** (reduce flakiness and rate-limit risk). Adaptive maintenance has not been needed in Blocks so far: no contract change was observed in Notion-Version `2025-09-03`.

| Module | Test Case | Maintenance Type | Change Applied | Result After Change |
|---|---|---|---|---|
| Pages | `TC_PAGES_PATCH_009`, `TC_PAGES_PATCH_013`, `TC_E2E_004_Step3`, `TC_E2E_006_Step4` | Corrective | Response time limit raised from 2000 to 5000 ms and read from `PAGES_SLA_MS` | Passed |
| Pages | `TC_E2E_011_Step2` | Corrective / Preventive | Verification through the children of the parent instead of the eventually consistent `/v1/search` | Passed |
| Pages | `TC_PAGES_PROP_012`, `TC_PAGES_PATCH_021` (unshared page) | Corrective (environment) | `NOTION_UNSHARED_PAGE_ID` configured with a page not shared with the integration | Passed (were skipped) |
| Pages | Rate limit and concurrency cases (`TC_PAGES_033`, `TC_PAGES_PATCH_035`, `TC_E2E_012`, `TC_E2E_015`, among others) | Preventive | Removed from the suite because their result depends on how Notion throttles each run | Removed |
| Pages | All 67 test cases | Perfective | Duplicated cases removed, type and priority tags, 247 lint errors fixed | Passed |
| Pages | Zod schemas (`pagesSchemas.ts`) | Adaptive (review) | Contract reviewed against the current documentation, no change needed for `2025-09-03` (see below) | No change |
| Pages | `TC_PAGES_PROP_001`, `TC_E2E_001_Step2`, `TC_E2E_001_Step3` (pipeline) | Corrective (environment) | The `NOTION_USER_ID` variable of GitHub held the placeholder `your_notion_user_id` and Notion answered `400 validation_error`. `userIds()` in `pagesHooks.ts` now uses the variable only when it is a Notion UUID and otherwise discovers the users with `GET /v1/users` | Passed |
| Databases & Search | `TC_DB_QUERY_001` (pipeline) | Adaptive | `POST /v1/databases/:id/query` returns 400 with `Notion-Version 2025-09-03`. `DatabasesAPI.queryDatabase` keeps its signature but retrieves the database and queries its first data source with `POST /v1/data_sources/:id/query`. A missing or malformed database still returns the 404 / 400 of the `GET`, so `TC_DB_QUERY_003` and `004` keep their expectations. Change made by Kevin Uruchi Coarite while fixing the pipeline | Pending pipeline run |
| All modules | Every scenario file (pipeline) | Preventive | Three Vitest configs were merged into one `vitest.config.mts` with `unit` and `scenarios` projects (section 3.1.1, `K8`) | Passed |
| Blocks | `TC_BLK_APP_*`, `TC_BLK_CHL_*`, `TC_BLK_DEL_*`, `TC_BLK_UPD_*` (shared UUID constants) | Perfective | Removed duplicated constants, imported from `blocksConstants.ts` | Pending live run (behavior unchanged, imports only) |
| Blocks | `TC_BLK_*` (all) | Preventive | Added `@smoke` / `@P1-P3` tags so a failing P1 is triaged first | Pending live run |
| Blocks | `TC_BLK_APP_018` (burst) | Preventive | Tagged `@P3`, kept out of smoke; CI serialized to avoid 429 contention | Pending live run |
| Databases & Search | `TC_DB_POST_001`–`009`, `TC_DB_GET_001`–`007`, `TC_DB_PATCH_001`–`010`, `TC_DB_QUERY_001`–`004`, `TC_DB_DD_001`–`015`, `TC_SEARCH_001`–`009` | **Corrective / Adaptive / Perfective / Preventive** | • **Corrective:** Fixed missing `NOTION_TEST_PAGE_ID` lookup via `resolveParentPageId()`; removed local `DatabaseObjectSchema` requiring legacy `properties`; verified actual sort order and values.<br>• **Adaptive:** Aligned `POST /databases` with `initial_data_source`, `POST /search` `TC_SEARCH_003` with `filter.value: 'data_source'` (`Notion-Version: 2025-09-03`), and added `encodeURIComponent()` in `DatabasesAPI`.<br>• **Perfective:** Added `databases.update.test.ts`, `databases.data-driven.test.ts` + CSV spec, data-integrity helpers, and `[Happy Path]`/`[Smoke]`/`[Regression]` tags.<br>• **Preventive:** Added 350 ms `throttleDatabasesRequest()` in `beforeEach` + `afterAll` cleanup, and polling retries in `TC_SEARCH_009`. | Pending live `.env` execution |
| Users & OAuth | `TC_USERS_ME_006`, `TC_USERS_LIST_005–007`, `TC_OAUTH_TOKEN_005`, `TC_OAUTH_REVOKE_004/007/008`, `TC_OAUTH_INTROSPECT_008/010` | Adaptive | Aligned test assertions and `users_oauth_dataset.json` with live Notion API `2025-09-03` (`400 missing_version` on unsupported version, clamped numeric `page_size` returning `200 OK`, OAuth version-header independence) and RFC 7009/7662 empty-string handling. | Passed (10/10) |
| Users & OAuth | `TC_OAUTH_TOKEN_014` | Corrective | Filtered template `.env` placeholder `OAUTH_ACCESS_TOKEN` in `initializeOAuthContext` via `isPlaceholderSecret()` so `/v1/users/me` continuity falls back to the active workspace token instead of sending a placeholder secret. | Passed (1/1) |
| Users & OAuth | `TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002`, all 6 `Users` & `OAuth` suites | Preventive | Added `hasLiveAuthCode`/`hasLiveRefreshToken` guards with `testCtx.skip(...)` for interactive OAuth credentials and `executeWithRateLimitRetry` HTTP `429` backoff in `UsersAPI` and `OAuthAPI`. | Skipped cleanly (2/2 without live interactive codes); 0 failures across 69 executed tests |
| Users & OAuth | All 6 `Users` & `OAuth` scenario files (`71` cases) | Perfective | Organized tests into typed `describe` blocks with `[Smoke]/[P1]/[P2]/[P3]/[Regression]` tags, deduplicated hook helpers across `usersHooks.ts` and `oauthHooks.ts`, and replaced repetitive success assertions with `assertSchemaSuccessContract` + failure diagnostics. | Passed (69/69 executed; suite duration improved from `18.95s` to `16.38s`) |
| DataFactory | `DataFactory.title / integer / pick` | Corrective | Padding and input validation (found by the new unit tests) | Passed — 26/26 unit tests |
| Data Sources, Comments & File Uploads | <!-- TODO --> | | | |

**Execution evidence after maintenance:**

<!-- ![Tests After Maintenance](./caps/<member>/act3_maintenance.png) -->

#### Kevin Uruchi Coarite - Pages

The maintenance of Pages was mostly **corrective** and **preventive**. The failures found in Activity 2 came from expectations written for Postman and from cases whose result depended on the load of Notion, not from changes in the API. The table above lists each change and its result.

##### Adaptive Review of the Contract

The most frequent maintenance task in an API project is updating the schemas when a new deployment changes a response, and dates are where it happens most often. For that reason the Pages contract was reviewed against the current documentation.

- `PageObjectSchema` uses `z.object`, which accepts extra fields. New optional fields added by Notion do not break the tests, while a removed or renamed field such as `in_trash`, `parent` or `url` does make them fail, which is the expected behavior of a contract test.
- `created_time` and `last_edited_time` are validated with `new Date(s).toISOString() === s`. This is the most fragile check of the contract, because Notion returns `2026-11-30T01:49:00.000Z` today, and if a future version returned the date without milliseconds or with an offset every schema check of the module would fail at once. If that happens the fix is a single change in `IsoDate`.
- The reference of `POST /v1/pages` now shows `2026-03-11` as the latest version, while the framework is pinned to `2025-09-03`. The pinned version keeps the suite stable, and the header already comes from `NOTION_VERSION` through `env('notionVersion')`, so the migration can be tested without code changes by running `NOTION_VERSION=2026-03-11 npm run test:pages`. The migration is left as a next step in section 3.3.3.

**Execution evidence after maintenance (Pages)**

![Pages Tests After Maintenance](./caps/kevin_uruchi/act3_maintenance.png)

---

### 3.3 Coverage Review of the Implemented and Executed Tests

Coverage is reviewed on three levels: **endpoint coverage** (is every endpoint of the module automated?), **case coverage** (designed vs. automated vs. executed vs. passed) and **code coverage of `core/`** measured with `@vitest/coverage-v8` over the unit tests (Activity 4). Code coverage is not measured on `tests/scenarios` because those tests exercise a remote API, not local code.

#### 3.3.1 Endpoint Coverage

| Module | Endpoints in the API | Endpoints Automated | Coverage |
|---|---:|---:|---:|
| Pages | 8 (6 Pages + 2 Markdown) | 6 | 75% (100% of the Pages section) |
| Blocks | 5 | 5 | 100% |
| Databases & Search | 4 *(+1 legacy `POST /databases/:id/query`)* | 5 *(4 active `2025-09-03` + 1 legacy)* | 100% |
| Users & OAuth | 6 | 6 | 100% |
| Data Sources, Comments & File Uploads | | | |
| **Total** | | | |

#### 3.3.2 Planned vs. Executed Test Cases

| Module | Designed | Automated | Executed | Passed | Automation % | Pass % |
|---|---:|---:|---:|---:|---:|---:|
| Pages | 200 | 67 | 67 (95 executions) | 67 | 33.5% | 100% |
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
| Optional parameters of `POST` and `PATCH` not covered (`icon`, `cover`, `is_locked`, `template`, `position`, `notifications`) | Pages | Bring back one `p2` happy path for icon and cover and one for lock, then add `template` and `position` (Kevin Uruchi) |
| Markdown page operations (`GET` and `PATCH` page as markdown) have no tests | Pages | Add a smoke and a functional case for each one (Kevin Uruchi) |
| No boundary case for `PATCH` and `move` | Pages | Add one `p3` boundary case for each (2,000/2,001 characters in `PATCH`, empty destination ID in `move`) (Kevin Uruchi) |
| The suite is pinned to `Notion-Version 2025-09-03` while the latest is `2026-03-11` | Pages | Run `NOTION_VERSION=2026-03-11 npm run test:pages`, update the schemas that fail and decide the migration with the team (Kevin Uruchi) |
| Interactive single-use OAuth 2.0 browser consent `authorization_code` and live `refresh_token` exchange (`TC_OAUTH_TOKEN_001`, `TC_OAUTH_TOKEN_002`) cannot be minted headlessly in automated CI runs and therefore skip when only template credentials are present. | Users & OAuth | Provision a dedicated pre-authorized public OAuth sandbox integration with rotated refresh tokens in CI secrets, or schedule a manual release-gate workflow that accepts a short-lived interactive authorization code. |
| No `403 restricted_resource` case (page not shared with the integration) in Blocks | Blocks | Add a Negative case using `NOTION_UNSHARED_PAGE_ID` |
| Update only covers `paragraph` and `to_do` content | Blocks | Add updates for headings, toggles and code blocks |
| Only `DataFactory` has unit tests; `RequestManager`, `EnvConfig`, `Logger`, `LogReporter`, `SchemaValidator` are at 0 % (code coverage of `core/` ≈ 5 %) | Core (other owners) | Add their unit tests; extend the per-file thresholds in `vitest.unit.config.ts` |
| Executed / passed counts per module | All | Fill from `reports/summary.md` after a live run |


#### Kevin Uruchi Coarite - Pages

Coverage here means how much of the **application** the tests exercise, not the code coverage of Vitest. The code coverage report only measures the lines of the framework that the unit tests of Activity 4 execute, and it says nothing about the Notion API. The coverage of Pages was calculated in three levels, from the widest to the most detailed.

##### Level 1. Endpoint Coverage

The public reference of Notion lists 6 operations in the Pages section (create, retrieve, retrieve a property item, move, update and trash) and 2 more page operations in the Markdown section (retrieve a page as markdown and update its content as markdown).

| Scope | Operations Documented | Operations Automated | Coverage |
|---|---:|---:|---:|
| Pages section | 6 | 6 | 100% |
| Pages + Markdown page operations | 8 | 6 | 75% |
| Whole public API (without the Admin API) | 77 | 6 by Pages | 7.8% contributed by Pages |

This number alone overstates the real coverage, because one test per endpoint does not mean the endpoint is tested. For that reason the next level checks the test types inside each operation.

##### Level 2. Weighted Coverage by Test Type

Each operation gets points for every test type that has at least one automated case. The types do not weigh the same. Smoke and functional cases are the flows a real user follows, negative cases represent mistakes that do happen, E2E flows are the most complete user journeys, and boundary cases are the least probable situations, so they weigh less.

| Test Type | Weight |
|---|---:|
| Smoke (`p1`) | 20% |
| Functional (happy path) | 25% |
| Negative | 20% |
| Boundary | 10% |
| E2E | 25% |

| Operation | Smoke | Functional | Negative | Boundary | E2E | Weighted Coverage |
|---|:---:|:---:|:---:|:---:|:---:|---:|
| Create a page (`POST /v1/pages`) | ✅ | ✅ | ✅ | ✅ | ✅ | 100% |
| Retrieve a page (`GET /v1/pages/{id}`) | ✅ | ✅ | ✅ | ✅ | ✅ | 100% |
| Retrieve a page property item | ✅ | ✅ | ✅ | ✅ | ✅ | 100% |
| Update page (`PATCH /v1/pages/{id}`) | ✅ | ✅ | ✅ | ❌ | ✅ | 90% |
| Trash a page (`PATCH` with `in_trash`) | ❌ | ✅ | ✅ | ❌ | ✅ | 70% |
| Move a page (`POST /v1/pages/{id}/move`) | ✅ | ✅ | ✅ | ❌ | ✅ | 90% |
| Retrieve a page as markdown | ❌ | ❌ | ❌ | ❌ | ❌ | 0% |
| Update a page's content as markdown | ❌ | ❌ | ❌ | ❌ | ❌ | 0% |
| **Pages section (6 operations)** | | | | | | **91.7%** |
| **Pages + Markdown (8 operations)** | | | | | | **68.8%** |

The boundary cases of `PATCH` (`TC_PAGES_PATCH_037` to `040`) and `move` (`TC_PAGES_MOVE_029` to `034`) were removed in the reduction of Activity 1 because `POST` already covers the same limits. That decision costs 10 points in each of these two operations.

##### Level 3. Parameter Coverage

Inside each operation the documentation lists optional parameters, and each one is a behavior that can break. A parameter counts as covered when at least one test sends it and checks its effect.

| Operation | Parameters in the Reference | Covered | Not Covered | Coverage |
|---|---|---|---|---:|
| Create a page | 12 | `parent`, `properties`, `children` | `icon`, `cover`, `content`, `markdown`, `markdown_version`, `allow_async`, `template`, `position`, `notifications` | 25% |
| Retrieve a page | 1 | `filter_properties` | | 100% |
| Retrieve a property item | 2 | `page_size`, `start_cursor` | | 100% |
| Update page | 10 | `properties`, `in_trash` | `icon`, `cover`, `is_locked`, `template`, `erase_content`, `notifications`, `filter_properties`, `is_archived` | 20% |
| Move a page | 1 | `parent` (`page_id`, `data_source_id`, and `database_id` rejected) | | 100% |
| **Total** | **26** | **9** | **17** | **34.6%** |

This level shows the weakest area of the module. The suite covers the required parameters and the most used ones very well, but almost none of the optional parameters added to `POST` and `PATCH` in the latest versions of the API. The cases of icon, cover and lock (`TC_PAGES_006`, `TC_PAGES_PATCH_006`, `007` and `010`) existed in Lab 04 and were removed in the reduction, so they are the first candidates to come back.

Combinations of optional parameters (for example `icon` and `cover` in the same request, or `template` with `erase_content`) are not counted. Following the idea of weights, a case that combines several optional fields is worth more than one that sends a single field, and that analysis is left for the next lab.

##### Summary

| Level | Pages Coverage |
|---|---:|
| Endpoints of the Pages section | 100% (6 of 6) |
| Endpoints including Markdown | 75% (6 of 8) |
| Weighted by test type (Pages section) | 91.7% |
| Weighted by test type (with Markdown) | 68.8% |
| Optional and required parameters | 34.6% (9 of 26) |
| Designed cases automated (Lab 01) | 33.5% (67 of 200) |

---

<div style="page-break-after: always;"></div>

## Activity #4

1. Use GenAI to speed up the creation of unit tests, focusing on the request manager and the framework utilities, ensuring the stability of the core logic of the framework. Include the prompt and procedure used with generative AI.

---

### 4.1 Unit Tests Generated with GenAI for the Request Manager and Framework Utilities

#### 4.1.1 Scope of the Unit Tests

| Core Component | File | Unit Test File | Behaviors Covered | Owner |
|---|---|---|---|---|
| `RequestManager` | `core/api/RequestManager.ts` | `core/api/__tests__/RequestManager.test.ts` | Singleton lifecycle & reset isolation, `clientCache` hit/miss reuse, `getDefaultClient()` config/headers/`validateStatus`, auth strategies (`bearer`, `basic` explicit/env/empty fallback, `none`), `omitNotionVersion`, custom & `null` `notionVersion`, `extraHeaders` merging, and request/response timing & `Logger.debug` interceptors (`_startTime`, `durationMs`) | Gabriel Guaman |
| `Logger` | `core/utils/logger.ts` | `core/utils/__tests__/logger.test.ts` | Singleton initialization, default/`LOG_LEVEL`/`DEBUG` level resolution, default & custom `LOG_FILE_PATH`, dual synchronous multistreams, secret redaction paths (`[REDACTED]`), and `normalizeMeta` (`undefined`, object/primitive, `Error`) | Sebastián Pereyra |
| `EnvConfig` | `core/utils/envConfig.ts` | `core/utils/__tests__/envConfig.test.ts` | `dotenv` loaded once, defaults, values from the environment, empty strings, integer timeout, invalid timeout rejected, missing token throws, Singleton and frozen values | Kevin Uruchi |
| `Logger` | `core/utils/logger.ts` | <!-- TODO --> | <!-- TODO: levels, redaction --> | |
| `LogReporter` | `core/utils/logReporter.ts` | <!-- TODO --> | <!-- TODO: NDJSON parsing, malformed lines, metrics --> | |
| `SchemaValidator` | `core/utils/schemaValidator.ts` | <!-- TODO --> | <!-- TODO: validate / assertValid --> | |
| `DataFactory` | `core/utils/dataFactory.ts` | `core/utils/__tests__/dataFactory.test.ts` | `title` (prefix, 4-char padded suffix, random=0), `uuid` (v4 format, uniqueness), `text` (length, charset edges), `url`, `integer` (default range, inclusive bounds, min=max, negatives, min>max error), `pick` (membership, first/last element, no mutation, empty error) | Karen Cruz |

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

##### Karen Ivonne Cruz Alvarez — DataFactory

```text
You are a senior QA automation engineer working on a TypeScript test framework (Vitest 5, Node 22).
Write unit tests for the file below, which is a Core Layer utility with no dependency on Notion.

Requirements:
- Use Vitest only (describe / it / it.each / vi.spyOn). No network, no environment variables.
- Cover every public static method: title, uuid, text, url, integer, pick.
- For each method test: the default parameters, custom parameters, boundary values
  (min, max, length 0, one-element array) and invalid input.
- Make randomness deterministic by mocking Math.random with vi.spyOn and restoring it in afterEach.
- Do not assert on implementation details; assert on the observable result (format via regex, ranges, errors).
- Name each test as a behavior ("returns ... when ...").
- If you find behavior that looks like a bug, do not hide it: write the test for the behavior you would
  expect and tell me which test would fail.
- Target: 100 % line and branch coverage.

Source file:
<content of core/utils/dataFactory.ts>
```

#### 4.1.3 Generation and Validation Procedure

##### Sebastián Pereyra — Logger

1. **GenAI tool used:** Gemini (Antigravity assistant).
2. **Input provided:** `core/utils/logger.ts`, `tsconfig.json`, `eslint.config.js`, and `.prettierrc`.
3. **Storage:** `core/utils/__tests__/logger.test.ts` (`8` unit test cases: `UNIT_LOG_001` to `UNIT_LOG_008`). Moved from `tests/unit/core/` to the `__tests__` folder of its module to follow the convention of the team, so `npm run test:unit` runs it with the rest of the unit tests.
4. **Review and adjustments:**
   - Updated the dynamic `import()` path inside `importLogger()` to `../logger.js` to resolve `TS2835` under `tsconfig.json` (`"moduleResolution": "NodeNext"`).
   - Added explicit typed mock parameters on `vi.fn(...)` factories for `pino` and `pino.destination` so `tsc --noEmit` with `"strict": true` validates `.mock.calls` cleanly without `any`.
   - Added `vi.resetModules()` and `process.env` restoration in `beforeEach` / `afterEach` so module-level `dotenv.config()` and `Logger.logFilePath` re-evaluate cleanly per test case.
   - Verified zero ESLint errors/warnings on `logger.test.ts` and Prettier formatting compliance.
5. **Mocking strategy:** Mocked `pino` (`default`, `.destination`, `.multistream`, `.stdTimeFunctions.isoTime`), `pino-pretty`, and `dotenv` with `vi.mock`, plus isolated `process.env` snapshots so no real files or console side streams are created during unit runs.
6. **Execution:**

```bash
npm run test:unit:logger
# Coverage requires @vitest/coverage-v8 in devDependencies:
# npx vitest run core/utils/__tests__/logger.test.ts --coverage
```

##### Gabriel Marcos Guaman Ortuño — RequestManager

1. **GenAI tool used:** Google Gemini (Antigravity coding assistant).
2. **Input provided:** `core/api/RequestManager.ts`, `core/utils/envConfig.ts`, `core/utils/logger.ts`, `tsconfig.json`, and `eslint.config.js`.
3. **Storage:** Saved at `core/api/__tests__/RequestManager.test.ts` (`18` isolated unit tests: `UT_REQ_MGR_001`–`UT_REQ_MGR_018`). Moved from `tests/unit/core/` to the `__tests__` folder of its module to follow the convention of the team, so `npm run test:unit` runs it with the rest of the unit tests.
4. **Review and adjustments:**
   - Replaced `as any` Singleton resets with `Reflect.set(RequestManager, 'instance', undefined)` and `Reflect.get(stampedConfig, '_startTime')` to comply with ESLint `@typescript-eslint/no-explicit-any` with zero warnings.
   - Added explicit edge-branch tests (`UT_REQ_MGR_008` bearer without token, `UT_REQ_MGR_011` basic with unset env vars, `UT_REQ_MGR_018` missing HTTP `method` and missing `_startTime` fallback) so every executable line and conditional branch in `core/api/RequestManager.ts` is verified.
   - Added deterministic `performance.now` mocking and `OAUTH_CLIENT_ID` / `OAUTH_CLIENT_SECRET` save/restore in `beforeEach` / `afterEach`.
5. **Mocking strategy:**
   - `vi.mock('axios')` stubs `axios.create` with a factory returning a typed mock `AxiosInstance` whose `interceptors.request.use` and `interceptors.response.use` capture callback references for direct synchronous invocation (zero HTTP traffic).
   - `vi.spyOn(EnvConfig, 'load')` injects deterministic configuration values (`baseUrl`, `notionVersion`, `token`, `timeoutMs`) without requiring `.env` secrets.
   - `vi.spyOn(Logger, 'debug').mockImplementation(() => undefined)` prevents unit tests from writing to `logs/test-execution.log` or polluting console output.
6. **Execution & verification:**
   - `npx vitest run core/api/__tests__/RequestManager.test.ts` -> **18 passed, 0 failed (`11ms` test time, `354ms` total)**.
   - `npx tsc --noEmit` -> **0 errors**.
   - `npx eslint core/api/__tests__/RequestManager.test.ts` & `npx prettier --check core/api/__tests__/RequestManager.test.ts` -> **0 errors, 0 warnings**.
   - *Coverage provider note:* `@vitest/coverage-v8` is not currently installed in the shared `package.json` (excluded from individual edits); manual branch-by-branch audit confirms all 6 methods and all 14 conditional branches of `core/api/RequestManager.ts` are exercised and ready for automated `--coverage` reporting once the team adds `@vitest/coverage-v8`.

```bash
npx vitest run core/api/__tests__/RequestManager.test.ts
npx tsc --noEmit
```

##### Karen Ivonne Cruz Alvarez — DataFactory

1. **GenAI tool used:** Claude (Anthropic).
2. **Input provided:** the full source of `core/utils/dataFactory.ts` plus the prompt above (and the testing stack: Vitest 5, TypeScript, Node 22).
3. **Storage:** `tests/unit/core/dataFactory.test.ts`; Vitest config in `vitest.unit.config.ts` (`include: tests/unit/**`), separate from the live-API config so unit tests run without a Notion token. After the merge with the rest of the team, the file was moved to `core/utils/__tests__/dataFactory.test.ts` and `vitest.unit.config.ts` was merged into the `unit` project of `vitest.config.mts`, so `npm run test:unit` runs it together with the other unit tests.
4. **Review and adjustments:** the generated tests were read line by line and run. The first run exposed three real defects in `DataFactory` that the tests documented: (a) `title()` produced a short or empty suffix when `Math.random()` returned values such as `0.5` or `0`; (b) `integer(10, 1)` returned a number outside the range instead of failing; (c) `pick([])` returned `undefined` typed as `T`. The code was fixed (padding, `RangeError`, `Error`) and the tests kept as regression protection. Flaky-prone assertions (uniqueness of 50 random titles) were relaxed to `size > 1`.
5. **Mocking strategy:** `vi.spyOn(Math, 'random')` for deterministic boundaries (`0` → first element/min, `0.999999` → last element/max), restored with `vi.restoreAllMocks()` in `afterEach`. `DataFactory` has no HTTP or env dependency, so Axios and `process.env` are not involved.
6. **Execution:** commands below.

```bash
npm run test:unit
npm run test:coverage
```

#### 4.1.4 Results

| Component | Unit Tests | Passed | Failed | Line Coverage | Branch Coverage |
|---|---:|---:|---:|---:|---:|
| `RequestManager` | 18 | 18 | 0 | 100% | 100% |
| `Logger` | 8 | 8 | 0 | 100% | 100% |
| `EnvConfig` | 18 | 18 | 0 | 100% | 100% |
| `LogReporter` | 0 | | | 0% | 0% |
| `SchemaValidator` | 0 | | | 0% | 0% |
| `DataFactory` | 26 | 26 | 0 | 100 % | 100 % |
| `assertions.ts` (not in scope) | 0 | | | 0% | 0% |
| **Total `core/`** | **70** | **70** | **0** | **40.39%** | **38.07%** |

The coverage was measured on 2026-11-30 with `npm run test:unit:coverage` (Vitest 5.1.1 with `@vitest/coverage-v8`), after merging the four unit suites into the `unit` project of `vitest.config.mts` and moving every test file to the `__tests__` folder of its module.

```text
---------------------|---------|----------|---------|---------|-------------------
File                 | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
---------------------|---------|----------|---------|---------|-------------------
All files            |   40.62 |    38.07 |      60 |   40.39 |
 api                 |     100 |      100 |     100 |     100 |
  RequestManager.ts  |     100 |      100 |     100 |     100 |
 utils               |   30.59 |    28.23 |      50 |   30.27 |
  assertions.ts      |       0 |        0 |       0 |       0 | 5-266
  dataFactory.ts     |     100 |      100 |     100 |     100 |
  envConfig.ts       |     100 |      100 |     100 |     100 |
  logReporter.ts     |       0 |        0 |       0 |       0 | 46-569
  logger.ts          |     100 |      100 |     100 |     100 |
  schemaValidator.ts |       0 |        0 |       0 |       0 | 9-21
---------------------|---------|----------|---------|---------|-------------------
```

The four components that have unit tests (`RequestManager`, `Logger`, `EnvConfig` and `DataFactory`) reach 100% of statements, branches, functions and lines, and the coverage thresholds of `vitest.config.mts` keep them there in every pipeline run. The total of `core/` is 40.39% of lines and 38.07% of branches because `logReporter.ts` (lines 46 to 569) and `schemaValidator.ts` still have no unit tests, and they are pending in table 4.1.1. `assertions.ts` also counts in the total, although it imports `vitest` and the Notion schemas and works as a helper of the API tests rather than as core logic. Section 2.3 already suggests moving it to `tests/hooks/common/`, which would remove it from this measurement.

![Unit Tests Coverage of core/](./caps/kevin_uruchi/act4_unit_coverage.png)

#### Kevin Uruchi Coarite - EnvConfig

`EnvConfig` is the Singleton that loads the environment of the whole framework. `RequestManager` and `BlocksAPI` read the base URL, the `Notion-Version`, the token and the timeout from it, so an error in this class breaks every request of every module before any test reaches Notion. That makes it a good first target for unit tests, because its logic is small but every module depends on it.

##### Prompt Used

```text
You are helping me write unit tests for the core of an API test automation framework
(TypeScript, Vitest 5.1, Node, CommonJS package with "moduleResolution": "NodeNext").

Component under test: core/utils/envConfig.ts (file attached). It is a Singleton that calls
dotenv.config() when the module is imported and exposes EnvConfig.load() with four readonly
fields (baseUrl, notionVersion, token, timeoutMs). It throws when NOTION_TOKEN is missing.

Write the unit tests in core/utils/__tests__/envConfig.test.ts following these rules:
1. Cover every behavior and every branch: defaults of each variable, values read from the
   environment, empty strings, the conversion of TIMEOUT_MS to an integer, the error when
   NOTION_TOKEN is missing or empty, and the Singleton (same instance, values frozen after the
   first load, a failed load must not be cached).
2. The tests must never read the real .env file nor call Notion. Mock "dotenv" with vi.mock
   and set the variables only with vi.stubEnv / vi.unstubAllEnvs.
3. The Singleton keeps state in a static field. Reset it between tests with vi.resetModules()
   and a dynamic import, without changing the production code for testing purposes.
4. Use the ID format UT_ENV_NNN in the test titles and the tag 'unit' on the root describe
   ({ tags: ['unit'] }, Vitest native tags).
5. If you find an input that the current code handles in an unsafe way, write the test with
   the behavior it SHOULD have, tell me which test fails and propose the smallest fix.
6. Give me the commands to run only these tests and to get the coverage of core/ with v8.
```

##### Generation and Validation Procedure

1. **GenAI tool used.** Claude (Anthropic), working with access to the repository through the Claude desktop app, so it could read `envConfig.ts`, `RequestManager.ts` and the Vitest configuration before writing the tests.
2. **Input provided.** `core/utils/envConfig.ts`, `core/api/RequestManager.ts` (to see how `EnvConfig` is consumed), `package.json`, `tsconfig.json`, `vitest.config.mts` and the prompt above.
3. **Storage.** Inside the module, in `core/utils/__tests__/envConfig.test.ts`, following the `__tests__` convention recommended in class so unit tests stay separate from the API tests in `tests/scenarios/`.
4. **Review and adjustments.** The generated file was reviewed case by case before keeping it.
   - A test that only checked `typeof EnvConfig.load === 'function'` was removed because it did not verify any behavior.
   - `tsc --noEmit` rejected the dynamic `import('../envConfig')` with error TS2835, because with `NodeNext` a dynamic import is resolved as ECMAScript and needs the extension. It was changed to `import('../envConfig.js')`, which Vitest maps to the `.ts` file.
   - The first run gave **15 passed and 3 failed**. The three failures were `UT_ENV_009` with `TIMEOUT_MS` set to `"abc"`, `"-1"` and `"0"`. The current code accepted them and produced `NaN`, `-1` and `0`, and for Axios a timeout of `0` means no timeout at all, so a hanging request would block the whole run. This was a real defect of the framework, not of the test, so the fix went to the production code (below).
5. **Mocking strategy.** `dotenv` is replaced with `vi.mock('dotenv', ...)` and a `vi.hoisted` spy, so the real `.env` with the team token is never read and the import side effect can be asserted. Every variable is set with `vi.stubEnv` in `beforeEach` and restored with `vi.unstubAllEnvs` in `afterEach`. Each test calls `vi.resetModules()` and imports the module again, which gives a fresh Singleton without adding a reset method to the production class.
6. **Execution.**

```bash
npm install                    # installs @vitest/coverage-v8 (devDependency, same version as Vitest)
npm run test:unit              # vitest run --project unit            -> every unit test in core/**/__tests__
npm run test:unit:coverage     # vitest run --project unit --coverage -> coverage/index.html
npx vitest run --project unit --tags-filter=unit
```

##### Defect Found and Fixed in `EnvConfig`

```typescript
// core/utils/envConfig.ts (added after the NOTION_TOKEN check)
// Fail fast on a wrong timeout. parseInt('abc') is NaN, and 0 means "no timeout" for Axios,
// so a hanging request would block the whole run instead of failing
if (!Number.isInteger(this.timeoutMs) || this.timeoutMs <= 0) {
  throw new Error(`TIMEOUT_MS must be a positive integer, received "${process.env.TIMEOUT_MS}"`);
}
```

The default value of `15000` and every valid value keep working exactly as before, so the API tests of the team are not affected.

##### Unit Tests of `EnvConfig`

| ID | Behavior Verified | Group |
|---|---|---|
| `UT_ENV_001` | `dotenv.config()` is called once when the module is imported | Loading of `.env` |
| `UT_ENV_002` | Later `load()` calls do not call `dotenv.config()` again | Loading of `.env` |
| `UT_ENV_003` | Default base URL `https://api.notion.com/v1` | Defaults |
| `UT_ENV_004` | Default `Notion-Version` `2025-09-03` | Defaults |
| `UT_ENV_005` | Default timeout of `15000` ms | Defaults |
| `UT_ENV_006` (x3) | An empty `NOTION_BASE_URL`, `NOTION_VERSION` or `TIMEOUT_MS` falls back to the default | Defaults |
| `UT_ENV_007` | Every variable is read when all of them are set | Environment values |
| `UT_ENV_008` | `TIMEOUT_MS` is converted to an integer (`"2500.9"` becomes `2500`) | Environment values |
| `UT_ENV_009` (x3) | `"abc"`, `"-1"` and `"0"` are rejected with a clear error | Environment values |
| `UT_ENV_010` | A missing `NOTION_TOKEN` throws | Required token |
| `UT_ENV_011` | An empty `NOTION_TOKEN` throws | Required token |
| `UT_ENV_012` | A failed load is not cached, a later `load()` works once the token exists | Required token |
| `UT_ENV_013` | `load()` always returns the same instance | Singleton |
| `UT_ENV_014` | The first values are kept even if the environment changes afterwards | Singleton |

##### Results

| Run | Tests | Passed | Failed | Lines | Branches | Functions |
|---|---:|---:|---:|---:|---:|---:|
| Before the fix | 18 | 15 | 3 | Not measured | Not measured | Not measured |
| After the fix | 18 | 18 | 0 | **100%** | **100%** | **100%** |

The coverage shown here is code coverage of `envConfig.ts` produced by the unit tests. It does not measure the Notion API, which is the coverage analysed in section 3.3.

![EnvConfig Unit Tests](./caps/kevin_uruchi/act4_unit_envconfig.png)

![EnvConfig Coverage](./caps/kevin_uruchi/act4_unit_coverage.png)

---

<div style="page-break-after: always;"></div>

## Activity #5

1. Establish a continuous integration structure for continuous development on the automation framework.
2. Include the continuous testing execution structure to automate the execution and monitoring of the tests.
3. Execute the automated tests consecutively and maintain the results.

---

### 5.1 Continuous Integration Structure

**Platform:** GitHub Actions (the repository is `sqe3-organization/sqe3-2026-group2`). **Branching flow:** feature work lands on `week_X` branches, a pull request targets `main`. The workflow (`.github/workflows/ci.yml`) has four jobs:

| Job | Purpose | Needs Notion secrets |
|---|---|---|
| `quality` | Lint, format check, type check, unit tests with coverage on `core/` | No (dummy token, no network) |
| `smoke` | `@smoke` cases against the live API; gate for the next job | Yes |
| `regression` | Full suite or the suite chosen on manual dispatch | Yes |
| `notify-nightly-failure` | Opens a GitHub issue when the scheduled run fails | No |

**Triggers:** `push` to `main` and `week_*`; `pull_request` to `main` and `week_*`; nightly `schedule` (06:00 UTC); manual `workflow_dispatch` with a `suite` input (`smoke`, `regression`, `e2e`, `blocks`, `pages`).

#### 5.1.1 Pipeline Diagram

```mermaid
flowchart LR
    A[Push / PR to week_X or main] --> B[npm ci]
    B --> C[Lint and format check]
    C --> D[Type check tsc --noEmit]
    D --> E[Unit tests + coverage core/]
    E -->|fails| X[Stop: no Notion calls made]
    E --> F[Smoke tests @smoke]
    F --> G{main push, nightly cron or manual?}
    G -->|no: PR / week_X| Z[Publish smoke reports]
    G -->|yes| H[Regression tests]
    H --> I[Summary by module + log report]
    I --> J[Upload artifacts: reports, logs, coverage]
    H -->|nightly failure| K[Open GitHub issue]
```

#### 5.1.2 Pipeline Stages

| Stage | Command | Trigger | Fails the Pipeline If |
|---|---|---|---|
| Install | `npm ci` | Every run | `package-lock.json` out of sync or registry error |
| Lint | `npm run lint` / `npm run format:check` | Every run (`quality`) | Any ESLint error or unformatted file |
| Type check | `npm run typecheck` (`tsc --noEmit`) | Every run (`quality`) | Any TypeScript error |
| Unit tests | `npm run test:coverage` (includes `test:unit`) | Every run (`quality`) | A unit test fails or a coverage threshold is not met |
| Smoke | `npm run test:smoke` | Push, PR (not from forks), nightly, manual | Any `@smoke` case fails; blocks the regression job |
| Regression | `npm run test:regression` | Push to `main`, nightly, manual | Any case fails (reports are still uploaded: `if: always()`) |

#### 5.1.3 Pipeline Configuration File

```yaml
# .github/workflows/ci.yml
# CI + continuous testing for the Notion API automation framework (SQE III — Lab 05).
name: CI

on:
  push:
    branches: [main, "week_*"]
  pull_request:
    branches: [main, "week_*"]
  schedule:
    - cron: "0 6 * * *" # 06:00 UTC = 02:00 America/La_Paz, full nightly regression
  workflow_dispatch:
    inputs:
      suite:
        description: "Suite to run against Notion"
        type: choice
        default: regression
        options: [smoke, regression, e2e, blocks, pages]

# Notion rate-limits per integration (~3 req/s): never run two live-API workflows at once.
concurrency:
  group: notion-api
  cancel-in-progress: false

permissions:
  contents: read

env:
  NODE_VERSION: "22"
  NOTION_BASE_URL: https://api.notion.com/v1
  NOTION_VERSION: ${{ vars.NOTION_VERSION || '2025-09-03' }}
  PAGES_SLA_MS: ${{ vars.PAGES_SLA_MS || '5000' }}
  LOG_LEVEL: info

jobs:
  # ---------------------------------------------------------------- static checks + unit tests (no secrets)
  quality:
    name: Lint, types and unit tests
    runs-on: ubuntu-latest
    timeout-minutes: 10
    env:
      NOTION_TOKEN: dummy-token-for-unit-tests # unit tests never reach the network
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run format:check
      - run: npm run typecheck
      - name: Unit tests with coverage (core/)
        run: npm run test:coverage
      - name: Publish unit report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: unit-and-coverage-${{ github.run_number }}
          path: |
            coverage/
            reports/
          retention-days: 30
          if-no-files-found: ignore

  # ---------------------------------------------------------------- smoke: every push / PR (live Notion API)
  smoke:
    name: Smoke tests (@smoke)
    needs: quality
    # Secrets are not exposed to PRs coming from forks.
    if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    timeout-minutes: 15
    env:
      # Secrets
      NOTION_TOKEN: ${{ secrets.NOTION_TOKEN }}
      RESTRICTED_TOKEN: ${{ secrets.RESTRICTED_TOKEN }}
      OAUTH_CLIENT_ID: ${{ secrets.OAUTH_CLIENT_ID }}
      OAUTH_CLIENT_SECRET: ${{ secrets.OAUTH_CLIENT_SECRET }}
      OAUTH_ACCESS_TOKEN: ${{ secrets.OAUTH_ACCESS_TOKEN }}
      OAUTH_REFRESH_TOKEN: ${{ secrets.OAUTH_REFRESH_TOKEN }}
      OAUTH_AUTH_CODE: ${{ secrets.OAUTH_AUTH_CODE }}
      # Variables
      NOTION_ROOT_PAGE_ID: ${{ vars.NOTION_ROOT_PAGE_ID }}
      PARENT_PAGE_ID: ${{ vars.PARENT_PAGE_ID }}
      NOTION_UNSHARED_PAGE_ID: ${{ vars.NOTION_UNSHARED_PAGE_ID }}
      NOTION_PAGE_ID: ${{ vars.NOTION_PAGE_ID }}
      NOTION_DATABASE_ID: ${{ vars.NOTION_DATABASE_ID }}
      NOTION_USER_ID: ${{ vars.NOTION_USER_ID }}
      OAUTH_REDIRECT_URI: ${{ vars.OAUTH_REDIRECT_URI }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: npm
      - run: npm ci
      - name: Run smoke suite
        run: npm run test:smoke
      - name: Summary by module / owner
        if: always()
        run: npm run report:summary
      - name: Log report
        if: always()
        run: npm run report:logs
      - name: Publish smoke reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: smoke-reports-${{ github.run_number }}
          path: |
            reports/
            logs/
          retention-days: 30
          if-no-files-found: ignore

  # ---------------------------------------------------------------- regression: main, nightly, manual
  regression:
    name: Regression tests (full suite)
    needs: smoke
    if: >-
      github.event_name == 'schedule' ||
      (github.event_name == 'push' && github.ref == 'refs/heads/main') ||
      (github.event_name == 'workflow_dispatch')
    runs-on: ubuntu-latest
    timeout-minutes: 45
    env:
      # Secrets
      NOTION_TOKEN: ${{ secrets.NOTION_TOKEN }}
      RESTRICTED_TOKEN: ${{ secrets.RESTRICTED_TOKEN }}
      OAUTH_CLIENT_ID: ${{ secrets.OAUTH_CLIENT_ID }}
      OAUTH_CLIENT_SECRET: ${{ secrets.OAUTH_CLIENT_SECRET }}
      OAUTH_ACCESS_TOKEN: ${{ secrets.OAUTH_ACCESS_TOKEN }}
      OAUTH_REFRESH_TOKEN: ${{ secrets.OAUTH_REFRESH_TOKEN }}
      OAUTH_AUTH_CODE: ${{ secrets.OAUTH_AUTH_CODE }}
      # Variables
      NOTION_ROOT_PAGE_ID: ${{ vars.NOTION_ROOT_PAGE_ID }}
      PARENT_PAGE_ID: ${{ vars.PARENT_PAGE_ID }}
      NOTION_UNSHARED_PAGE_ID: ${{ vars.NOTION_UNSHARED_PAGE_ID }}
      NOTION_PAGE_ID: ${{ vars.NOTION_PAGE_ID }}
      NOTION_DATABASE_ID: ${{ vars.NOTION_DATABASE_ID }}
      NOTION_USER_ID: ${{ vars.NOTION_USER_ID }}
      OAUTH_REDIRECT_URI: ${{ vars.OAUTH_REDIRECT_URI }}
      SUITE: ${{ github.event.inputs.suite || 'regression' }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: npm
      - run: npm ci
      - name: Run selected suite
        run: |
          case "$SUITE" in
            smoke)  npm run test:smoke ;;
            e2e)    npm run test:e2e ;;
            blocks) npm run test:blocks ;;
            pages)  npm run test:pages ;;
            *)      npm run test:regression ;;
          esac
      - name: Summary by module / owner
        if: always()
        run: npm run report:summary
      - name: Log report
        if: always()
        run: npm run report:logs
      - name: Publish regression reports
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: regression-reports-${{ github.run_number }}
          path: |
            reports/
            logs/
          retention-days: 30
          if-no-files-found: ignore

  # ---------------------------------------------------------------- monitoring: open an issue when the nightly run fails
  notify-nightly-failure:
    name: Open issue on nightly failure
    needs: [quality, smoke, regression]
    if: failure() && github.event_name == 'schedule'
    runs-on: ubuntu-latest
    permissions:
      issues: write
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
        run: |
          gh issue create --repo "$GITHUB_REPOSITORY" \
            --title "Nightly regression failed — $(date -u +%F)" \
            --body "Run: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID. Download the artifacts (reports/html, junit.xml, logs) to triage."
```

#### 5.1.4 Secrets Management

| Secret / Variable | Stored In | Used By |
|---|---|---|
| `NOTION_TOKEN` | Repository **secret** (Settings → Secrets and variables → Actions), read with `secrets.NOTION_TOKEN` | `smoke`, `regression` (`EnvConfig` throws if missing) |
| `RESTRICTED_TOKEN` | Repository secret | Users module (403 case) |
| `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET` | Repository secrets | OAuth suites and `RequestManager` basic auth |
| `OAUTH_ACCESS_TOKEN`, `OAUTH_REFRESH_TOKEN`, `OAUTH_AUTH_CODE` | Repository secrets | OAuth suites (interactive grants are skipped when they are placeholders) |
| `NOTION_ROOT_PAGE_ID`, `PARENT_PAGE_ID` | Repository **variables**, read with `vars.X` | Pages, Blocks and Databases preconditions |
| `NOTION_UNSHARED_PAGE_ID` | Repository variable | Pages (`TC_PAGES_PROP_012`, `TC_PAGES_PATCH_021`, skipped if empty) |
| `NOTION_PAGE_ID`, `NOTION_DATABASE_ID`, `NOTION_USER_ID` | Repository variables | Blocks, Databases and Users suites. `NOTION_USER_ID` is optional and must be a Notion user UUID. A placeholder such as `your_notion_user_id` is ignored by the Pages hooks, which then discover the users with `GET /v1/users` |
| `NOTION_VERSION` (`2025-09-03`), `PAGES_SLA_MS` (`5000`), `OAUTH_REDIRECT_URI` | Repository variables, with a default in the workflow for the first two | All live-API jobs |
| `NOTION_BASE_URL`, `LOG_LEVEL` | Plain `env:` in the workflow | All jobs |

Every ID must belong to the same Notion workspace as the `NOTION_TOKEN` of the pipeline, because the integration only sees the pages shared with it. The workflow repeats the `env:` block in `smoke` and `regression` on purpose. A YAML anchor (`&notion-env` / `<<: *notion-env`) was tried first and GitHub Actions rejected the file with *A mapping was not expected*.

Rules: `.env` is never committed (only `.env.example`); secrets are not exposed to pull requests from forks (the `smoke` job is skipped for them); the `Logger` redacts `Authorization`, `token`, `client_secret` and similar fields, so tokens do not leak into the uploaded `logs/` artifact. The six secrets must be created in the repository before the first live run; the workflow cannot create them.

---

### 5.2 Continuous Testing Structure

Continuous testing means the suite runs without anyone launching it and a failure reaches a person.

| Element | Implementation | Details |
|---|---|---|
| Scheduled execution | `schedule: cron '0 6 * * *'` | Full regression every night at 02:00 La Paz (06:00 UTC), when the Notion workspace is least used; also runs `quality` and `smoke` first |
| Report publishing | `actions/upload-artifact@v4` | Per run: `reports/` (HTML, JUnit, JSON, `summary.md`, log report), `logs/` and `coverage/`; uploaded with `if: always()` so failed runs keep their evidence |
| Result history | Workflow run list + artifacts, 30-day retention | Each run is named by `run_number`; `summary.md` is also appended to the run's job summary, so the status per module is visible without downloading anything |
| Notifications | GitHub failed-run e-mail + `notify-nightly-failure` job | A failed nightly run opens an issue with the run link; failures on PRs are shown as a red check |
| Rate-limit handling | `concurrency: group: notion-api` + `fileParallelism: false` + 350 ms throttle in the Blocks hooks | Two pipelines never hit the same integration at once and files run sequentially; `TC_BLK_APP_018` accepts `[200, 429]` by design |

---

### 5.3 Consecutive Execution and Maintenance of the Results

#### 5.3.1 Execution History

| Run # | Date | Trigger | Suite | Total | Passed | Failed | Skipped | Duration | Link / Evidence |
|---:|---|---|---|---:|---:|---:|---:|---|---|
| `1` | 2026-11-30 00:53 | Push to `feature/pages-week-5` | Smoke | 197 | 5 | 0 | 192 | 29.2 s | 7 suite files failed to load with *The Vitest config doesn't define any tags*. `vitest.config.ts` shadowed `vitest.config.mts` |
| `2` | 2026-11-30 02:26 | Push | None | 0 | 0 | 0 | 0 | 0 s | *Invalid workflow file (Line 74, Col 10): A mapping was not expected*, caused by the YAML anchor |
| `3` | 2026-11-30 02:29 | Push | Smoke (`@smoke\|[Smoke]`) | 27 executed (331 listed) | 23 | 4 | 304 | 112.8 s | 3 Pages failures from the `NOTION_USER_ID` placeholder, 1 Databases failure from the legacy query endpoint |
| `4` | <!-- TODO --> | Push / `workflow_dispatch` | Smoke + Regression | | | | | | Run after the fixes of runs 1 to 3 |

#### 5.3.2 Stability Analysis (Flaky Tests)

| Test Case | Module | Run 1 | Run 2 | Run 3 | Cause | Action |
|---|---|---|---|---|---|---|
| `TC_PAGES_PROP_001`, `TC_E2E_001_Step2/3` | Pages | Not loaded | Not run | Failed | Deterministic. Wrong value in a GitHub variable, not a flaky test | Placeholder ignored in `pagesHooks.ts`, variable to be corrected in GitHub |
| `TC_DB_QUERY_001` | Databases & Search | Not loaded | Not run | Failed | Deterministic. Endpoint retired in `Notion-Version 2025-09-03` | Query through the data source in `DatabasesAPI` |
| Every scenario file | All | Not loaded | Not run | Passed (config) | Deterministic. Configuration conflict after the merge | Single `vitest.config.mts` (`K8`) |

No flaky behavior appeared in the pipeline runs so far. Every failure repeated in the same way until its cause was removed, which is the opposite of a flaky test. The only flaky case found in Lab 05 is `TC_E2E_011_Step2` in the local runs of section 2.2, already fixed.

#### 5.3.3 Maintenance of the Results

> **Pending evidence.** The three consecutive runs have to be produced on the real repository (push to `week_X` ×2 and one manual `workflow_dispatch` with `suite: regression`, or three nightly runs). Fill the tables above from each run's job summary (`summary.md`) and paste the run URL in the last column. The numbers must come from the runs; none are filled here.

**Procedure to maintain the results between runs**

1. Open the run, download the `*-reports-<run_number>` artifact and read `reports/html/index.html` for the failed cases.
2. Classify each failure with the categories of 2.2.3 (API change, outdated expectation, flaky, framework bug, environment). A case that fails in one run and passes in the next without a code change goes to 5.3.2 as flaky.
3. Fix on a `week_X` branch; the PR re-runs `quality` + `smoke` before merge.
4. For flaky cases, first remove the cause (missing throttle, shared state between tests, unprovisioned precondition) before considering a retry.
5. Record the fix in 3.2 (type of maintenance) and keep the artifact of the failed run (30 days) as evidence.
6. Re-run the regression and compare against the previous row of 5.3.1.

<!-- ![CI Pipeline Run](./caps/<member>/act5_pipeline.png) -->

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 05 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | Tagged & organized all 6 `Users` & `OAuth` suites (`71` tests: 6 `[Smoke] [P1] [Regression]`, `[Regression] [P2]`, `[Regression] [P3]`, typed `describe` blocks); executed baseline run (`58/71` passed, `13` failed, `18.95s`); implemented 3 refactoring improvements (`429` `Retry-After` backoff in `UsersAPI`/`OAuthAPI`, deduplicated hooks + `assertSchemaSuccessContract` + failure diagnostics, placeholder-aware OAuth skip guards + live Notion `2025-09-03`/RFC 7009 & 7662 contract alignment -> `69/69` executed passed, `2` cleanly skipped, `0` failed in `16.38s`); authored 18 isolated unit tests for `RequestManager` (`core/api/__tests__/RequestManager.test.ts`, `18/18` passed in `11ms`, zero HTTP calls). | `1.1.2`, `1.1.5`, `1.2.4`, `2.2.2`, `2.2.3`, `2.3`, `3.1.4`, `3.2`, `3.3.1`, `3.3.2`, `3.3.3`, `4.1` (`RequestManager`) | Completed — verified with Vitest (`69/69` executed scenario tests + `6/6` smoke + `18/18` unit tests), `npx tsc --noEmit`, ESLint, and Prettier. |
| **Valentina Molina Bustillos** | <!-- TODO --> | <!-- TODO --> | <!-- TODO --> |
| **Karen Ivonne Cruz Alvarez** | Blocks module (5 endpoints, 61 static cases): tagging (`@smoke`, `@P1–P3`), shared constants, per-module report script; `DataFactory` unit tests and hardening; CI/CD pipeline (GitHub Actions: quality, smoke, regression, nightly cron, artifacts, issue on failure) | 1.1 (Blocks), 1.2, 2.1, 2.3, 3.1.2, 3.2, 3.3 (Blocks), 4.1 (DataFactory), 5.1, 5.2, 5.3 | Code and documentation done. Pending: live-run figures (2.2, 3.3.2) and the three consecutive pipeline runs (5.3), which need the real Notion secrets |
| **Sebastián Pereyra** | • Standardized tagging (`[Happy Path]`, `[Negative]`, `[Boundary]`, `[E2E]`, `[Smoke]`, `[Regression]`), priority rules, and Vitest execution scripts for `Databases & Search` (`1.1`, `1.2`).<br>• Documented reporting configuration and module improvement findings (`2.1`, `2.2`, `2.3`).<br>• Documented formal specification (`databases_invalid_ids.spec.md`) and automated all 15 cases of `databases_invalid_ids.csv` in `databases.data-driven.test.ts`.<br>• Implemented `databases.update.test.ts` (`PATCH` + `in_trash` soft-delete/restore), `databasesSchemas.ts`, `CustomClientOptions`/`encodeURIComponent` support in `DatabasesAPI` & `SearchAPI`, and data-integrity assertions across all suites (`3.1.3`, `3.2`, `3.3`).<br>• Created offline GenAI unit tests for `core/utils/logger.ts` (`core/utils/__tests__/logger.test.ts`) (`4.1`). | • Activity #1 (`1.1.1`–`1.1.3`, `1.1.5`, `1.2.2`–`1.2.4`)<br>• Activity #2 (`2.1`–`2.3` — Databases & Search)<br>• Activity #3 (`3.1.3`, `3.2`, `3.3`)<br>• Activity #4 (`4.1` — `Logger`) | Offline unit tests (`logger.test.ts`), `tsc --noEmit`, ESLint, and Prettier verified; live Notion API runs (`2.2`, `3.2`, `3.3.2`) pending `.env` credentials. |
| **Kevin Uruchi** | Reduced the Pages suite from ~228 to 95 executions (67 test cases) and fixed its stale expectations (configurable `PAGES_SLA_MS`, E2E_011 without `/v1/search`, `NOTION_UNSHARED_PAGE_ID`), going from 15 failures to `95/95` passed. Created `vitest.config.mts` with native Vitest tags for the whole team (area, type, `p1`/`p2`/`p3`, `product-bug`, `documentation-bug`, `flaky`, `unit`) and tagged every Pages test (10 smoke, 63 `p2`, 22 `p3`) with the scripts `test:pages:smoke`, `test:pages:p1p2` and `test:pages:regression`. Added the HTML (single file) and JUnit reporters in `reports/` and the v8 coverage config with `@vitest/ui` and `@vitest/coverage-v8`. Fixed 247 lint errors and 146 warnings in Pages (0 and 0 after the refactor). Calculated the Pages coverage in three levels (endpoints, weighted by test type and parameters) and reviewed the contract against Notion-Version `2026-03-11`. Wrote 18 unit tests for `EnvConfig` with GenAI (100% lines, branches and functions) and fixed the `TIMEOUT_MS` defect they found. After merging the branches, unified the three Vitest configs into one `vitest.config.mts` with `unit` and `scenarios` projects, deduplicated `package.json`, moved every unit test to the `__tests__` folder of its module and fixed the CI (variables read with `vars.X`, all Notion and OAuth variables passed to the jobs, artifact paths, YAML anchor and nightly issue command), plus the `NOTION_USER_ID` placeholder in Pages and the data source query of `DatabasesAPI` found by the pipeline. | `1.1`, `1.1.5`, `1.2`, `1.2.4`, `2.1`, `2.2`, `2.2.2`, `2.3` (K1 to K7), `3.1.1`, `3.2`, `3.3`, `3.3.1`, `3.3.2`, `3.3.3`, `4.1` (`EnvConfig`), `5.1.3`, `5.1.4`, `5.3.1`, `5.3.2` | Completed. Verified with Vitest (`95/95` Pages tests, `10/10` smoke, `18/18` unit tests), `npx tsc --noEmit` and ESLint (0 errors and 0 warnings in Pages). Screenshots `act3_lint.png` and `act3_maintenance.png` pending |
