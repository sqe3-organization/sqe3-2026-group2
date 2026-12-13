<div align="center">

# SQE III Group Laboratory — Week 7 (Lab 07)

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
December 13, 2026

<br>

</div>

<div style="page-break-after: always;"></div>

## Table of Contents

1. [Activity #1](#activity-1)
   - [1.1 Load Testing with Postman Using Different Loads](#11-load-testing-with-postman-using-different-loads)
   - [1.2 HTTP 429 Too Many Requests](#12-http-429-too-many-requests)
2. [Activity #2](#activity-2)
   - [2.1 Comparison of Load Test Results with Other Teams](#21-comparison-of-load-test-results-with-other-teams)
   - [2.2 Tests with the Highest Response Time vs Amount of Data](#22-tests-with-the-highest-response-time-vs-amount-of-data)
   - [2.3 Reasons for the Similarities and Differences (Local vs Cloud)](#23-reasons-for-the-similarities-and-differences-local-vs-cloud)
3. [Activity #3](#activity-3)
   - [3.1 Performance Testing Capabilities of the Automation Tool](#31-performance-testing-capabilities-of-the-automation-tool)
   - [3.2 Proposal to Implement Performance Tests in the Framework](#32-proposal-to-implement-performance-tests-in-the-framework)
4. [Activity #4](#activity-4)
   - [4.1 Final Presentation Documents](#41-final-presentation-documents)
   - [4.2 Last Improvements to the API Automation Framework](#42-last-improvements-to-the-api-automation-framework)
5. [Activity #5](#activity-5)
   - [5.1 Retrospective Meeting](#51-retrospective-meeting)
   - [5.2 Feedback for Teammates](#52-feedback-for-teammates)
6. [Team Participation](#team-participation)

<div style="page-break-after: always;"></div>

## Activity #1

1. Practice implementing load tests using Postman with different loads.
2. Review applications that can return the status code 429 and describe the cause of this error.

---

### 1.1 Load Testing with Postman Using Different Loads

#### 1.1.1 Approach and Configuration

_TODO, describe the Postman Performance (Collection Runner) setup, environment, collection used and load profiles (fixed, ramp-up, spike, peak)._

| Parameter | Value |
|---|---|
| Tool | Postman Performance Testing (Collection Runner) |
| Application under test | Notion REST API `2025-09-03` |
| Environment | |
| Load profiles | Fixed, Ramp-up, Spike, Peak |
| Metrics collected | Avg, P90, P95, Max response time, error rate, throughput |

#### 1.1.2 Results by Module

#### Kevin Uruchi Coarite - Pages

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | 3 | 1 min | - | 24 | 498 | 897 | 1,016 | 1,070 | 4.17 % | 0.36 |
| Ramp-up (medium) | 3 | 2 min | 30 s | 47 | 454 | 551 | 889 | 977 | 6.38 % | 0.37 |
| Spike (high) | 5 | 1 min | - | 22 | 384 | 458 | 479 | 574 | 4.55 % | 0.33 |
| Peak | 3 | 2 min | - | 45 | 451 | 713 | 921 | 1,039 | 0.00 % | 0.36 |

> All values are taken directly from the summary of each Postman performance report (P90 and P95 included). Max is the highest value of the Max column in "Performance details for total duration".

Endpoints included in the collection (one happy path test case per endpoint of the `Notion API - Pages` collection)

- `POST /v1/pages` (TC_PAGES_001, create a page under a parent page)
- `GET /v1/pages/{page_id}` (TC_PAGES_GET_001, retrieve a page by its ID)
- `GET /v1/pages/{page_id}/properties/{property_id}` (TC_PAGES_PROP_001, retrieve simple property types)
- `POST /v1/pages/{page_id}/move` (TC_PAGES_MOVE_001, move a page under another page)
- `PATCH /v1/pages/{page_id}` (TC_PAGES_PATCH_001, update one property; TC_PAGES_PATCH_002 in the Peak run)

Each test case runs its own Setup in the pre-request script (parent page, data source or row created with `pm.sendRequest`) and its own Teardown in the test script (the created pages are moved to the trash).

Observations

- **Stable response time.** Avg stays between **384 and 498 ms** in every profile and does not grow with the number of virtual users. The highest single responses are `PATCH /v1/pages/{id}` (**1,070 ms**, Fixed) and `POST /v1/pages/{id}/move` (**1,039 ms**, Peak).
- **Every error is a `429 Too Many Requests`.** 1/24 in Fixed (`GET property`), 3/47 in Ramp-up (1 `POST /v1/pages`, 2 `GET page`), 1/22 in Spike (`GET page`) and 0/45 in Peak. No 4xx from test data and no 5xx.
- **Low measured throughput, real load is higher.** Postman reports only **~0.36 req/s** because it counts the 5 main requests, but each one also sends its preconditions and cleanup with `pm.sendRequest` (more than 20 extra calls per iteration, TC_PAGES_PROP_001 alone creates two databases and a row). Those calls are not in the report but they consume the same Notion budget of about 3 requests per second, which is why 429 appears with a measured throughput far below 3 req/s.
- **429 appears at the end of the run, not at the peak.** First 429 at ~**42 s** (Fixed), ~**110 s** (Ramp-up) and ~**58 s** (Spike). In the Spike the 5 VU peak finished without errors and the 429 arrived when only 1 VU was left, so the limiter works over a time window and not over the instantaneous load (same behaviour seen in the Data Sources module).
- **Peak without errors.** The two minutes with a short plateau of 3 VU stayed under the limit (0 %), so the burst tolerance of Notion absorbs short plateaus.
- **Conclusion.** The Pages endpoints answer in **~400–500 ms** under 1 to 5 VU. The limit of the run is the Notion rate limit, not endpoint degradation, and for heavier runs the setup calls should be moved out of the measured requests (or the virtual users reduced) to stay under ~3 req/s.

Load test results (screenshots)

Fixed (low)

![Load test Fixed - kevin](caps/kevin_uruchi/load_test_01.png)

Ramp-up (medium)

![Load test Ramp-up - kevin](caps/kevin_uruchi/load_test_02.png)

Spike (high)

![Load test Spike - kevin](caps/kevin_uruchi/load_test_03.png)

Peak

![Load test Peak - kevin](caps/kevin_uruchi/load_test_04.png)


#### Karen Ivonne Cruz Alvarez - Blocks

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | | | | | | | | | | |
| Ramp-up (medium) | | | | | | | | | | |
| Spike (high) | | | | | | | | | | |
| Peak | | | | | | | | | | |

Endpoints included in the collection

- `METHOD /v1/...`

Observations

- _TODO_

![Load test - karen](caps/karen/load_test_01.png)


#### Sebastián Pereyra - Databases & Search

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | | | | | | | | | | |
| Ramp-up (medium) | | | | | | | | | | |
| Spike (high) | | | | | | | | | | |
| Peak | | | | | | | | | | |

Endpoints included in the collection

- `METHOD /v1/...`

Observations

- _TODO_

![Load test - sebastian](caps/sebastian/load_test_01.png)


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | 3 | 1 min | - | 496 | 353 | ~464 | ~666 | 2,274 | 61.29 % | 7.48 |
| Ramp-up (medium) | 3 | 2 min | 30 s | 698 | 365 | ~508 | ~600 | 2,969 | 47.13 % | 5.53 |
| Spike (high) | 5 | 1 min | - | 240 | 405 | ~577 | ~731 | 3,749 | 20.00 % | 3.62 |
| Peak | 3 | 2 min | - | 538 | 390 | ~546 | ~705 | 1,786 | 34.20 % | 4.26 |
 
> Avg, Max, Error Rate, Throughput and Requests Sent are taken directly from each Postman performance report. Postman does not export global P90/P95 in the summary, so the values marked with `~` are the interval percentiles of the response-time chart averaged and weighted by the requests of each interval (the same weighting reproduces the reported Avg exactly).

Endpoints included in the collection

- `POST /v1/pages` (Setup, parent page)
- `PATCH /v1/pages/{page_id}` (Teardown, trash page)
- `POST /v1/comments`
- `GET /v1/comments/{comment_id}`
- `GET /v1/comments?block_id={block_id}`
- `POST /v1/file_uploads`
- `GET /v1/file_uploads/{file_upload_id}`
- `POST /v1/file_uploads/{file_upload_id}/send`
- `POST /v1/databases` (Setup of Data Sources)
- `GET /v1/data_sources/{data_source_id}`
- `PATCH /v1/data_sources/{data_source_id}`
- `POST /v1/data_sources/{data_source_id}/query`

Observations

## Observations

### Response time

- **Stable across profiles**: avg **353–405 ms**, no growth with load.
- Heaviest: `POST /v1/databases` (**490–1,000 ms**, worst **3.7 s** in Spike).
- Peaks: `PATCH /v1/pages/{id}` → **2.3 s** (Fixed), **3.0 s** (Ramp-up).

### `429` dominates errors

- **Notion rate limit**, not latency: **275/304** Fixed · **293/329** Ramp-up · **34/48** Spike · **152/184** Peak.
- Error rate tracks throughput: **7.48 req/s → 61 %** · **5.53 → 47 %** · **4.26 → 34 %** · **3.62 → 20 %**.
- **Burst tolerance**: first 429 at ~**26 s** (Fixed) / ~**52–56 s** (Ramp-up, Peak). After that, **85–100 %** rejected.

### Spike anomaly

- Lowest error rate = **fewest requests** (240/min), lowest throughput.
- 429s hit in the **last ~12 s** at **1 VU** → limiter works over a **time window**, not instantaneous load.

### Not all errors are performance

- `400` from `POST /v1/file_uploads/{id}/send` (**12/22** Fixed · **24/29** Ramp-up · **14/14** Spike · **25/30** Peak): **file missing in form-data** → test-data issue.
- `404` at run end (`DS-QUERY-ALL`, `DS-UPDATE-PROPERTY`) → **shared env vars**: one VU's Teardown trashes a page another VU still uses.

### Conclusion

- Endpoints respond **~350–400 ms** at **3–5 VU**.
- Real ceiling = **Notion external rate limit (~3 req/s)**, not endpoint degradation.
- Fix for cleaner runs: attach `.txt` to `/send`, add **delay between requests** (or reduce VUs) to stay at **~3 req/s**, **avoid sharing IDs between VUs**.

Load test results (screenshots)
 
Fixed (low)load_test_01.png
 
![Load test - valentina](caps/valentina/load_test_01.png)
 
Ramp-up (medium)
 
![Load test - valentina](caps/valentina/load_test_02.png)
 
Spike (high)
 
![Load test - valentina](caps/valentina/load_test_03.png)
 
Peak
 
![Load test - valentina](caps/valentina/load_test_04.png)


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | 3 | 1 min | - | 448 | 355 | 395 | 445 | 1,019 | 59.15 % | 7.35 |
| Ramp-up (medium) | 3 | 2 min | 30 s | 659 | 358 | 398 | 483 | 1,043 | 44.92 % | 5.41 |
| Spike (high) | 5 | 1 min | - | 194 | 376 | 404 | 847 | 1,073 | 6.70 % | 3.19 |
| Peak | 3 | 2 min | - | 544 | 357 | 403 | 426 | 970 | 33.82 % | 4.50 |

> **Measurement Notes:** `Avg`, `P90`, `P95`, `Throughput`, and `Requests Sent` are taken directly from each Postman Performance summary (`P99` ranged between `904 ms` and `951 ms`). `Max` is the highest single-request latency observed across the 3 endpoints in each run. In this Postman version, `Error %` remained `0.00 %` across all 4 runs (zero network/transport errors), while HTTP `429 Too Many Requests` responses were recorded under `Failure %` (failed status `200` assertions) and are reported in the `Error Rate` column above.

**Endpoints included in the collection**

- `GET /v1/users/me` (`USERS-01 - Retrieve Bot User`)
- `GET /v1/users?page_size=10` (`USERS-02 - List All Users`)
- `GET /v1/users/{user_id}` (`USERS-03 - Retrieve User by ID`)

> **OAuth exclusion rationale:** OAuth endpoints were intentionally excluded from the load loop: `POST /v1/oauth/token` consumes single-use authorization codes, `POST /v1/oauth/revoke` mutates/invalidates token state mid-run, and `POST /v1/oauth/introspect` requires active public OAuth client credentials (including it in a preliminary run produced `100 %` `401 invalid_client` failures unrelated to performance, so it was removed to isolate pure rate-limit behavior).

**Observations**

- **Response time stability:** Global average latency remained tightly clustered between **355 ms and 376 ms** across all 4 profiles (`P90`: **395–404 ms**), showing no server-side latency degradation as load increased. The highest P95 (**847 ms**) and Max (**1,073 ms**) occurred during the **Spike** burst (`5 VUs`).
- **Per-endpoint latency pattern:** `GET /v1/users/me` (`USERS-01`) was consistently the slowest endpoint on average (**390–437 ms**), followed by `GET /v1/users/{user_id}` (**344–353 ms**), while `GET /v1/users?page_size=10` (`USERS-02`) was the fastest (**327–338 ms**).
- **Exact convergence on Notion's ~3 req/s rate limit:** Multiplying throughput by the success ratio (`Throughput × (1 - Failure %)`) yields an effective successful rate of **3.00 req/s** in Fixed (`7.35 × 40.85%`), **2.98 req/s** in Ramp-up (`5.41 × 55.08%`), **2.98 req/s** in Spike (`3.19 × 93.30%`), and **2.98 req/s** in Peak (`4.50 × 66.18%`). Failure rate scaled directly with attempted throughput above the `3 req/s` ceiling.
- **Shared integration quota & burst window:** Within each run, all three endpoints exhibited nearly identical failure rates (`58.67–59.73 %` Fixed, `44.55–45.41 %` Ramp-up, `6.15–7.69 %` Spike, `33.15–34.81 %` Peak), confirming that the rate limit is enforced per integration token rather than per endpoint. In the `Fixed` run (`Tests` tab), requests succeeded during an initial burst window of ~27 seconds (`22:09:23` to `22:09:50`) before sustained `429` rejections persisted across all 3 VUs.
- **Zero data collisions:** Because all three `Users` endpoints are strictly read-only (`GET`) and `bot_user_id` is pre-populated in the environment, no `400` or `404` cross-VU data collisions occurred—every failure was purely attributable to Notion's external rate limit.

**Load test results (screenshots)**

Fixed (low)

![Load test - gabrielguaman - Fixed](caps/gabrielguaman/load_test_01.png)

Ramp-up (medium)

![Load test - gabrielguaman - Ramp-up](caps/gabrielguaman/load_test_02.png)

Spike (high)

![Load test - gabrielguaman - Spike](caps/gabrielguaman/load_test_03.png)

Peak

![Load test - gabrielguaman - Peak](caps/gabrielguaman/load_test_04.png)


---

### 1.2 HTTP 429 Too Many Requests

#### 1.2.1 Applications That Return 429

| Application / API | Documented Rate Limit | Response Headers | Source |
|---|---|---|---|
| Notion API | | | |
| | | | |
| | | | |

#### 1.2.2 Cause of the Error

_TODO_

#### 1.2.3 Evidence by Module

#### Kevin Uruchi Coarite - Pages

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| `GET /v1/pages/{id}/properties/{property_id}` (TC_PAGES_PROP_001) | Fixed, 3 VU, ~42 s (1/24 requests) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |
| `POST /v1/pages` (TC_PAGES_001) and `GET /v1/pages/{id}` (TC_PAGES_GET_001) | Ramp-up, 3 VU, ~110 s (3/47 requests) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |
| `GET /v1/pages/{id}` (TC_PAGES_GET_001) | Spike, back to 1 VU after the 5 VU peak, ~58 s (1/22 requests) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |

The 429 always came from the Notion per-connection limit (about 3 requests per second on average, with short bursts allowed). The measured throughput was only ~0.36 req/s, but every main request also sent its setup and cleanup calls, so the real traffic to Notion was several times higher and the budget ran out near the end of each run.

In the automation framework the same error is handled instead of reported. `send` in `tests/hooks/pages/pagesHooks.ts` detects `429`, reads the `Retry-After` header, waits that number of seconds and retries up to 6 times (`[PagesHooks] 429 rate_limited, retrying in Xs`), so a rate limit never makes a functional test fail.

Fixed (1 × 429 in TC_PAGES_PROP_001)

![429 evidence Fixed - kevin](caps/kevin_uruchi/429_01.png)

Ramp-up (3 × 429 in TC_PAGES_001 and TC_PAGES_GET_001)

![429 evidence Ramp-up - kevin](caps/kevin_uruchi/429_02.png)


#### Karen Ivonne Cruz Alvarez - Blocks

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| | | | |

_TODO_

![429 evidence - karen](caps/karen/429_01.png)


#### Sebastián Pereyra - Databases & Search

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| | | | |

_TODO_

![429 evidence - sebastian](caps/sebastian/429_01.png)


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| | | | |

_TODO_

![429 evidence - valentina](caps/valentina/429_01.png)


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| | | | |

_TODO_

![429 evidence - gabrielguaman](caps/gabrielguaman/429_01.png)


<div style="page-break-after: always;"></div>

## Activity #2

1. Compare the results of the load tests with the results of other teams.
2. Identify the tests with the highest response time, comparing the amount of data obtained.
3. Explain the reason for the similarities and differences after the comparisons. It is desirable to compare a locally hosted application with a cloud application.

---

### 2.1 Comparison of Load Test Results with Other Teams

| Team | Application | Hosting (Local / Cloud) | Load Profile | Virtual Users | Avg (ms) | P95 (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|
| Group 2 | Notion API | Cloud | | | | | | |
| | | | | | | | | |
| | | | | | | | | |

_TODO_

---

### 2.2 Tests with the Highest Response Time vs Amount of Data

#### Kevin Uruchi Coarite - Pages

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| | | | | |

_TODO_


#### Karen Ivonne Cruz Alvarez - Blocks

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| | | | | |

_TODO_


#### Sebastián Pereyra - Databases & Search

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| | | | | |

_TODO_


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| | | | | |

_TODO_


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| | | | | |

_TODO_


#### 2.2.1 Team Summary

| Rank | Module | Request | Avg Response Time (ms) | Response Size (KB) |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

---

### 2.3 Reasons for the Similarities and Differences (Local vs Cloud)

#### 2.3.1 Similarities

_TODO_

#### 2.3.2 Differences

_TODO_

#### 2.3.3 Local vs Cloud Application

| Factor | Local Application | Cloud Application (Notion) |
|---|---|---|
| Network latency | | |
| Rate limiting | | |
| Infrastructure / scaling | | |
| Data volume | | |
| Result stability | | |

#### 2.3.4 Conclusion

_TODO_

<div style="page-break-after: always;"></div>

## Activity #3

1. Review the documentation and features of the tool chosen for the automated tests, identifying the possibility of implementing performance tests.
2. Propose a solution or idea to implement performance tests with the tool currently applied in the automation framework.

---

### 3.1 Performance Testing Capabilities of the Automation Tool

#### 3.1.1 Documentation Review

| Tool / Feature | What It Offers | Applicable to Performance Testing | Limitations |
|---|---|---|---|
| Vitest (`vitest bench`) | | | |
| Axios (request timing) | | | |
| Framework `RequestManager` / `logReporter` | | | |
| | | | |

#### 3.1.2 Conclusion on Feasibility

_TODO_

---

### 3.2 Proposal to Implement Performance Tests in the Framework

#### 3.2.1 Proposed Solution

_TODO_

#### 3.2.2 Implementation Idea / Proof of Concept

```bash
# Proposed scripts (package.json)
```

#### 3.2.3 Contributions by Module

#### Kevin Uruchi Coarite - Pages

_TODO_


#### Karen Ivonne Cruz Alvarez - Blocks

_TODO_


#### Sebastián Pereyra - Databases & Search

_TODO_


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

_TODO_


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

_TODO_


<div style="page-break-after: always;"></div>

## Activity #4

1. Prepare the documents needed for the final presentation, including the images, discussions, metrics and defect report identified throughout the course.
2. Identify and implement the last improvements to the API automation framework.

---

### 4.1 Final Presentation Documents

#### 4.1.1 Presentation Outline

| Section | Content | Owner |
|---|---|---|
| Introduction and application under test | | |
| Test strategy and test cases | | |
| Automation framework architecture | | |
| Coverage and metrics | | |
| Performance and load testing | | |
| Defects found | | |
| Lessons learned | | |

Presentation link _TODO_

#### 4.1.2 Images and Evidence

_TODO_

#### 4.1.3 Course Metrics

| Metric | Lab 01 | Lab 02 | Lab 03 | Lab 04 | Lab 05 | Lab 06 | Lab 07 |
|---|---|---|---|---|---|---|---|
| Test cases designed | | | | | | | |
| Automated tests | | | | | | | |
| Pass rate | | | | | | | |
| API coverage | | | | | | | |
| `core/` unit coverage | | | | | | | |
| Execution time | | | | | | | |

#### 4.1.4 Defect Report

| ID | Module | Title | Severity | Priority | Status | Lab Found |
|---|---|---|---|---|---|---|
| | Pages | | | | | |
| | Blocks | | | | | |
| | Databases & Search | | | | | |
| | Data Sources, Comments & File Uploads | | | | | |
| | Users & OAuth | | | | | |

#### 4.1.5 Discussion

_TODO_

---

### 4.2 Last Improvements to the API Automation Framework

#### Kevin Uruchi Coarite - Pages

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| | | | |

_TODO_


#### Karen Ivonne Cruz Alvarez - Blocks

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| | | | |

_TODO_


#### Sebastián Pereyra - Databases & Search

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| | | | |

_TODO_


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| **E2E Coverage Expansion** | `tests/scenarios/comments/comments.e2e.test.ts`<br>`tests/scenarios/fileUploads/fileUploads.e2e.test.ts`<br>`tests/scenarios/dataSources/dataSources.e2e.test.ts` | Cover state transitions (trash visibility, multi-file uploads, schema mutation) not covered by single-request tests. | Added `CMT-E2E-002`, `FU-E2E-002`, and `DS-E2E-002`. |
| **Soft Assertions Implementation** | `tests/scenarios/comments/comments.create.test.ts`<br>`tests/scenarios/fileUploads/fileUploads.create.test.ts`<br>`tests/scenarios/dataSources/dataSources.create.test.ts` | Prevent a single field mismatch from masking other failures in payload validations. | Replaced hard `check()` blocks with `expect.soft()` for object, ID, and content validation. |
| **100% Coverage on Assertions & SchemaValidator** | `core/utils/__tests__/assertions.test.ts` (new)<br>`core/api/__tests__/SchemaValidator.test.ts` | Fulfill the coverage threshold by testing error contracts, edge cases, and boolean schemas. | Achieved 100% statement/branch/function/line coverage on both files. |
| **Documentation Update** | `labs/lab07/Lab07_Grupo2.md` | Document the improvements and evidence for Lab 07 feedback resolution. | Added sections detailing the new E2E flows, soft assertions, and coverage results. |
| **Presentation Assets** | `labs/lab07/caps/valentina/`<br>`postman/` | Provide visual evidence and manual testing artifacts for the final presentation. | Uploaded Postman collection/environment and coverage screenshots. |


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| | | | |

_TODO_


<div style="page-break-after: always;"></div>

## Activity #5

1. Hold a retrospective meeting among all the teams.
2. Include feedback on the work of your teammates.

---

### 5.1 Retrospective Meeting

| Item | Detail |
|---|---|
| Date | |
| Participants | |
| Format | |

#### 5.1.1 What Went Well

- _TODO_

#### 5.1.2 What Could Be Improved

- _TODO_

#### 5.1.3 Action Items

| Action | Owner | Notes |
|---|---|---|
| | | |

![Retrospective board](caps/retrospective.png)

---

### 5.2 Feedback for Teammates

| From | To | Feedback |
|---|---|---|
| | Kevin Uruchi Coarite | |
| | Karen Ivonne Cruz Alvarez | |
| | Sebastián Pereyra | |
| | Valentina Molina Bustillos | |
| | Gabriel Marcos Guaman Ortuño | |

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 07 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | Created sanitized Postman performance collection and environment (`postman/gabrielGuaman/`) covering the 3 read-only `Users` endpoints (`Users & OAuth` scope, excluding state-mutating/OAuth-client-gated endpoints). Executed and analyzed all 4 load profiles (`Fixed`, `Ramp-up`, `Spike`, `Peak`), documenting Notion's ~3 req/s per-token rate limit convergence, burst window behavior, and per-endpoint latency stability. | Activity 1.1 (`1.1.2` Users & OAuth scope) | Activity 1.1 complete; screenshots uploaded to `labs/lab07/caps/gabrielguaman/`. Remaining Lab 07 activities pending team coordination. |
| **Valentina Molina Bustillos** | Execution and analysis of Postman load tests (Fixed, Ramp-up, Spike, Peak) for Data Sources, Comments & File Uploads. Documented the HTTP 429 rate limit behavior, response times, and the impact of shared environment variables causing 404s. Implemented final framework improvements: added new E2E flows for state transitions (`CMT-E2E-002`, `FU-E2E-002`, `DS-E2E-002`), replaced hard checks with `expect.soft()` for better failure visibility, and achieved 100% test coverage on `assertions.ts` and `SchemaValidator.ts`. | Activities 1.1, 1.2.3, 4.2 (Data Sources / Comments / File Uploads scope) | All local tests passing (153 unit tests, 59 scenarios). Postman collection and coverage screenshots uploaded to `labs/lab07/`. |
| **Karen Ivonne Cruz Alvarez** | | | |
| **Sebastián Pereyra** | | | |
| **Kevin Uruchi** | | | |
