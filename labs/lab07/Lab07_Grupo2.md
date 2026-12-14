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

The `Notion API - Databases & Search (Performance)` collection was run with the `Notion - Databases & Search (Performance)` environment in Postman Performance. The environment supplies the API base URL, Notion version, integration token and parent page used to create test databases. The collection runs Search, database creation, retrieval, update, data-source query and database archival; created database IDs are held in iteration-local variables so virtual users do not share test data. Four profiles were captured: Fixed (3 VU, 1 min), Ramp-up (1 to 3 VU over 30 s, 2 min total), Spike (5 VU, 1 min) and Peak (3 VU, 2 min). The reports provide request count, average, P90, P95, error/failure rate and throughput. The screenshots do not expose a global maximum, so that field is reported as unavailable in this module's table.

| Parameter | Value |
|---|---|
| Tool | Postman Performance Testing (Collection Runner) |
| Application under test | Notion REST API `2025-09-03` |
| Environment | `Notion - Databases & Search (Performance)` |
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
| Fixed (low) | 3 | 1 min | - | 156 | 380 | 508 | 966 | 1,210 | 66.03 % | 2.35 |
| Ramp-up (medium) | 3 | 2 min | 30 s | 181 | 429 | 602 | 970 | 2,255 | 38.67 % | 1.43 |
| Spike (high) | 5 | 1 min | - | 63 | 439 | 529 | 1,001 | 1,405 | 23.81 % | 0.95 |
| Peak | 3 | 2 min | - | 116 | 423 | 519 | 974 | 1,397 | 17.24 % | 0.92 |

> All values are taken directly from the Summary of each Postman performance report (P90 and P95 included). Max is the highest value of the Max column in "Performance details for total duration".

Endpoints included in the collection (`Lab07 Grupo2 - Karen Blocks Load`, one happy path test case per endpoint of the Blocks module)

- `PATCH /v1/blocks/{block_id}/children` (TC_BLK_APP_LOAD_001, append a paragraph)
- `GET /v1/blocks/{block_id}` (TC_BLK_GET_LOAD_001, retrieve a block)
- `GET /v1/blocks/{block_id}/children` (TC_BLK_CHL_LOAD_001, list 3 children)
- `PATCH /v1/blocks/{block_id}` (TC_BLK_UPD_LOAD_001, update the paragraph text)
- `DELETE /v1/blocks/{block_id}` (TC_BLK_DEL_LOAD_001, soft-delete a block)

Each request creates its own toggle container under `PARENT_PAGE_ID` in the pre-request script (`pm.sendRequest`), seeds the blocks it needs, and moves the container to the trash in the test script. The ids are stored as local variables (`pm.variables`), so no virtual user shares ids with another one.

Observations

- **Stable response time.** Avg stays between **380 and 439 ms** and P95 between **966 and 1,001 ms** in every profile, with no growth when the virtual users increase. The highest single responses are `PATCH /v1/blocks/{id}` (**2,255 ms** in Ramp-up, **1,405 ms** in Spike) and `GET /v1/blocks/{id}/children` (**1,397 ms** in Peak).
- **The error rate follows the throughput.** **2.35 req/s -> 66.03 %**, **1.43 -> 38.67 %**, **0.95 -> 23.81 %**, **0.92 -> 17.24 %**. Almost every error is a `429 Too Many Requests`: 103/103 in Fixed, 70/70 in Ramp-up, 14/15 in Spike and 19/20 in Peak.
- **Real load is higher than the measured one.** Postman counts only the 5 main requests, but each one also sends its Setup (create container, seed blocks) and Teardown (trash container) with `pm.sendRequest`: about 19 calls per iteration for 5 measured requests. Those calls are not in the report but they consume the same Notion budget of about 3 requests per second.
- **429 comes as a time window, not as an instant peak.** First 429 at ~**32 s** (Fixed), ~**68 s** (Ramp-up, shortly after reaching the 3 VU plateau), ~**48 s** (Spike) and ~**52 s** and ~**113 s** (Peak, two separate bursts). In the Spike the 5 VU peak finished without errors and the 429 arrived when only 1 VU was left. In Fixed and Ramp-up the error rate stays at 100 % for about 30 s and then goes back to 0 %, so Notion refills its budget and the limiter works over a time window.
- **429 answers are fast.** In Fixed and Ramp-up the chart shows the requests per second going above 10 while the errors are active, because a rejected request returns before a normal one and each VU starts the next iteration sooner. The Avg includes those fast answers, so the latency of the 200 answers is slightly higher than reported.
- **Not every error is a rate limit.** There are two `400 Bad Request`: `PATCH /v1/blocks/{id}` in Spike and `GET /v1/blocks/{id}` in Peak (1/63 and 1/116). They are most likely a Setup call that received a 429 and left `block_id` unset or pointing to the container instead of the seeded paragraph. This was not confirmed in the Postman Console.
- **Conclusion.** The Blocks endpoints answer in **~400 ms on average** with 3 to 5 virtual users. The limit of the run is the Notion rate limit (~3 req/s), not the degradation of the endpoints. For cleaner runs the Setup and Teardown calls should be moved out of the measured requests, a delay should be added between iterations, or the virtual users reduced.

Load test results (screenshots)

Fixed (low)

![Load test Fixed - karen](caps/karen_cruz/Fixed_summary.png)

Ramp-up (medium)

![Load test Ramp-up - karen](caps/karen_cruz/Ramp-up_summary.png)

Spike (high)

![Load test Spike - karen](caps/karen_cruz/Spike_summary.png)

Peak

![Load test Peak - karen](caps/karen_cruz/Peak_summary.png)

#### Sebastián Pereyra — Databases & Search: Postman Performance Runs

| Load Profile | Virtual Users | Duration | Ramp-up | Requests Sent | Avg (ms) | P90 (ms) | P95 (ms) | Max (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---|---|---|---|---|---|---|
| Fixed (low) | 3 | 1 min | - | 345 | 457 | 635 | 867 | Not shown | 0.29 % (err) / 8.41 % (429 fail) | 5.57 |
| Ramp-up (medium) | 3 | 2 min | 30 s | 175 | 450 | 535 | 753 | Not shown | 0 % | 1.45 |
| Spike (high) | 5 | 1 min | - | 54 | 461 | 659 | 852 | Not shown | 0 % | 0.89 |
| Peak | 3 | 2 min | - | 100 | 437 | 527 | 591 | Not shown | 0 % | 0.83 |

Endpoints included in the collection (`Notion API - Databases & Search (Performance)`)

- `POST /v1/search` (`01 - POST Search`, `TC_SEARCH_003` — filter by `data_source`)
- `POST /v1/databases` (`02 - POST Create Database`, `TC_DB_POST_001` — create container under `parent_page_id`)
- `GET /v1/databases/{database_id}` (`03 - GET Retrieve Database`, `TC_DB_GET_001` — retrieve container metadata)
- `PATCH /v1/databases/{database_id}` (`04 - PATCH Update Database`, `TC_DB_PATCH_001` — update title/icon; `06 - PATCH Archive Database` — teardown `in_trash: true`)
- `POST /v1/data_sources/{data_source_id}/query` (`05 - POST Query Data Source`, `TC_DB_QUERY_001` — query rows with `page_size: 10`)

Observations

- Fixed run #22 (`5.57 req/s`, `345` requests, `P99: 1,200 ms`) exceeded Notion's `~3 req/s` per-integration limit and triggered HTTP `429` assertion failures in the second half of the run (`8.41%` overall test failure rate: `11/66` (`16.7%`) on `01 - POST Search` and `10/64` (`15.6%`) on `02 - POST Create Database`), plus `1/345` (`0.29%`) `ERR_NO_RESPONSE_BEFORE_RUN_END` on `02 - POST Create Database` at run end.
- Runs #16–#18 (`Ramp-up`, `Spike`, and `Peak`, `0.83–1.45 req/s`) stayed under Notion's rate-limit ceiling and completed with `0%` errors and `0%` test failures.
- Average response time stayed narrow across all four profiles (`437–461 ms`). `Fixed` (#22) recorded the highest P95 (`867 ms`) and `Peak` (#18) the lowest (`591 ms`).
- Throughput ranged from `0.83` (`Peak`) to `5.57 req/s` (`Fixed`); Postman Performance's Summary/Tests tabs do not display the `Retry-After` response header.

Load test results (screenshots)

Fixed profile — Postman run #22

![Postman Fixed profile results for Databases & Search](caps/sebastian/load_test_01.png)

Fixed profile Errors tab — Postman run #22

![Postman Fixed profile Errors tab for Databases & Search](caps/sebastian/load_test_01_errors.png)

Ramp-up profile — Postman run #16

![Postman Ramp-up profile results for Databases & Search](caps/sebastian/load_test_02.png)

Spike profile — Postman run #17

![Postman Spike profile results for Databases & Search](caps/sebastian/load_test_03.png)

Peak profile — Postman run #18

![Postman Peak profile results for Databases & Search](caps/sebastian/load_test_04.png)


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

The application under test of Group 2 is the Notion REST API `2025-09-03`. Notion returns `429 Too Many Requests` when a request exceeds one of the following limits.

| Application / API | Documented Rate Limit | Response Headers | Source |
|---|---|---|---|
| Notion API, per-connection limit | An average of **3 requests per second** per integration token, with short bursts above the average allowed. `Retry-After` is the time until the window resets, at most 60 s. | `Retry-After` (integer seconds). Body with `"code": "rate_limited"`, `additional_data.rate_limit_reason` = `public_api_request_rate_limit` and `additional_data.retry_after`. | [Notion - Request limits](https://developers.notion.com/reference/request-limits) |
| Notion API, per-workspace limit | Shared by all the connections of the workspace and scaled to the workspace plan. `Retry-After` can be longer than one minute. | `Retry-After` (integer seconds). Body with `"code": "rate_limited"` and `additional_data.rate_limit_reason` = `public_api_space_request_rate_limit`. | [Notion - Request limits](https://developers.notion.com/reference/request-limits) |
| Notion API, query a data source | A separate limit of about **3 requests per second** per connection for `POST /v1/data_sources/{id}/query`. | `Retry-After` (integer seconds) with `"code": "rate_limited"`. | [Notion - Request limits](https://developers.notion.com/reference/request-limits) |
| Notion API, service overload | Not a rate limit of the client. Notion is temporarily overloaded and returns `529` with `"code": "service_overload"`, which must be retried the same way as a `429`. | `Retry-After` (integer seconds). | [Notion - Request limits](https://developers.notion.com/reference/request-limits) |

Every module of Group 2 (Pages, Blocks, Data Sources, Comments & File Uploads, Users) reached the per-connection limit during the load tests, because all the virtual users of a run shared the same integration token. No `529` response was observed.

#### 1.2.2 Cause of the Error

The Notion API allows each integration a limited number of requests within a time window, an average of about **3 requests per second** counted over a window of up to one minute. While an integration stays under that limit, Notion processes every request normally. Once the limit is exceeded, Notion stops processing the new requests and answers all of them with `429 Too Many Requests` (`"code": "rate_limited"`) until the window resets. The `Retry-After` header indicates the number of seconds the client must wait, and after that time the same requests are processed again.

The load tests of Group 2 showed this behaviour. All the virtual users of each run shared the same integration token, so the request budget of the window was consumed in the first seconds of load and Notion answered with 429 until the window reset. The error does not indicate a failure of the server or of the endpoints, since the response time of the successful requests remained stable. It is the protection that Notion applies so that a single integration cannot overload a service shared by all its users.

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
| All 5 endpoints (`PATCH` append 20, `GET` block 20, `GET` children 21, `PATCH` update 21, `DELETE` 21) | Fixed, 3 VU, first 429 at ~32 s, error rate at 100 % until ~62 s (103/156 requests) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |
| All 5 endpoints (14 each) | Ramp-up, 3 VU, first 429 at ~68 s, shortly after reaching the 3 VU plateau (70/181 requests) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |
| All 5 endpoints (append 3, get 3, children 3, update 2, delete 3) | Spike, back to 1 VU after the 5 VU peak, first 429 at ~48 s (14/63 requests, plus 1 `400`) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |
| All 5 endpoints (append 3, get 3, children 3, update 5, delete 5) | Peak, 3 VU, two bursts: ~52 s and ~113 s (19/116 requests, plus 1 `400`) | Not shown in the Postman performance report | Reported as error by Postman, no retry in the collection |

The 429 always came from the Notion per-connection limit (about 3 requests per second on average, with short bursts allowed). The errors are spread evenly over the five endpoints, so no Blocks endpoint is more fragile than another: the limit is shared by the whole integration. The measured throughput was between 0.92 and 2.35 req/s, but every main request also sent its Setup and Teardown calls, so the real traffic to Notion was several times higher.

In the automation framework the same error is handled instead of reported:

- `throttleBlocksRequest` in `tests/hooks/blocks/blocksHooks.ts` waits 350 ms (`BLOCKS_THROTTLE_MS`) between consecutive requests, which keeps the suite at about 2.9 req/s.
- `measureEndpoint` in `tests/scenarios/blocks/blocks.performance.test.ts` counts the 429 answers apart, reads the `Retry-After` header, waits that time and retries up to 5 times, so a rate limit does not distort the latency statistics.
- `TC_BLK_APP_018` accepts `[200, 409, 429]` as the valid contract for a burst of 6 parallel appends.

Fixed (103 x 429 in the 5 endpoints)

![429 evidence Fixed - karen](caps/karen_cruz/Fixed_errors.png)

Ramp-up (70 x 429 in the 5 endpoints)

![429 evidence Ramp-up - karen](caps/karen_cruz/Ramp-up_errors.png)

Spike (14 x 429 and 1 x 400)

![429 evidence Spike - karen](caps/karen_cruz/Spike_errors.png)

Peak (19 x 429 and 1 x 400)

![429 evidence Peak - karen](caps/karen_cruz/Peak_errors.png)



#### Sebastián Pereyra - Databases & Search

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| `POST /v1/search` (`01 - POST Search`) | Fixed, 3 VU, 1 min (run #22, 5.57 req/s; `11/66` failed, `16.7%`) | Not shown in Postman Performance Tests tab | Reported as test assertion failure (`expected 200 but got 429`); no automatic retry in the Postman collection. |
| `POST /v1/databases` (`02 - POST Create Database`) | Fixed, 3 VU, 1 min (run #22, 5.57 req/s; `10/64` failed, `15.6%`) | Not shown in Postman Performance Tests tab | Reported as test failure (`429`) and skipped dependent requests in that iteration (`skipRequest`/`setNextRequest(null)`); in the framework, `RequestManager.ts` supports opt-in `Retry-After` retries. |

HTTP `429` appeared in the second half of Fixed run #22 when sustained throughput (`5.57 req/s`) exceeded Notion's `~3 req/s` average rate limit, while Ramp-up, Spike, and Peak runs (#16–#18, `0.83–1.45 req/s`) remained below the threshold with `0%` errors. Postman Performance's Tests tab confirms the `429` responses via assertion failures, though the UI summary does not expose the `Retry-After` response header value.

Fixed run #22 — 429 assertion failures (`11/66` Search, `10/64` Create Database)

![429 evidence - sebastian](caps/sebastian/429_01.png)


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| `POST /v1/databases` (Setup) and main endpoints (`/comments`, `/file_uploads`, `/data_sources`) | **Fixed (3 VU):** First 429 at ~26 s. <br>**Ramp-up (3 VU):** ~52–56 s. <br>**Spike (5 VU):** Last ~12 s (at 1 VU). <br>**Peak (3 VU):** ~56 s. | Not exported by Postman Performance reports. | Reported as an error by Postman (no automatic retry in the collection). In the automation framework, `withRetry` catches the 429, reads the `Retry-After` header, and retries up to 6 times. |

**Observations on HTTP 429:**
- **Notion's Rate Limit:** The 429 errors were entirely due to the Notion per-connection limit (about 3 req/s average), not because of endpoint latency or server failure. 
- **Hidden Traffic:** Even though Postman reported throughput of 7.48 req/s (Fixed) and 5.53 req/s (Ramp-up), every main request also triggered Setup and Teardown calls. These unmeasured background requests consumed the shared Notion token quota much faster than the report suggested.
- **Burst Tolerance:** In the Spike profile, the error rate was the lowest (20.00%) because the 5 VU burst was so short that it finished before Notion's time-window rate limiter could fully exhaust the quota. The limiter works over a time window, not instantaneous load.
- **Other Errors:** The `400` errors from `POST /v1/file_uploads/{id}/send` were caused by missing file data in the form-data (test-data issue), and the `404` errors at the end of the runs were due to shared environment variables, where one VU's Teardown trashed a page that another VU was still trying to use.

#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Request | Load When 429 Appeared | `Retry-After` Header | How It Was Handled |
|---|---|---|---|
| All 3 read-only Users endpoints (`GET /v1/users/me`, `GET /v1/users?page_size=10`, `GET /v1/users/{user_id}`) | Fixed, 3 VU (1 min), first 429 after ~27 s burst window (22:09:23–22:09:50); 59.15% failure rate across 448 requests (58.67–59.73% per endpoint) | Not shown in the Postman performance report | Recorded as failed status 200 assertions (`Failure %`) by Postman; no retry in the load collection |
| All 3 Users endpoints (`USERS-01`: 99/220, `USERS-02`: 98/218, `USERS-03`: 99/218) | Ramp-up, 3 VU (2 min, 30 s ramp-up), 429 started upon reaching the 3 VU plateau; 44.92% failure rate (296/659 requests; 45.0–45.4% per endpoint) | Not shown in the Postman performance report | Recorded as failed status 200 assertions (`AssertionError: expected 429 to deeply equal 200`); no retry in the collection |
| All 3 Users endpoints | Spike, 5 VU (1 min), 6.70% failure rate across 194 requests (6.15–7.69% per endpoint), appearing near the end of the burst window | Not shown in the Postman performance report | Recorded as failed status 200 assertions by Postman; no retry in the collection |
| All 3 Users endpoints | Peak, 3 VU (2 min), 33.82% failure rate across 544 requests (33.15–34.81% per endpoint) | Not shown in the Postman performance report | Recorded as failed status 200 assertions by Postman; no retry in the collection |
| All 3 Users endpoints (`USERS-01`: 6,591/6,691, `USERS-02`: 6,514/6,615, `USERS-03`: 6,491/6,549) | High-load stress verification — Ramp-up, 200 VU (1 min, 15 s ramp-up), sustained 429 saturation: 19,596/19,855 requests failed (98.5–99.1% per endpoint) | Not shown in the Postman performance report | Recorded as failed status 200 assertions (`expected 429 to deeply equal 200`); confirms strict per-token ceiling under extreme load |

100 % of the failures (`0` `400`/`404`/`5xx` errors) came from Notion's per-integration-token rate limit (~3 req/s on average). This is confirmed both by the exact convergence to **2.98–3.00 req/s** successful throughput across all 4 base profiles and by the nearly identical `429` distribution across all 3 endpoints even under the 200 VU stress run (`98.5 %–99.1 %`).

In the automation framework, `429` rate-limiting is prevented rather than retried: `throttleUsersRequest` in `tests/hooks/users/usersHooks.ts` enforces a `350 ms` delay in `beforeEach` between consecutive tests (also reused via `throttleOAuthRequest` in `tests/hooks/oauth/oauthHooks.ts`), while `vitest.config.mts` sets `fileParallelism: false` for the `scenarios` project to keep live execution below ~2.9 req/s. Centralizing automatic `429` retry handling using the `Retry-After` header inside `RequestManager` remains a planned improvement to support safe parallel execution.

Ramp-up (3 VU, 44.92 % — 296 × 429 across the 3 Users endpoints)

![429 evidence Ramp-up 3 VU - gabrielguaman](caps/gabrielguaman/429_01.png)

High-load stress verification (200 VU, 98.5–99.1 % — 19,596 × 429 across the 3 Users endpoints)

![429 evidence Stress 200 VU - gabrielguaman](caps/gabrielguaman/429_02.png)


<div style="page-break-after: always;"></div>

## Activity #2

1. Compare the results of the load tests with the results of other teams.
2. Identify the tests with the highest response time, comparing the amount of data obtained.
3. Explain the reason for the similarities and differences after the comparisons. It is desirable to compare a locally hosted application with a cloud application.

---

### 2.1 Comparison of Load Test Results with Other Teams

The main comparison is between the two applications under test, the **Notion API** (Group 2) and the **monday.com GraphQL API** (Other Team). Both are cloud SaaS work-management platforms reached over the internet. The Other Team also ran a **local application** and the **DummyJSON** public API as reference baselines, which are used for the local vs cloud comparison of section 2.3.

#### 2.1.1 Summary by Application

| Application | Role | Hosting | VUs | Avg (ms) | P95 (ms) | Error Rate | Max Throughput (req/s) | Rate-Limit Model |
|---|---|---|---:|---:|---:|---:|---:|---|
| **Notion API** | **Application under test (Group 2)** | **Cloud** | **3–5** | **353–498** | **426–1,016** | **0–66.03 %** | **7.48** | **~3 req/s per integration token** |
| **monday.com GraphQL** | **Application under test (Other Team)** | **Cloud** | **1–20** | **150–530** | **205–812** | **0–98.00 %** | **53.00** | **Complexity budget per minute** |
| Local App | Reference baseline (Other Team) | Local | 1–20 | 3–8 | 5–19 | 0 % (86.70 % with `RATE_LIMIT=20`) | 234.60 | None by default, own middleware optional |
| DummyJSON | Reference baseline (Other Team) | Cloud | 1–20 | 174–219 | 181–338 | 0–23.40 % | 60.30 | Light public throttling |

> Ranges cover every run listed in the detail tables below.

#### 2.1.2 Group 2 - Notion API (Cloud)

| Module | Load Profile | VUs | Avg (ms) | P95 (ms) | Error Rate | Throughput (req/s) |
|---|---|---:|---:|---:|---:|---:|
| **Pages** | Fixed (1 min) | 3 | 498 | 1,016 | 4.17 % | 0.36* |
| | Ramp-up (2 min, 30 s) | 3 | 454 | 889 | 6.38 % | 0.37* |
| | Spike (1 min) | 5 | 384 | 479 | 4.55 % | 0.33* |
| | Peak (2 min) | 3 | 451 | 921 | 0.00 % | 0.36* |
| **Users** | Fixed (1 min) | 3 | 355 | 445 | 59.15 % | 7.35 |
| | Ramp-up (2 min, 30 s) | 3 | 358 | 483 | 44.92 % | 5.41 |
| | Spike (1 min) | 5 | 376 | 847 | 6.70 % | 3.19 |
| | Peak (2 min) | 3 | 357 | 426 | 33.82 % | 4.50 |
| **Blocks** | Fixed (1 min) | 3 | 380 | 966 | 66.03 % | 2.35* |
| | Spike (1 min) | 5 | 439 | 1,001 | 23.81 % | 0.95* |
| **Data Sources / Comments / File Uploads** | Fixed (1 min) | 3 | 353 | 541 | 61.29 % | 7.48 |
| | Spike (1 min) | 5 | 405 | 781 | 20.00 % | 3.62 |
| **Databases & Search** | Fixed (1 min, run #22) | 3 | 457 | 867 | 0.29 % (err) / 8.41 % (429 fail) | 5.57 |
| | Ramp-up (2 min, 30 s) | 3 | 450 | 753 | 0.00 % | 1.45 |
| | Spike (1 min) | 5 | 461 | 852 | 0.00 % | 0.89 |
| | Peak (2 min) | 3 | 437 | 591 | 0.00 % | 0.83 |

> \* In the `Pages` and `Blocks` collections, Postman reports only the 5 measured main requests per iteration, while the pre-request Setup and test-script Teardown (`pm.sendRequest`) add ~14–20+ unmeasured calls per iteration against the same Notion token quota. P95 values are copied from each Postman summary.

#### 2.1.3 Other Team - monday.com GraphQL API (Application Under Test, Cloud)

Postman load runs grouped by module. "General reads" are read-only queries that return the general data of an object. "Items" queries return the name of an item, the group it belongs to and its column values.

| Module | Run | Load Profile | VUs | Avg (ms) | P95 (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---:|---:|---:|---:|---:|
| **General reads** | `mon-read-fixed-1` (Dec 10) | Fixed (1 min) | 1 | 284 | 426 | 0.60 % (1 `ECONNRESET`) | 2.70 |
| | `mon-read-fixed-5` (Dec 10) | Fixed (2 min) | 5 | 243 | 293 | 0.00 % | 19.40 |
| | `mon-read-spike-20` (Dec 10) | Spike (2 min) | 2–20 | 244 | 312 | 0.00 % | 14.90 |
| **Items** | `items-fixed-1` (Dec 12) | Fixed (1 min) | 1 | 488 | 769 | 0.00 % | 1.80 |
| | `items-fixed-5` (Dec 12) | Fixed (2 min) | 5 | 298 | 732 | 46.80 % | 13.90 |
| | `items-fixed-10` (Dec 12) | Fixed (1 min) | 10 | 150 | 565 | 85.70 % | 53.00 |
| | `items-ramp-10` (Dec 12) | Ramp-up (2 min) | 1–10 | 184 | 651 | 77.00 % | 29.30 |
| | `items-spike-20` (Dec 12) | Spike (2 min) | 2–20 | 475 | 776 | 0.00 % | 7.10 |
| **Column Values** | `colval-fixed-1` (Dec 10) | Fixed (1 min) | 1 | 281 | 812 | 73.70 % | 2.80 |
| | `colval-fixed-5` (Dec 10) | Fixed (2 min) | 5 | 182 | 205 | 97.40 % | 24.80 |
| | `colval-ramp-10` (Dec 10) | Ramp-up (2 min) | 1–10 | 188 | 229 | 98.00 % | 31.40 |
| | `colval-spike-20` (Dec 10) | Spike (2 min) | 2–20 | 211 | 329 | 97.10 % | 16.50 |

Postman desktop performance runs (Dec 13, same tool as Group 2, 4 GraphQL requests per iteration in each module)

| Module | Load Profile | VUs | Requests Sent | Avg (ms) | P95 (ms) | Failure Rate (429) | Throughput (req/s) |
|---|---|---:|---:|---:|---:|---:|---:|
| **Boards** | Fixed (1 min) | 2 | 325 | 298 | 554 | 0.00 % | 5.64 |
| | Ramp-up (2 min, 30 s) | 10 | 3,154 | 218 | 694 | 63.38 % | 25.83 |
| **Items** | Fixed (1 min) | 2 | 220 | 481 | 795 | 0.00 % | 3.60 |
| | Ramp-up (2 min, 30 s) | 10 | 3,476 | 188 | 650 | 76.21 % | 28.65 |
| **Column Values** | Fixed (1 min) | 2 | 200 | 530 | 810 | 0.00 % | 3.30 |
| | Ramp-up (2 min, 30 s) | 10 | 3,294 | 206 | 693 | 76.68 % | 27.12 |

> In this Postman version a `429` is not counted as an error but as a test failure (`Status code should be 200 ... got 429`, body `COMPLEXITY_BUDGET_EXHAUSTED` with `retry_in_seconds`), so the table uses the **Failure %** of each summary. In Column Values Ramp-up the Error % was 57.29 %, from the requests that depend on an item that could not be created after the budget ran out. With 2 VU no `429` appeared in any module. With 10 VU the first `429` arrived after ~80–95 s, once the ramp-up had reached 10 VU, and the average response time dropped to ~100–150 ms because rejected requests return faster than processed ones.

Response time per operation (Jest performance tests of the Other Team, 30 requests with 3 in parallel)

| Module | Operation | P95 (ms) | Error Rate | Notes |
|---|---|---:|---:|---|
| **General reads** | `me` | 3,111 | 0 % | Above its 2,500 ms threshold (test failed), cold start max 4,608 ms |
| | `boards` | 1,368 | 0 % | |
| | `schemaTypes` | 775 | 0 % | |
| **Items** | `itemById` | 223 | 0 % | 215 ms with 60 requests, 10 in parallel |
| | `itemDetails` | 311 | 0 % | 330 ms with 60 requests, 10 in parallel |
| | `boardItemsPage` (board with 20 items) | 1,026 | 0 % | 890 ms with 60 requests, 10 in parallel |

#### 2.1.4 Other Team - Reference Baselines (Local App and DummyJSON)

| Application | Hosting | Run | Load Profile | VUs | Avg (ms) | P95 (ms) | Error Rate | Throughput (req/s) |
|---|---|---|---|---:|---:|---:|---:|---:|
| **Local App** | Local | `local-fixed-1` (Dec 10) | Fixed (1 min) | 1 | 3 | 5 | 0.00 % | 11.50 |
| | | `local-fixed-10` (Dec 10) | Fixed (1 min) | 10 | 5 | 13 | 0.00 % | 234.60 |
| | | `local-fixed-10` (Dec 12) | Fixed (1 min) | 10 | 5 | 12 | 0.00 % | 227.50 |
| | | `local-ramp-20` (Dec 10) | Ramp-up (1 min) | 1–20 | 8 | 19 | 0.00 % | 197.00 |
| | | `local-limit-10` (Dec 10, `RATE_LIMIT=20`) | Fixed (1 min) | 10 | 4 | 10 | 86.70 % | 144.80 |
| **DummyJSON** | Cloud | `cloud-fixed-1` (Dec 10) | Fixed (1 min) | 1 | 200 | 181 | 0.00 % | 4.60 |
| | | `cloud-fixed-10` (Dec 10) | Fixed (1 min) | 10 | 174 | 223 | 11.20 % | 50.50 |
| | | `cloud-fixed-10` (Dec 12) | Fixed (1 min) | 10 | 219 | 338 | 0.00 % | 39.70 |
| | | `cloud-ramp-20` (Dec 10) | Ramp-up (1 min) | 1–20 | 181 | 262 | 23.40 % | 60.30 |

> Other Team data was executed via the Postman CLI local runner (`results-2026-12-10.md` and `items-results-2026-12-12.md`). In `cloud-fixed-1` the P95 (181 ms) is lower than the Avg (200 ms) as reported by the other team, which points to a few slow outliers raising the average.

**Cross-Team Comparative Analysis**

- **Throughput ceilings and rate-limiting models:** The four targets sit on clearly separated throughput tiers driven by hosting and quota architecture. The **Local App** ran unconstrained over loopback at **227.5–234.6 req/s** (10 VU) and **197.0 req/s** (Ramp 1–20 VU) with **0% errors**, returning `429` (`86.7%` failed) only when its own `RATE_LIMIT=20` middleware was enabled. **DummyJSON** tolerated **39.7–60.3 req/s** with light cloud throttling (`0–23.4%` 429). **Monday.com GraphQL** uses a **complexity-point budget** (`COMPLEXITY_BUDGET_EXHAUSTED`, `retry_in_seconds: 20–32`): lightweight reads sustained **19.4 req/s** (5 VU) and **14.9 req/s** (Spike 2–20 VU) with **0% errors**, whereas stateful E2E flows (`items` and `column values`) exhausted the complexity budget within **23–27 s** (`46.8–85.7%` 429 on `items`, `73.7–98.0%` 429 on `column values`). **Notion API** enforces the strictest uniform ceiling—**~3 req/s per integration token** across all endpoints (Group 2's read-only `Users` suite converged to **2.98–3.00 req/s** effective successful throughput across all 4 profiles, while `Pages` and `Blocks` hit `429` even at `0.36–2.35 req/s` measured because hidden Setup/Teardown calls consumed the shared token budget).
- **The `429` latency-inversion effect (Monday.com vs. Notion):** On Monday.com E2E Items, increasing concurrency paradoxically reduced average response time: `items-fixed-1` (`0%` errors) averaged **488 ms**, `items-fixed-5` (`46.8%` 429) dropped to **298 ms**, and `items-fixed-10` (`85.7%` 429) fell to **150 ms** (similarly, `colval-fixed-5` averaged **182 ms** at `97.4%` 429 vs. `281 ms` at 1 VU). Because edge/gateway `429` rejections short-circuit expensive GraphQL resolution and database mutations, fast failures pull the blended average down while inflating attempted throughput (`53.0 req/s` in `items-fixed-10`, of which `2,770/3,233` were `429`). By contrast, on **Notion API** average latency stayed nearly flat regardless of `429` volume (`355–376 ms` in `Users`, `353–405 ms` in `Data Sources / Comments / File Uploads`, `380–439 ms` in `Blocks`), because WAN RTT (~270–320 ms) accounts for most of the latency on both `200` and `429` responses.
- **Why Spike profiles yielded lower error rates than Fixed profiles:** Across both Notion and Monday.com, short high-VU spikes produced far fewer errors than sustained Fixed runs:
  - Notion `Users`: **6.70%** Spike (5 VU, 194 req) vs. **59.15%** Fixed (3 VU, 448 req).
  - Notion `Data Sources / Comments / File Uploads`: **20.00%** Spike (5 VU, 240 req) vs. **61.29%** Fixed (3 VU, 496 req).
  - Notion `Blocks`: **23.81%** Spike (5 VU, 63 req) vs. **66.03%** Fixed (3 VU, 156 req).
  - Monday.com `E2E Items`: **0.00%** Spike (2–20 VU, 871 req) vs. **46.80%** Fixed 5 VU (1,698 req) and **85.70%** Fixed 10 VU (3,233 req).
  - Exception, Notion `Pages`. **4.55%** Spike (5 VU, 22 req) vs. **4.17%** Fixed (3 VU, 24 req). With so few measured requests the difference is a single `429`, so this module shows no clear trend between the two profiles.
  - Both cloud limiters enforce **time-windowed cumulative budgets** rather than instantaneous VU caps. A brief burst surrounded by low baseline traffic accumulates fewer total requests or complexity points per window than a continuous Fixed load, allowing burst allowances to absorb the peak without prolonged quota exhaustion.

---

### 2.2 Tests with the Highest Response Time vs Amount of Data

#### Kevin Uruchi Coarite - Pages

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| `PATCH /v1/pages/{page_id}` | 497 | ~0.88 (estimated from `GET` probe; not reported by Postman) | 1 (`page`) | Highest weighted avg (`664 ms` Fixed, `497 ms` Peak) and worst single peak (`1,070 ms`, Fixed). TC_PAGES_PATCH_001 in Fixed, Ramp-up and Spike, TC_PAGES_PATCH_002 in Peak. |
| `GET /v1/pages/{page_id}` | 464 | 0.88 | 1 (`page`) | Read-only probe: `897 B` (`0.88 KB`, HTTP 200). Load peaks reached `1,016 ms` (Fixed) and `977 ms` (Ramp-up). |
| `POST /v1/pages/{page_id}/move` | 441 | ~0.88 (write endpoint; not reported by Postman) | 1 (`page`) | Second-highest single peak (`1,039 ms`, Peak); likely caused by the server-side update of the parent hierarchy (not measured). |
| `GET /v1/pages/{page_id}/properties/{property_id}` | 433 | 0.50 | 1 property item (`list`) | Read-only `title` property probe: `507 B` (`0.50 KB`, HTTP 200). Smallest measured read payload, within 7% of `GET /pages/{id}` latency. |
| `POST /v1/pages` | 426 | ~0.88 (write endpoint; not reported by Postman) | 1 (`page`) | Lowest weighted avg in Pages (`381–445 ms` across profiles; Max `713 ms`). |

> Weighted Avg is calculated across Kevin's four Postman runs in `1.1.2` (`caps/kevin_uruchi/load_test_01..04.png`, 138 measured requests total). Read-only response sizes were measured directly against Notion API `2025-09-03` (`Buffer.byteLength(body, 'utf8') / 1024`).

All five `Pages` endpoints return compact single-object payloads (`0.50–0.88 KB` on measured reads), yet weighted averages span `426–497 ms` and peaks exceed `1,000 ms` on `PATCH` (`1,070 ms`), `POST /move` (`1,039 ms`), and `GET` (`1,016 ms`). Payload size has minimal impact at < 1 KB; latency is driven by cloud RTT and Notion's internal page-mutation/indexing overhead.


#### Karen Ivonne Cruz Alvarez - Blocks

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| `GET /v1/blocks/{id}/children` | 466 | Not reported by Postman Performance | 3 blocks (list) | Highest average. Lists the 3 seeded children |
| `GET /v1/blocks/{id}` | 455 | Not reported by Postman Performance | 1 block | Almost the same as the list with 3 items |
| `PATCH /v1/blocks/{id}` | 404 | Not reported by Postman Performance | 1 block | Worst single response of the module: 2,255 ms (Ramp-up) |
| `PATCH /v1/blocks/{id}/children` | 386 | Not reported by Postman Performance | 1 list with 1 new block | |
| `DELETE /v1/blocks/{id}` | 358 | Not reported by Postman Performance | 1 block (`in_trash: true`) | Fastest average |

> Avg is the average of the four profiles (Fixed, Ramp-up, Spike, Peak) weighted by the requests of each one. It includes the fast `429` answers. Items returned come from the test design (3 seeded paragraphs in the container, 1 block in the other endpoints).

The response time does not grow with the amount of data: the request with 3 items (`GET children`, 466 ms) is only about 2 % slower than the one with 1 item (`GET block`, 455 ms), and the writes (`PATCH`, `DELETE`) are not slower than the reads. The whole range is 358-466 ms, so the time is dominated by the network and by Notion processing and not by the payload. The highest single responses (2,255 ms, 1,405 ms, 1,397 ms) are isolated peaks and not a consistent behavior of one endpoint.



#### Sebastián Pereyra - Databases & Search

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| `POST /v1/search` (`{"page_size": 10}`) | 407 (single-request baseline) | 0.99 | 1 item (`list`) | Single-request baseline probe separate from the four module-level Postman runs (whose summaries do not export per-endpoint latency). |
| `POST /v1/data_sources/{id}/query` (`page_size: 100`, 20 seeded rows) | 570 (single-request probe, `TC_DB_QUERY_006`) | 18.07 | 20 items | Direct Vitest/Axios probe (`TC_DB_QUERY_006`): 16× larger payload than `page_size=1` increased response time by +229 ms (+67%). |
| `POST /v1/data_sources/{id}/query` (`page_size: 1`, 20 seeded rows) | 341 (single-request probe, `TC_DB_QUERY_006`) | 1.13 | 1 item | Same seeded data source queried with `page_size=1`; baseline network RTT dominates small payloads, while 20 items add serialization/transfer time. |

> The four Postman load runs are documented in `1.1.2` with collection-level metrics. Postman’s summary does not provide a reliable per-endpoint latency breakdown for this collection, so the `407 ms` (`POST /v1/search`) and `570 ms` / `341 ms` (`TC_DB_QUERY_006`) probes remain separate single-request measurements and are not presented as load-test averages. No accessible database ID was available for an independent payload-size probe of `GET /v1/databases/{database_id}`.


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| `POST /v1/databases` (Data Sources setup) | 490–1,000 | Not reported by Postman Performance (write/schema object) | 1 (`database`) | Heaviest endpoint documented in `1.1.2` (worst peak `3,749 ms` / `3.7 s` in Spike); server-side schema & data-source creation drives latency. |
| `PATCH /v1/pages/{page_id}` (Teardown, trash page) | 353–405 (module avg) | ~0.88 (single `page` object; `GET` probe reference) | 1 (`page`) | Second-highest single peaks documented in `1.1.2`: `2,274 ms` (Fixed) and `2,969 ms` (Ramp-up) despite a compact single-page payload. |
| `GET /v1/comments?block_id={block_id}` | 353–405 (module avg; single probe `385`) | 0.14 | 0 items (`list`) | Read-only probe measured `148 B` (`0.14 KB`, HTTP 200) for an empty comment list; per-endpoint Postman Avg not exported in `1.1.2` summaries. |

> Load-test averages and peak values come directly from Valentina's documented observations in `1.1.2` (`caps/valentina/load_test_01..04.png`). Read-only payload size for `GET /v1/comments` was measured directly via HTTP probe.

Valentina's module confirms that the slowest cloud requests are not caused by large response bodies: `POST /v1/databases` (`490–1,000 ms` avg, `3.7 s` peak) and `PATCH /v1/pages/{page_id}` (`2.3–3.0 s` peaks) return single metadata objects, whereas lightweight reads like `GET /v1/comments?block_id={id}` (`0.14 KB`) still take ~350–400 ms due to baseline network RTT and API gateway processing.


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

| Request | Avg Response Time (ms) | Response Size (KB) | Items Returned | Notes |
|---|---|---|---|---|
| `GET /v1/users/me` (`USERS-01`) | 398 | 0.38 | 1 (`user`) | Weighted avg across 4 profiles (`390 ms` Fixed, `395 ms` Ramp-up, `437 ms` Spike, `396 ms` Peak; Max `1,073 ms`). Read-only probe: `389 B`. |
| `GET /v1/users/{user_id}` (`USERS-03`) | 347 | 0.38 | 1 (`user`) | Weighted avg across 4 profiles (`346 ms` Fixed, `348 ms` Ramp-up, `353 ms` Spike, `344 ms` Peak; Max `1,019 ms`). Exact same `389 B` payload as `/users/me`. |
| `GET /v1/users?page_size=10` (`USERS-02`) | 331 | 0.90 | 4 items (`list`) | Weighted avg across 4 profiles (`327 ms` Fixed, `333 ms` Ramp-up, `338 ms` Spike, `331 ms` Peak; Max `1,017 ms`). Read-only probe: `922 B`—largest payload, fastest response. |

> Weighted Avg is calculated across Gabriel's four Postman runs in `1.1.2` (`caps/gabrielguaman/load_test_01..04.png`, 1,845 total requests). Response sizes and item counts were measured via read-only HTTP 200 probes against Notion API `2025-09-03`.

Although `GET /v1/users/me` returns a single `0.38 KB` (`389 B`) bot-user JSON object—identical in size to `GET /v1/users/{user_id}` and **2.37x smaller** than `GET /v1/users?page_size=10` (`0.90 KB`, 4 users)—it was consistently the slowest `Users` endpoint in every load profile (**398 ms** weighted avg vs. **347 ms** and **331 ms**). For lightweight payloads (< 5 KB), JSON serialization and download time are negligible (< 1 ms); response time is dominated by WAN RTT/TLS overhead and backend processing (resolving the bearer token's bot identity and workspace binding on `/v1/users/me` versus direct ID lookup or cached workspace listing).


#### 2.2.1 Team Summary

| Rank | Module | Request | Avg Response Time (ms) | Response Size (KB) |
|---|---|---|---|---|
| 1 | Data Sources, Comments & File Uploads | `POST /v1/databases` | 490–1,000 (peak 3,749) | Not reported (write/schema object) |
| 2 | Pages | `PATCH /v1/pages/{page_id}` | 497 (peak 1,070) | ~0.88 (single `page` object; `GET` probe `0.88 KB`) |
| 3 | Blocks | `GET /v1/blocks/{id}/children` | 466 (3 seeded blocks) | 0.64 (1-block read-only probe; not reported by Postman) |
| 4 | Pages | `GET /v1/pages/{page_id}` | 464 (peak 1,016) | 0.88 (read-only probe: `897 B`) |
| 5 | Blocks | `GET /v1/blocks/{id}` | 455 (1 block) | 0.55 (read-only probe: `566 B`) |
| 6 | Users & OAuth | `GET /v1/users/me` | 398 (range 390–437) | 0.38 (read-only probe: `389 B`) |

> The first six ranks use per-endpoint averages from completed multi-profile runs. Sebastián's `POST /v1/search` has completed module-level Postman runs in `1.1.2`, but the report does not export per-endpoint averages; its `407 ms` single-request probe is therefore kept separate and is not mixed into that ranking.

**Cross-Team Latency vs. Data Volume Findings:** Comparing Group 2's Notion measurements with the other team's Monday.com Jest performance benchmarks (`itemById` P95 **223 ms** at 30 req / **215 ms** at 60 req < `itemDetails` P95 **311 ms** / **330 ms** < `boardItemsPage` returning 20 items at P95 **1,026 ms** / **890 ms**; plus `boards` P95 **1,368 ms**, `schemaTypes` P95 **775 ms**, and `me` cold-start P95 **3,111 ms** / max **4,608 ms**) demonstrates two complementary latency drivers:

1. **Data-volume and query-depth scaling on multi-item queries:** When a single request fetches and serializes larger collections or nested fields (Monday.com's `boardItemsPage` with 20 items at `890–1,026 ms` P95—roughly **4x slower** than single-item `itemById`—and Notion's list/search endpoints such as `GET /v1/blocks/{id}/children` and `POST /v1/search` as item counts grow), database traversal and payload assembly visibly increase latency.
2. **Server-side write, schema, and auth-resolution complexity on small payloads:** For compact responses (< 1 KB), payload size does **not** predict latency. Notion's slowest endpoints—`POST /v1/databases` (`490–1,000 ms`, peak `3.7 s`), `PATCH /v1/pages/{id}` (`497 ms` avg, peaks `1.1–3.0 s`), and `GET /v1/users/me` (`398 ms` for `0.38 KB`)—as well as Monday.com's `me` query under cold start (`3,111 ms` P95, `4,608 ms` max, exceeding its `2,500 ms` threshold despite minimal user data), prove that backend resource provisioning, transactional writes, and authentication/cold-start resolution outweigh byte size.

---

### 2.3 Reasons for the Similarities and Differences (Local vs Cloud)

#### 2.3.1 Similarities

- **Time-window burst tolerance before `429` saturation:** Both cloud APIs absorbed an initial burst before enforcing sustained `429` throttling—roughly **26–27 s** on Notion `Fixed 3 VU` (`Data Sources` at ~26 s, `Users` at ~27 s, `Blocks` at ~32 s, `Pages` at ~42 s) and **23–27 s** on Monday.com E2E `Fixed` runs (`items-fixed-10` at ~23 s, `colval-fixed-1` at ~27 s).
- **Stable baseline latency prior to saturation:** Across both local and cloud environments, response time remained flat as concurrency grew within safe limits—the Local App stayed at **3–8 ms** from 1 to 20 VU, Notion remained at **353–498 ms** from 1 to 5 VU, and Monday.com reads held at **243–244 ms** from 5 VU up to a 20 VU Spike.
- **Hard rate-limit ceilings independent of VU count:** Once a rate-limiting threshold was crossed, adding more virtual users only increased error percentages without increasing successful throughput—Notion stayed pinned at **~3.00 req/s** effective throughput across all 4 `Users` profiles, the Local App with `RATE_LIMIT=20` rejected **86.7%** of requests at 10 VU, and Monday.com `column values` rejected **97.1–98.0%** across 5–20 VU profiles.
- **Latency amplification on complex operations and larger datasets:** Both platforms exhibited higher latency when backend work or returned item volume grew—write/schema mutations (`POST /v1/databases`, `PATCH /v1/pages/{id}`) on Notion and nested/multi-item GraphQL queries (`boardItemsPage` with 20 items at `1,026 ms` P95, `boards` at `1,368 ms` P95) on Monday.com.

#### 2.3.2 Differences

- **Comparability of the runs:** The two teams did not run equivalent tests. The other team used the **Postman CLI local runner** with **1 to 20 VU** against a local app, DummyJSON and Monday.com, while Group 2 used the **Postman desktop app** with **3 to 5 VU** against Notion, and each module measured a different set of endpoints. The comparison is therefore about behaviour patterns (latency level, throughput ceiling, rate-limit model), not about which application is faster at the same load.
- **Free plans on both teams:** Both teams ran their tests on the free plan of each platform, without any paid subscription, so the limits measured are the lowest ones each service offers. Notion scales its request limits to the workspace plan ([Notion - Request limits](https://developers.notion.com/reference/request-limits)), and monday.com gives free and trial accounts a smaller per-minute complexity budget (1,000,000 points) than paid plans (10,000,000 points) ([Azure Databricks - monday.com troubleshooting](https://learn.microsoft.com/azure/databricks/ingestion/lakeflow-connect/monday-com-troubleshoot)). With a paid plan, the `429` responses of both APIs would appear later and at a higher load.
- **Same-tool comparison (Postman desktop app):** The runs of Dec 13 of the other team use the same tool and the same Ramp-up configuration (30 s) as Group 2. With a low load (2–3 VU) both APIs answer in a similar range, **298–530 ms** in monday.com and **353–498 ms** in Notion. The difference is the limit. Notion returned the first `429` after ~26–42 s with only 3 VU (about 3 req/s per token), while monday.com accepted 2 VU without errors and only rejected requests with 10 VU after ~80–95 s, when the per-minute complexity budget was exhausted (63–77 % failures).
- **Network RTT and TLS overhead:** Local App requests traversed `localhost` loopback in **3–8 ms** Avg (`5–19 ms` P95), whereas cloud requests incurred DNS lookup, TLS termination, edge routing, and WAN round-trip latency—**174–219 ms** Avg on DummyJSON, **243–488 ms** on Monday.com, and **353–498 ms** on Notion API from Bolivia.
- **Throughput capacity gap:** The Local App achieved **227.5–234.6 req/s** at 10 VU (`197.0 req/s` Ramp 1–20 VU, `0%` errors), compared to **39.7–60.3 req/s** on DummyJSON, **19.4 req/s** on Monday.com reads (dropping to **1.8 req/s** error-free on E2E item mutations), and **~3.0 req/s** effective successful throughput on Notion API.
- **Rate-limiting architecture:**
  - *Local App:* Unconstrained by default; only enforced a fixed local threshold when `RATE_LIMIT=20` middleware was explicitly turned on.
  - *Notion API:* Uniform **per-integration-token time window (~3 req/s on average, `Retry-After` up to 60 s until the window resets)** shared across all endpoints and all unmeasured Setup/Teardown calls, making read-only and write collections hit `429` at the same ~3 req/s effective boundary.
  - *Monday.com GraphQL:* **Complexity-point budget** (`COMPLEXITY_BUDGET_EXHAUSTED`, `retry_in_seconds: 20–32`), which permitted `0%` error rates on lightweight reads up to 20 VU Spike (`14.9–19.4 req/s`) while severely throttling expensive mutations (`46.8–98.0%` 429).
  - *DummyJSON:* Lightweight public cloud throttling (`0–23.4%` 429 at 10–20 VU).
- **Latency response under `429` throttling:** Monday.com displayed strong **latency inversion** (`items-fixed-1` **488 ms** at `0%` errors vs. `items-fixed-10` **150 ms** at `85.7%` 429) because fast gateway rejections bypass GraphQL/DB execution, and the Local App (`RATE_LIMIT=20`) similarly dropped slightly (`5 ms` to `4 ms`). On Notion, average latency stayed flat (`353–405 ms`) because WAN RTT dominates both `200` and `429` responses.

#### 2.3.3 Local vs Cloud Application

| Factor | Local Application | Cloud Application (Notion, Monday.com & DummyJSON) |
|---|---|---|
| Network latency | Loopback (`localhost`) with zero WAN hops or public TLS termination: **3–8 ms** Avg, **5–19 ms** P95 across 1–20 VU. | Dominated by WAN RTT, DNS, TLS, and API gateway routing: **353–498 ms** Avg (**426–1,016 ms** P95) on Notion, **243–488 ms** Avg on Monday.com, and **174–219 ms** Avg on DummyJSON. |
| Rate limiting | None by default (`227.5–234.6 req/s` at 0% errors); fully configurable in middleware (`RATE_LIMIT=20` produced `86.7%` 429 at 10 VU on demand). | Externally enforced and non-negotiable: Notion caps integrations at **~3 req/s** per token (`0–66.03%` 429 at 3–5 VU); Monday.com enforces a GraphQL complexity budget (`46.8–98.0%` 429 on E2E writes); DummyJSON throttles lightly (`0–23.4%` 429 at 10–20 VU). |
| Infrastructure / scaling | Single developer machine bounded by local CPU/RAM; zero multi-tenant noise, but cannot represent distributed horizontal scaling or production gateway queues. | Managed multi-tenant cloud infrastructure with edge gateways, autoscaling, and distributed storage; absorbs moderate spikes without crashing (`0%` 5xx on Notion), but introduces cold starts (Monday.com `me` max **4,608 ms**) and transient resets (`1 ECONNRESET` on `mon-read-fixed-1`). |
| Data volume | Transferring small or medium JSON payloads locally adds sub-millisecond overhead; latency directly reflects local serialization and in-memory/local DB queries. | At < 1 KB (`0.14–0.99 KB` on Notion probes), payload size is masked by ~300 ms WAN RTT; larger multi-item/nested queries (Monday.com `boardItemsPage` 20 items at **890–1,026 ms** P95 vs. `itemById` **215–223 ms**) incur measurable DB traversal and serialization cost. |
| Result stability | Highly repeatable across runs (`local-fixed-10` reproduced **5 ms** Avg, **12–13 ms** P95, **227.5–234.6 req/s** across Dec 10 and Dec 12). | Higher tail variance and run-to-run jitter from internet routing, shared cloud tenants, and rate-limit state (Notion single peaks reached **1,073–3,749 ms**; DummyJSON `cloud-fixed-10` varied between **174 ms / 11.2% 429** on Dec 10 and **219 ms / 0% 429** on Dec 12). |

#### 2.3.4 Conclusion

Comparing local and cloud load-test results confirms that **local benchmarks** and **cloud benchmarks** answer fundamentally different QA questions. Testing a locally hosted application isolates code efficiency, middleware overhead, and database query cost with high repeatability (**3–8 ms**, **227–235 req/s**), making it ideal for regression profiling and capacity tuning. Testing a third-party cloud SaaS API such as Notion or Monday.com primarily measures **WAN network latency**, **multi-tenant tail variance** (P95/Max spikes and cold starts), and **vendor rate-limiting policies** (Notion's ~3 req/s per-token time window vs. Monday.com's GraphQL complexity budget) rather than server saturation. Consequently, effective performance testing against external cloud APIs should combine paced, low-concurrency SLA latency monitoring (respecting `Retry-After` and staying within documented quotas) with targeted resilience tests that verify graceful `429` handling instead of high-VU stress floods.

<div style="page-break-after: always;"></div>

## Activity #3

1. Review the documentation and features of the tool chosen for the automated tests, identifying the possibility of implementing performance tests.
2. Propose a solution or idea to implement performance tests with the tool currently applied in the automation framework.

---

### 3.1 Performance Testing Capabilities of the Automation Tool

#### 3.1.1 Documentation Review

| Tool / Feature | What It Offers | Applicable to Performance Testing | Limitations |
|---|---|---|---|
| Vitest (`vitest bench`) | Provides repeatable microbenchmarks for synchronous or in-process functions. | Useful for benchmarking parsers, transformations and utilities; scenario tests can also collect API timing samples. | `bench` is not a virtual-user load generator and does not model network concurrency by itself. |
| Axios (request timing) | Sends HTTP requests and exposes response data, status and headers; the framework measures request duration in its response interceptor. | Can collect per-request API latency and response metadata. | Axios does not generate a load profile or calculate a full performance report on its own. |
| Framework `RequestManager` / `logReporter` | `RequestManager` provides `durationMs`, optional response bytes, `429` counts and configurable `Retry-After` retry metadata. `logReporter` summarizes P90/P95, error rate, throughput and average response size. | Supports sequential API performance checks and analysis of existing test logs without adding a dependency. | Sequential checks do not simulate many concurrent virtual users; use Postman for load generation. |

#### 3.1.2 Conclusion on Feasibility

The current framework can support API latency and response-size checks using Vitest scenarios and the existing Axios `RequestManager`. Its timing interceptor records each response duration; opt-in metrics can record decoded response bytes and handle rate limits using `Retry-After`; `logReporter` can summarize P90/P95, errors, throughput and average response size. This is feasible for repeatable, low-concurrency performance regression checks. Vitest benchmarks do not replace a load generator, so multi-VU Fixed, Ramp-up, Spike and Peak tests remain in Postman.

---

### 3.2 Proposal to Implement Performance Tests in the Framework

#### 3.2.1 Proposed Solution

Add an opt-in `performance` scenario per module that calls the existing endpoint hooks through `RequestManager`, collects a configurable number of sequential successful samples, and reports average, P90, P95, maximum latency, response size, error count and `429` count. Keep `429` responses out of the successful-latency sample, honor the server's `Retry-After` value within a configured wait cap, and write a JSON summary under `reports/`. Use environment variables for sample count and optional latency thresholds so ordinary functional tests remain unchanged. Continue to use Postman for concurrent virtual-user profiles.

#### 3.2.2 Implementation Idea / Proof of Concept

```bash
# Run the opt-in Databases & Search Vitest performance scenario (writes reports/databases-performance.json):
npm run test:databases:performance
```

#### 3.2.3 Contributions by Module

#### Kevin Uruchi Coarite - Pages

- **Implemented.** `tests/scenarios/pages/pages.performance.test.ts` (`TC_PAGES_PERF_001` to `TC_PAGES_PERF_007`) with the tools the framework already has. Vitest runs the cases and Axios through `RequestManager` measures `durationMs` on every response, so no new dependency was added. The cases reuse the Pages Business Layer (`PagesAPI`) and the hooks of the functional suites (`createParentPage`, `fullRow`, `cleanupCase`, `expectPageSchema`).
- **Cases.**

| ID | Endpoint | What It Measures |
|---|---|---|
| `TC_PAGES_PERF_001` | `GET /v1/pages/{id}` | Latency of reading a data source row |
| `TC_PAGES_PERF_002` | `GET /v1/pages/{id}/properties/{property_id}` | Latency of reading one property item |
| `TC_PAGES_PERF_003` | `POST /v1/pages` | Latency of creating pages, and POST schema of the last one |
| `TC_PAGES_PERF_004` | `PATCH /v1/pages/{id}` | Latency of updating the title, and that the last value is the stored one |
| `TC_PAGES_PERF_005` | `POST /v1/pages/{id}/move` | Latency of moving a page between two parents, and that it ends under the last one |
| `TC_PAGES_PERF_006` | `GET /v1/pages/{id}` | Response time and size of a title-only page vs a row with every property type (Activity 2, point 2) |
| `TC_PAGES_PERF_007` | `GET /v1/pages/{id}` | A burst of 15 parallel requests returns `429` with `rate_limited` and `Retry-After`, and the same request succeeds after waiting |

- **Method.** Each endpoint is called `PERF_SAMPLES` times in sequence (8 by default) with `PERF_THROTTLE_MS` between calls (400 ms), so the run stays under the Notion limit of about 3 requests per second. A `429` is not a sample. It is counted apart, the case waits `Retry-After` and sends the request again, and only the `200` answers feed the statistics (avg, min, max, P90, P95 and average response size in bytes).
- **SLA thresholds.** Avg <= 1,500 ms and P95 <= 3,000 ms (`PERF_AVG_MS`, `PERF_P95_MS`), the same as Blocks. The Postman results of Pages (avg ~384–498 ms, P95 ~479–1,016 ms) leave a margin of about 3x.
- **Rate limit case.** Notion tolerates short bursts above the average, so a `429` is not guaranteed. When the burst does not reach the limit, `TC_PAGES_PERF_007` is reported as skipped instead of passed, the same rule the Postman collection uses.
- **Output.** A summary line per endpoint in the log and `reports/pages-performance.json`, in the same report folder as `LogReporter`. All the pages created by the suite go to the trash with their two parent pages in `afterAll`.
- **Verification.** The spec passes ESLint, Prettier and `tsc --noEmit`, and was run against a local mock of the Notion API (7 of 7 cases, including the `429` path with a rate-limited mock). Run against the real Notion workspace: 6 passed, 1 skipped (see screenshot).
- **Limitation.** It is a sequential latency check, not a load generator. Concurrent virtual users still need Postman or a dedicated tool.
- **Script.** `"test:perf:pages": "vitest run tests/scenarios/pages/pages.performance.test.ts"`.

![Pages performance spec run - kevin](caps/kevin_uruchi/act3_performance.png)

#### Karen Ivonne Cruz Alvarez - Blocks

- **Implemented:** `tests/scenarios/blocks/blocks.performance.test.ts` (`TC_BLK_PERF_001` to `TC_BLK_PERF_006`) with the tools the framework already has: Vitest and Axios through `RequestManager`, which measures `durationMs` on every response. No new dependency was added.
- **Method:** 8 sequential samples per endpoint (`PERF_SAMPLES`), spaced with `throttleBlocksRequest`. A 429 is counted apart and retried with `Retry-After`, and only the 200 answers feed the statistics (avg, P90, P95, max, min).
- **SLA thresholds:** avg <= 1,500 ms and P95 <= 3,000 ms (`PERF_AVG_MS`, `PERF_P95_MS`). They were chosen with the Postman results above (avg ~380-440 ms, P95 ~970-1,000 ms), so they leave a margin of about 3x.
- **Output:** a summary table in the log and `reports/blocks-performance.json`, reusing the Logger and the same report folder as `LogReporter`.
- **Limitation:** it is a sequential latency check, not a load generator. Concurrent virtual users still need Postman or a dedicated tool.
- **Proposed script:** `"test:perf:blocks": "vitest run tests/scenarios/blocks/blocks.performance.test.ts"`.


#### Sebastián Pereyra - Databases & Search

- **Implemented in the framework:** `RequestManager` records request duration, optionally measures decoded response bytes, counts HTTP 429 responses and can honor `Retry-After` with bounded retries. `logReporter` summarizes P90/P95 latency, error rate, 429 count, throughput and average response KB.
- **Databases & Search Vitest scenario (`tests/scenarios/databases/databases.performance.test.ts`):** implements `TC_DB_PERF_001`–`TC_DB_PERF_004` for `POST /v1/search`, `GET /v1/databases/{database_id}`, `PATCH /v1/databases/{database_id}`, and `POST /v1/data_sources/{data_source_id}/query`, using `createDatabaseTracker()` for isolated cleanup. Opt-in via `npm run test:databases:performance` (`RUN_DATABASES_PERF=true`), excludes non-2xx/429 responses from latency percentiles, checks optional `PERF_AVG_MS`/`PERF_P95_MS` thresholds, and writes `reports/databases-performance.json`.
- **Run commands:** `npm run test:databases` runs functional scenarios (skipping the opt-in performance suite), while `npm run test:databases:performance` executes the sequential latency baseline; Postman remains the source for concurrent multi-VU load profiles.


#### Valentina Molina Bustillos - Data Sources, Comments & File Uploads

- **Proposal:** Implement a suite of sequential latency checks (`tests/scenarios/comments/comments.performance.test.ts`, `tests/scenarios/fileUploads/fileUploads.performance.test.ts`, and `tests/scenarios/dataSources/dataSources.performance.test.ts`) using the existing framework stack: Vitest, Axios via `RequestManager` (`durationMs`), and the Zod schemas. No new dependencies (like k6 or Artillery) are required.
- **Scope:** Focus on the most representative endpoints: 
  - `POST /v1/comments` (write operation)
  - `GET /v1/comments?block_id={id}` (read operation)
  - `POST /v1/file_uploads` + `POST /v1/file_uploads/{id}/send` (multipart upload overhead)
  - `POST /v1/data_sources/{id}/query` (query engine latency with filters and sorts)
- **Method:** Execute `8` sequential samples per endpoint (`PERF_SAMPLES`), spaced by `350 ms` (`PERF_THROTTLE_MS`) to respect Notion's ~3 req/s limit. Separate any `429` responses, read the `Retry-After` header, and retry, ensuring only `200 OK` responses feed the statistics (`avg`, `P90`, `P95`, `min`, `max`, `response size`).
- **SLA Thresholds:** Calibrated with a ~3x margin over the Postman load baselines (`avg ~353-405 ms`, `P95 ~546-731 ms`). Proposed: `avg <= 1,200 ms` and `P95 <= 2,000 ms` (`PERF_AVG_MS`, `PERF_P95_MS`).
- **Special Case - File Uploads:** The file upload `send` endpoint must be tested with a dedicated timeout threshold, as it involves multipart boundaries and network transfer time.
- **Output:** Log a summary table via `Logger` and generate `reports/comments-performance.json`, `reports/fileUploads-performance.json`, and `reports/dataSources-performance.json` in the shared `reports/` folder.
- **Limitations:** This is a sequential latency regression check, not a concurrent load generator. For multi-VU load profiles (Fixed, Ramp-up, Spike), Postman remains the primary tool.
- **Proposed scripts (package.json):**
```bash
  "test:perf:comments": "vitest run tests/scenarios/comments/comments.performance.test.ts",
  "test:perf:fileUploads": "vitest run tests/scenarios/fileUploads/fileUploads.performance.test.ts",
  "test:perf:dataSources": "vitest run tests/scenarios/dataSources/dataSources.performance.test.ts"
```


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

- **Implemented:** `tests/scenarios/users/users.performance.test.ts` (`TC_USR_PERF_001` to `TC_USR_PERF_003`) using Vitest, Axios via `RequestManager` (`durationMs`), and `UsersAPI` with zero new dependencies.
- **Scope:** Covers the 3 read-only `GET` endpoints (`GET /v1/users/me`, `GET /v1/users?page_size=10`, `GET /v1/users/{user_id}`); `OAuth` endpoints are excluded to avoid single-use code consumption and mid-run token revocation.
- **Method:** `8` sequential samples per endpoint (`PERF_SAMPLES`), spaced via `throttleUsersRequest` (`350 ms`). HTTP `429` responses are tracked separately and retried honoring `Retry-After` (up to 5 retries), so only `200 OK` responses feed `avg`, `P90`, `P95`, `min`, and `max`.
- **SLA thresholds:** `avg <= 1,200 ms` and `P95 <= 2,500 ms` (`PERF_AVG_MS`, `PERF_P95_MS`), calibrated with ~3x headroom over the Postman load baselines (`avg 331–398 ms`, `P95 426–847 ms`).
- **Output:** Logs a summary table via `Logger` and exports `reports/users-performance.json` in the shared `reports/` directory used by `LogReporter`.
- **Live baseline (`reports/users-performance.json`):** `3/3 passed` in `21.99 s` (`0` × `429`): `GET /v1/users/me` (`avg 425 ms`, `P95 479 ms`), `GET /v1/users?page_size=10` (`avg 369 ms`, `P95 472 ms`), and `GET /v1/users/{user_id}` (`avg 400 ms`, `P95 856 ms`)—reproducing the same relative endpoint latency order observed in Postman (`1.1.2` / `2.2`).
- **Limitation:** Sequential latency regression check rather than a concurrent VU load generator; multi-VU load profiles remain in Postman (`postman/gabrielGuaman/`).
- **Proposed script:** `"test:perf:users": "vitest run tests/scenarios/users/users.performance.test.ts"`.

![Users sequential performance spec - gabrielguaman](caps/gabrielguaman/perf_users_vitest.png)


<div style="page-break-after: always;"></div>

## Activity #4

1. Prepare the documents needed for the final presentation, including the images, discussions, metrics and defect report identified throughout the course.
2. Identify and implement the last improvements to the API automation framework.

---

### 4.1 Final Presentation Documents

#### 4.1.1 Presentation Outline

| Section | Content | Owner |
|---|---|---|
| Introduction and application under test | Notion Public REST API v1 (`Notion-Version: 2025-09-03`), 9 tested modules (`Pages`, `Blocks`, `Databases`, `Data Sources`, `Search`, `Users`, `OAuth`, `Comments`, `File Uploads`), dual auth (`Bearer` + `HTTP Basic`), opt-in resource sharing (`404`), soft-delete (`in_trash`), and `~3 req/s` rate limit. | Sebastián Pereyra / Group 2 |
| Test strategy and test cases | BDD/Gherkin acceptance criteria mapped 1:1 to Vitest scenarios (`Given/When/Then` + `it.each`), 5-layer verification contract (Status, Headers/SLA, Body, Zod Schema, Data Integrity), GenAI datasets, positive/negative/boundary/E2E coverage, fail-fast (`--bail=1`), and soft assertions (`expect.soft`). | Karen Ivonne Cruz Alvarez / Valentina Molina Bustillos |
| Automation framework architecture | Strict top-down 3-layer architecture (`tests/` → `main/` → `core/` → Notion API), folder conventions, design patterns (`Singleton` in `RequestManager`/`EnvConfig`, `Facade` across 9 `*API.ts` classes, `Factory` in `DataFactory`/contexts, `Strategy` in `CustomClientOptions`), and ESLint/Prettier/TypeScript gates. | Kevin Uruchi Coarite / Valentina Molina Bustillos |
| Coverage and metrics | API contract coverage (endpoints, testable status codes, parameters, E2E uplift), `core/` unit test coverage (`@vitest/coverage-v8`), structured Pino logging with secret redaction, `LogReporter` HTML/JSON dashboard, and GitHub Actions CI/CD pipeline (`quality` → `smoke` → `regression`). | Gabriel Marcos Guaman Ortuño / Karen Ivonne Cruz Alvarez |
| Performance and load testing | Postman load profiles (`Fixed`, `Ramp-up`, `Spike`, `Peak`) + `200 VU` stress check, Notion `~3 req/s` per-token window (`429`), latency vs. payload size probing, Local vs. Cloud comparison (Notion vs. monday.com GraphQL, DummyJSON & Local App), and Vitest sequential latency specs (`blocks.performance.test.ts`, `users.performance.test.ts`). | Gabriel Marcos Guaman Ortuño / Kevin Uruchi Coarite |
| Defects found | Consolidated live Notion API (`2025-09-03`) contract discrepancies across all modules (out-of-bounds pagination clamping, OAuth empty-token & missing-version bypasses, concurrent `409 conflict_error`, empty-body `PATCH` acceptance, trashed block `/children` `404`). | All Team Members (Group 2) |
| Lessons learned | Key architectural takeaways, GitHub Flow/PR discipline, rate-limit engineering (`Retry-After` centralization), test-data isolation, and live demo walkthrough. | All Team Members (Group 2) |

#### 4.1.2 Images and Evidence

**Final Presentation Deck (Group 2 — Notion REST API Automation Testing Framework):**
- Slide deck link: [Open in Canva](https://canva.link/zvmcv0gndf03d4o)

![Final Presentation Cover - Group 2](caps/gabrielguaman/slides_cover.png)

**Visual Evidence Inventory for the Final Presentation**

| Presentation Section | Visual Asset / Diagram | Repository Path |
|---|---|---|
| Presentation Cover & Deck | Final Defense cover slide & Canva slide deck (`https://canva.link/zvmcv0gndf03d4o`) | `labs/lab07/caps/gabrielguaman/slides_cover.png` |
| SUT Exploration & Postman Auth (Lab 02) | Notion Developers Portal, Bearer/OAuth auth checks, Postman Runner & Newman CLI snapshots | `labs/lab02/caps/actividad_1/NotionDevelopersPortal.png`<br>`labs/lab02/caps/actividad_1/AuthCheckValidToken.png`<br>`labs/lab02/caps/gabrielguaman/act4_gabriel_newman.png`<br>`labs/lab02/caps/Kevin/actividad4-1.png`<br>`labs/lab02/caps/Karen/actividad4-1.png`<br>`labs/lab02/caps/actividad_2/SebastianRunnerPassed.jpeg`<br>`labs/lab02/caps/actividad_2/ValentinaRunnerPassed.jpeg` |
| Newman HTML Reports & Git/CI Standards (Lab 03) | Unattended Newman `htmlextra` dashboards per module & CI/branching convention captures | `labs/lab03/caps/gabrielguaman/act1_newman_html_gabriel.png`<br>`labs/lab03/caps/karencruz/act1_newman_html_karen.png`<br>`labs/lab03/caps/kevin_uruchi/act1_newman_html_kevin.png`<br>`labs/lab03/caps/sebastian_pereyra/act1_newman_html_sebas.png`<br>`labs/lab03/caps/valentinamolina/act1_newman_html.png`<br>`labs/lab03/caps/valentinamolina/convencion_ci.png` |
| 3-Layer Architecture & Design Patterns (Lab 04) | Mermaid diagrams (Layered Architecture `1.1.2`, Class Diagram `1.1.3`, Request Flow `1.1.4`, Singleton Pattern `2.2`) & refactored Vitest execution captures | `labs/lab04/Lab04_Grupo2.md`<br>`labs/lab04/caps/valentinamolina/act2_testspassed_singletonimplmentetion.png`<br>`labs/lab04/caps/valentinamolina/act5_testpassed.png`<br>`labs/lab04/caps/kevin_uruchi/act5_testpassed.png` |
| Smoke/Regression Suites, Reports & Core Coverage (Lab 05) | Smoke/regression runs, Vitest HTML test report, and initial `core/` v8 unit coverage | `labs/lab05/caps/kevin_uruchi/act1_smoke.png`<br>`labs/lab05/caps/kevin_uruchi/act1_regression.png`<br>`labs/lab05/caps/kevin_uruchi/act2_report.png`<br>`labs/lab05/caps/kevin_uruchi/act4_unit_coverage.png` |
| API Coverage, Strict Schemas, Soft Assertions & Parallelism (Lab 06) | Coverage before/after matrices, `LogReporter` unit coverage boost, E2E/schema/soft-assertion/parallel captures | `labs/lab06/caps/act1_coverage.png`<br>`labs/lab06/caps/gabrielguaman/act1_coverage.png`<br>`labs/lab06/caps/gabrielguaman/act1_e2e.png`<br>`labs/lab06/caps/gabrielguaman/act2_schema.png`<br>`labs/lab06/caps/gabrielguaman/act3_soft.png`<br>`labs/lab06/caps/gabrielguaman/act4_parallel.png`<br>`labs/lab06/caps/kevin_uruchi/act1_matrix_before.png`<br>`labs/lab06/caps/kevin_uruchi/act1_matrix_after.png` |
| Load Testing, `429` Saturation & Vitest Performance Specs (Lab 07) | Postman load summaries (`Fixed`, `Ramp-up`, `Spike`, `Peak`), `429` error breakdowns (`3 VU` & `200 VU` stress), and Vitest sequential latency run | `labs/lab07/caps/gabrielguaman/load_test_01.png`–`load_test_04.png`<br>`labs/lab07/caps/gabrielguaman/429_01.png`, `429_02.png`<br>`labs/lab07/caps/gabrielguaman/perf_users_vitest.png`<br>`labs/lab07/caps/kevin_uruchi/load_test_01.png`–`load_test_04.png`, `429_01.png`, `429_02.png`<br>`labs/lab07/caps/karen_cruz/Fixed_summary.png`, `Fixed_errors.png`<br>`labs/lab07/caps/valentina/load_test_01.png`–`load_test_04.png` |

#### 4.1.3 Course Metrics

| Metric | Lab 01 | Lab 02 | Lab 03 | Lab 04 | Lab 05 | Lab 06 | Lab 07 |
|---|---|---|---|---|---|---|---|
| Test cases designed | **497** unique TC IDs across 9 modules (`Pages`: 200, `DS/Cmt/FU`: 88, `DB/Search`: 84, `Blocks`: 72, `Users/OAuth`: 53) | **497** baseline cases mapped to Postman collections | **497+** (refactored strict assertions + Vitest specs) | **497+** refactored into 3-layer architecture | Streamlined & tagged (`@smoke`/`[Smoke]`, `p1`–`p3`) | Expanded with chained E2E & soft-assertion contract cases | Added 4 Postman load profiles + `200 VU` stress + Vitest perf specs |
| Automated tests | `0` (manual exploration & design) | **351** module Postman requests (`Pages`: 157, `Blocks`: 81, `Users/OAuth`: 69, `DS/Cmt/FU`: 30, `DB/Search`: 14) + **13** Act 1 requests | **351** Newman requests + initial Vitest migration (`Pages`: 228, `Blocks`: 81, `Users/OAuth`: 71, `DB/Search`: 70, `DS/Cmt/FU`: initial) | **464+** Vitest scenarios across 9 modules (`Pages`: 228, `Blocks`: 84, `Users/OAuth`: 71, `DB/Search`: 70, `DS/Cmt/FU`: 11+ new) | Tagged regression suites (`Pages` `228 → 95`, `Blocks`: 84, `Users/OAuth`: 71, `DB/Search`: 70) + **70** `core/` unit tests | **~390+** live scenarios (46 files) + **129** merged `core/` unit tests (8 files) | **47** scenario files (incl. new E2E/soft & `users.performance.test.ts`) + **192** `core/` unit tests (9 files) |
| Pass rate | N/A | Module-level runs (`96.8%` Blocks audit; not globally consolidated) | Newman: `99.03%` Pages (`1,332/1,345`), `96.8%` Blocks (`396/409`); Vitest: `91.36%` Blocks (`74/81`)* | `92.4%` Pages preconditioned (`182/197` executed, `5` skipped); `100%` on refactored happy-path subsets* | `100%` `core/` unit tests & `Users/OAuth` smoke (`6/6`); `81.7%` initial `Users/OAuth` baseline (`58/71`) | `100%` on executed live modules (`Pages` `95/95`, `Users/OAuth` `79/79` + 2 skipped, `DB/Search` `58/58` + 1 skipped) & `129/129` (`100%`) unit | `100%` (`192/192`) `core/` unit; `100%` (`3/3`) `users.performance.test.ts`; `100%` Valentina (`59/59`); Postman load `0%–66.03%` `429` (`98.5%–99.1%` at `200 VU`) |
| API coverage | N/A (manual design, 9/9 modules) | N/A (not formally computed) | N/A (not formally computed) | N/A (architecture & refactor audit) | N/A (formal matrix introduced in Lab 06) | **9/9 modules, 32/32 endpoints (100%)**; testable status codes `60.0%–95.2%`; params `34.6%–92.3%`; E2E matrix uplift (`Pages` `42% → 58%`, `Users/OAuth` `50.4% → 77.2%`) | **9/9 modules, 32/32 endpoints (100%)** maintained + load/latency SLA coverage on `Pages`, `Blocks`, `DS/Cmt/FU`, and `Users` |
| `core/` unit coverage | N/A | N/A | N/A | N/A (no `core/` unit suite yet) | **39.5%–40.4% lines** overall (`100%` on `RequestManager`, `EnvConfig`, `Logger`, `DataFactory`) | **81.93% lines** (`87.09%` branches, `86.88%` funcs; `logReporter.ts` `95.87%`, `schemaValidator.ts` `100%`) | **98.75% lines** (`98.79%` branches, `98.36%` funcs, `98.77%` stmts; **100%** on 7/8 `core/` files, `95.87%` on `logReporter.ts`) |
| Execution time | N/A | `~3m 22s–3m 55s` Blocks Newman (per-module runs) | Newman: `18m 08s` Pages / `~3–4m` Blocks; Vitest: `128.51s` Blocks | `~26 min` Pages full sequential suite (per-module runs) | Smoke: `3.49s` (`Users/OAuth`), `~1m` (`Pages`); Unit: `< 2s`; `Users/OAuth` full: `18.95s` | Seq → Parallel: `Pages` `8m 09s → 3m 06s` (3w); `Users/OAuth` `103.15s → 35.20s` (3w); `DB/Search` `61.39s → 33.35s` (4w) | `core/` unit: **2.04s**; `users.performance.test.ts`: **21.99s** (24 live req); Postman load: **1–2 min** per profile |

> **Provenance Notes:** Figures are extracted directly from `labs/lab01/pruebas/*.md`, `labs/lab02/Lab02_Grupo2.md` through `labs/lab06/Lab06_Grupo2.md`, and live Lab 07 runs on this branch (`npx vitest run --project unit --coverage` and `npx vitest run tests/scenarios/users/users.performance.test.ts`). Where intermediate labs (Labs 02–05) executed modules independently without a single global suite total, per-module verified figures are reported explicitly rather than extrapolated. \*Failures in Labs 03–04 corresponded to live Notion API contract defects (see `4.1.4`), outdated test expectations later aligned in Lab 05, or optional interactive OAuth / capability tokens.

#### 4.1.4 Defect Report

| ID | Module | Title | Severity | Priority | Status | Lab Found |
|---|---|---|---|---|---|---|
| DEF-PAGES-01 | Pages | `PATCH /v1/pages/{page_id}` accepts an empty request body with `200 OK` instead of rejecting with `400 invalid_json` (`TC_PAGES_PATCH_023`) | Medium | Medium | Open (External SUT) | Lab 03 |
| DEF-PAGES-02 | Pages | Concurrent page-creation burst (`30` requests in `TC_E2E_012`) returns `409 conflict_error` instead of `429 rate_limited`, dropping partial creates (`20/30` created) | Medium | Medium | Open (External SUT) | Lab 04 |
| OBS-PAGES-02–04 | Pages | Contract normalizations: `rich_text` links gain a trailing slash (`https://example.com/`), `last_edited_time` updates with minute precision, and `url` uses `app.notion.com` with a mutable title slug | Low | Low | Documented (External SUT) | Lab 03 |
| DEF-BLK-01 | Blocks | `PATCH /v1/blocks/{id}/children` accepts 3-layer block nesting (`toggle → toggle → paragraph`, 2 nested `children` arrays) with `200 OK` despite ambiguous 2-level nesting docs (`TC_BLK_APP_017`) | Low / Medium | Low | Documented (External SUT) | Lab 02 / 03 |
| DEF-BLK-02 | Blocks | Concurrent append burst on the same parent block returns undocumented `409 conflict_error` before reaching the `429 rate_limited` limiter (`TC_BLK_APP_018`) | Medium | Medium | Open (External SUT) | Lab 03 |
| DEF-BLK-03 | Blocks | Out-of-bounds pagination (`page_size=0`, `-1`, `101`) on `GET /v1/blocks/{id}/children` and empty `children: []` on `PATCH /children` return `200 OK` instead of `400 validation_error` (`TC_BLK_CHL_012`, `TC_BLK_APP_015`) | High | High | Open (External SUT) | Lab 03 |
| DEF-BLK-04 | Blocks | `GET /v1/blocks/{id}/children` on a soft-deleted block returns `404 object_not_found` (while `GET /blocks/{id}` returns `200 OK` `in_trash: true`), and restoring a deleted sibling appends it at the end (`["A", "C", "B"]`) | Medium | Medium | Open (External SUT) | Lab 03 |
| DEF-DB-01 | Databases & Search | `POST /v1/search` silently clamps out-of-bounds `page_size=0` and `page_size=101`, returning `200 OK` instead of `400 validation_error` (`TC_SEARCH_019`, `TC_SEARCH_020`) | High | High | Open (External SUT) | Lab 03 |
| DEF-DB-02 | Databases & Search | Silent acceptance and normalization of 32-character unhyphenated compact hex IDs to 36-character UUIDv4 on `GET`/`POST /v1/databases` (`TC_DB_GET_012`, `TC_DB_GET_021`) | Low | Low | Documented (External SUT) | Lab 03 |
| DEF-DB-03 | Databases & Search | RFC 4122 Nil UUID (`00000000-0000-0000-0000-000000000000`) bypasses format validation and is routed to the datastore, returning `404 object_not_found` (`TC_DB_GET_008`, `TC_DB_GET_014`) | Low | Low | Documented (External SUT) | Lab 03 |
| DEF-DB-001 | Databases & Search | `2025-09-03` breaking contract changes: `POST /databases/:id/query` returns `400` (moved to `/data_sources/:id/query`), `POST /search` rejects `database` filter in favor of `data_source`, and `DatabaseObject` replaces `properties` with `data_sources` | High | High | Resolved (tests & API client adapted) | Lab 05 |
| DEF-DB-002 | Databases & Search | Undocumented/strict payload rules: `POST /databases` rejects `cover` when `is_inline: true` (`400 validation_error`) and empty `title: []` normalizes to `"New database"` | Medium | Medium | Resolved (tests & schemas aligned) | Lab 06 |
| DEF-DB-003 | Databases & Search | Sustained traffic above `~3 req/s` triggers HTTP `429 rate_limited` (Fixed run #22 at `5.57 req/s`: `11/66` Search, `10/64` Create DB); `403` in `databases_api_catalog.json` is not reproducible on read endpoints with `NOTION_TOKEN_READ_ONLY` | Medium | Medium | Mitigated (`Retry-After` opt-in handler & catalog annotated) | Lab 07 |
| DEF-CMT-01 | Data Sources, Comments & File Uploads | `PATCH /v1/comments/{id}` returns `200 OK` with the updated comment payload in Notion `2025-09-03`, contradicting legacy documentation stating comment updates were unsupported (`TC_CMT_UPDATE_001`) | Low | Low | Documented (External SUT) | Lab 03 |
| DEF-DS-01 | Data Sources, Comments & File Uploads | `POST /v1/data_sources` accepts more than 100 properties (`101` properties in `DS_INVALID_007`, reclassified as `DS_VALID_004`) contrary to the documented 100-property ceiling | Low | Low | Documented (External SUT) | Lab 04 |
| DEF-USR-01 | Users & OAuth | Out-of-bounds pagination (`page_size=0` and `page_size=101`) on `GET /v1/users` returns `200 OK` (clamped list) instead of `400 validation_error` | High | High | Open (External SUT) | Lab 03 |
| DEF-OAUTH-02 | Users & OAuth | Empty (`""`) and whitespace (`"   "`) token payloads on `POST /v1/oauth/revoke` and `/v1/oauth/introspect` return `200 OK` instead of `400 validation_error` | Medium | Medium | Open (External SUT) | Lab 03 |
| DEF-OAUTH-03 | Users & OAuth | Omitting mandatory `Notion-Version` header on `POST /v1/oauth/revoke` and `/v1/oauth/introspect` returns `200 OK` instead of `400 missing_version` | Medium | Medium | Open (External SUT) | Lab 03 |
| DEF-USR-04 | Users & OAuth | Invalid or empty `Notion-Version` header on `GET /v1/users/me` returns `code: "missing_version"` instead of `"validation_error"` | Low | Low | Open (External SUT) | Lab 03 |
| DEF-OAUTH-05 | Users & OAuth | Inconsistent dual error schema on `/v1/oauth/*` (RFC 6749 `error` vs. Notion `code`) and permissive 32-char hex / Nil UUID handling on `GET /v1/users/{id}` | Low | Low | Open (External SUT) | Lab 03 |

#### 4.1.5 Discussion

- **Evolution of the QA Strategy (Labs 01 → 07):** Over seven iterations, Group 2 evolved from exploratory manual testing and `497` Gherkin/tabular test cases (Lab 01) into Postman/Newman CLI collections (`351` requests, Labs 02–03), and finally into a decoupled 3-layer automation framework built with TypeScript, Vitest, Axios, Zod/Ajv, and Pino integrated with GitHub Actions CI/CD (Labs 04–07). Moving from ad-hoc Postman scripts to typed TypeScript suites transformed test maintenance from editing hundreds of duplicated script blocks into updating shared core primitives once for all 9 Notion modules.
- **Architectural Strengths & Quality Gates:** Strict top-down layering (`tests/` → `main/` → `core/`), the `RequestManager` Singleton (centralizing client caching, auth strategies, and `durationMs` timing interceptors), strict Zod/Ajv contract schemas, `expect.soft()` multi-field assertions, fail-fast execution (`--bail=1` and E2E flow guards), and automated reporting (`Vitest HTML/JUnit/JSON` + `LogReporter`) established fast, deterministic feedback loops. Lifting `core/` unit test coverage from `39.5%` (Lab 05) to `81.93%` (Lab 06) and **98.75% lines** (`192/192` passing in `2.04 s`, Lab 07) ensures framework regressions are caught offline before touching live Notion quotas.
- **Cross-Cutting SUT Findings (Notion API `2025-09-03`):** Consolidating evidence across all 5 team members exposed systemic patterns in Notion's live API rather than isolated quirks: permissive out-of-bounds pagination clamping (`page_size=0/101` returning `200 OK` across `Users`, `Blocks`, and `Search`), optimistic concurrency collisions (`409 conflict_error` preceding `429` under concurrent writes on `Pages` and `Blocks`), inconsistent OAuth gateway validation (accepting empty tokens and omitted `Notion-Version` on `/revoke` and `/introspect`), and a strict **~3 req/s per-integration-token time window** empirically confirmed both in Lab 06 parallel benchmarks and Lab 07 Postman load/stress tests (`2.98–3.00 req/s` effective ceiling even up to `200 VUs`) and Local vs. Cloud comparisons.
- **Future Engineering Roadmap:** To make the framework production-ready for continuous high-frequency execution, three targeted improvements remain: (1) centralizing `429`/`529` `Retry-After` backoff inside `core/api/RequestManager.ts` instead of per-module `350 ms` throttles so parallel runs never flake; (2) provisioning all optional CI repository secrets (`RESTRICTED_TOKEN`, `NOTION_TOKEN_READ_ONLY`, `NOTION_UNSHARED_PAGE_ID`) in `.github/workflows/ci.yml` to eliminate conditional skips; and (3) automating schema drift detection against Notion's versioned API reference alongside scheduled Vitest latency regression checks (`users.performance.test.ts`, `blocks.performance.test.ts`).

---

### 4.2 Last Improvements to the API Automation Framework

#### Kevin Uruchi Coarite - Pages

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| **Schema checks in the move and stateless suites** | `tests/scenarios/pages/pages.move.test.ts`<br>`tests/scenarios/pages/pages.stateless.test.ts` | Lab 06 feedback (Activity 2) pointed out that these two suites only checked status codes. Every case now validates the body with the Pages JSON schemas. | 4 Happy Path move cases call `expectPageSchema`, 6 Negative move cases and every stateless case call `expectErrorSchema`. |
| **429 retry for the request under test** | `main/api/endpoints/pagesAPI.ts`<br>`tests/scenarios/pages/pages.performance.test.ts` | Lab 06 feedback (Activity 4) noted that the 429 fix was proposed but not applied. `PagesAPI` now enables the `RequestManager` retry (6 retries, `Retry-After`, 20 s cap) for every request, so a rate limit no longer fails a functional case. The performance spec turns it off with `retry429: false` because it measures the 429 itself. | Stateless suite run with a simulated limit of 1 req/s passed 24 of 24 cases (2 skipped by missing optional variables). |
| **Pages dataset with GenAI procedure** | `main/api/resources/data/pages_dataset.json` (new)<br>`main/api/resources/data/pages_dataset.spec.md` (new)<br>`tests/hooks/pages/pagesHooks.ts`<br>`tests/scenarios/pages/pages.stateless.test.ts`<br>`tests/scenarios/pages/pages.post.test.ts` | Lab 04 feedback noted that Pages had no dataset and no GenAI prompt. The invalid IDs, malformed JSON bodies, empty IDs and injection payloads moved from the code to the dataset, and the spec documents the prompt, the review steps and the catalog. | 15 entries in 4 groups. `TC_PAGES_017`, `021`, `044`, `048`, `GET_012`, `GET_020` and `PATCH_019` read their values from `PAGES_DATA` with the same number of cases as before. |
| **Pages API coverage script** | `scripts/pagesCoverage.ts` (new)<br>`package.json` (`coverage:pages`, `coverage:pages:report`) | Lab 06 feedback (Activity 1) noted that the coverage matrix lived in an external sheet. The script reads the Pages test files and builds the endpoint x status code matrix from the code, so the matrix always matches the suites. | 107 tests analyzed, 100 % of the endpoints and 76.9 % of the testable status codes (open gaps are 429 outside GET, 404 in move and 409 in PATCH). Output in `reports/pages-coverage.md`. |
| **Coverage quality gates** | `vitest.config.mts`<br>`scripts/pagesCoverage.ts` | Lab 05 feedback (Activity 4) noted that `SchemaValidator`, `assertions` and `logReporter` had no unit tests. With those tests in place, thresholds now stop any drop. `SchemaValidator` and `assertions` must stay at 100 % and `logReporter` at 95 % (its CLI entry point only runs as a script). The Pages API coverage is checked locally with `npm run coverage:pages:report -- --min=70`, which ends with an error when the testable status code coverage drops below 70 %. | `npm run test:coverage` runs in the CI `quality` job, passes with 204 unit tests and fails when a threshold is not met. |
| **README with setup, scripts and CI pipeline** | `README.md` | Lab 05 feedback (Activity 5) noted that the pipeline was not documented in the README. It now describes the setup, the `.env` variables, the three layers, the npm scripts, the tags, the reports, the datasets, the 429 handling and the CI jobs with their triggers. | `README.md` at the root of the repository. |


#### Karen Ivonne Cruz Alvarez - Blocks

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| **Blocks load collection with isolated Setup/Teardown** | `labs/lab07/postman/karen_cruz/Karen_Blocks_Load_Collection.json`<br>`labs/lab07/postman/karen_cruz/Karen_Blocks_Load_Env.postman_environment.json` | Load-test every Blocks endpoint without sharing ids between virtual users and without leaving data in the workspace. | 5 happy path requests (one per endpoint) executed in 4 profiles. Screenshots in `caps/karen_cruz/`. |
| **Blocks performance spec** | `tests/scenarios/blocks/blocks.performance.test.ts` | Implement the Activity #3 proposal: latency sampling per endpoint with avg/P95 thresholds and 429 handling, inside the existing framework. | `TC_BLK_PERF_001` to `TC_BLK_PERF_006`, report in `reports/blocks-performance.json`. |


#### Sebastián Pereyra - Databases & Search

| Improvement | Files Changed | Reason | Evidence / PR |
|---|---|---|---|
| **Opt-in HTTP performance and rate-limit metrics** | `core/api/RequestManager.ts`<br>`core/api/__tests__/RequestManager.perf.test.ts` | Capture response duration/bytes and 429 retry metadata without changing the default behavior of existing requests. | Unit coverage for opt-in metrics and bounded `Retry-After` handling; PR #38. |
| **Performance summary in log reports** | `core/utils/logReporter.ts`<br>`core/utils/__tests__/logReporter.perf.test.ts` | Turn request logs into latency percentiles, error/429 counts, throughput and average response size for review. | Performance report fields and tests; PR #38. |
| **Databases & Search coverage and test isolation** | `main/api/endpoints/databasesAPI.ts`<br>`tests/hooks/databases/databasesHooks.ts`<br>`tests/scenarios/databases/`<br>`tests/scenarios/search/search.test.ts`<br>`core/utils/__tests__/databasesHooks.tracker.test.ts` | Add direct data-source querying, isolate per-test update state, improve negative/contract coverage and verify tracker cleanup. | Databases/Search suite updates and tracker-isolation coverage; PR #38. |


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
| **Sanitized Users Load Collection & Environment** | `postman/gabrielGuaman/Notion_Users_OAuth_Performance.postman_collection.json`<br>`postman/gabrielGuaman/Notion_Users_OAuth_Performance.postman_environment.json` | Isolate the 3 read-only `GET` Users endpoints (excluding state-mutating and OAuth client-gated endpoints) to measure pure Notion rate-limiting behavior without cross-VU data collisions. | PR `#39`; executed across 4 base profiles plus 200 VU stress verification. Screenshots in `caps/gabrielguaman/load_test_01.png`–`load_test_04.png`, `429_01.png`, and `429_02.png`. |
| **Cross-Team Load Comparison & Payload Size Probing** | `labs/lab07/Lab07_Grupo2.md` (`2.1`, `2.2`, `2.3`) | Benchmark Notion API against Local App, DummyJSON, and monday.com GraphQL while probing response sizes (`KB`) and item counts to separate WAN RTT overhead from payload volume. | PR `#42`; comparative tables, latency-vs.-data breakdown, and Local vs. Cloud analysis documented in Activity #2. |
| **Final Presentation Deck & Visual Assets** | `labs/lab07/caps/gabrielguaman/slides_cover.png`<br>`labs/lab07/Lab07_Grupo2.md` (`4.1`) | Consolidate the dark-mode final presentation covering the 3-layer architecture, design patterns, implementation, course metrics, defects, and live demo. | Final deck published at [Canva](https://canva.link/zvmcv0gndf03d4o) with cover evidence embedded in `4.1.2`. |
| **Core `LogReporter` Unit Tests & Strict Schema Hardening** | `core/utils/__tests__/logReporter.test.ts`<br>`main/api/resources/schemas/usersSchemas.ts`<br>`main/api/resources/schemas/oauthSchemas.ts` | Verify Pino NDJSON log parsing, HTTP latency aggregation, malformed-line resilience, and XSS HTML escaping in `LogReporter`, while strengthening discriminated `person`/`bot` User and OAuth Zod contracts. | Merged on `main` via PR `#34` / `#35`; 7 unit tests (`UNIT_REP_001`–`UNIT_REP_007`) covering `core/utils/logReporter.ts`. |
| **Users & OAuth Chained E2E Flows & Soft Assertions** | `tests/scenarios/users/users.e2e.test.ts`<br>`tests/scenarios/oauth/oauth.e2e.test.ts`<br>`tests/hooks/users/usersHooks.ts`<br>`tests/scenarios/users/users.get.test.ts` | Add flow-level fail-fast guards (`useUsersFlow`, `useOAuthFlow` using `onTestFailed` + `ctx.skip()`) and multi-field `expect.soft()` validation (`assertUserContractSoft`) so one mismatch does not hide remaining contract violations. | Merged on `main` via PR `#34` / `#35`; implemented `TC_USERS_E2E_001`, `TC_OAUTH_E2E_001`, and `TC_USERS_GET_016`. |
| **Users sequential performance spec** | `tests/scenarios/users/users.performance.test.ts` | Implement the Activity #3 proposal for the read-only Users endpoints with sequential latency sampling, `avg`/`P95` SLA thresholds, and `429 Retry-After` handling inside the existing framework. | `TC_USR_PERF_001` to `TC_USR_PERF_003` (`3/3 passed` in `21.99 s`), report exported to `reports/users-performance.json`, screenshot in `caps/gabrielguaman/perf_users_vitest.png`. |


<div style="page-break-after: always;"></div>

## Activity #5

1. Hold a retrospective meeting among all the teams.
2. Include feedback on the work of your teammates.

---

### 5.1 Retrospective Meeting

| Item | Detail |
|---|---|
| Date | [13/12/2026] |
| Participants | Karen Ivonne Cruz Alvarez, Gabriel Marcos Guaman Ortuño, Valentina Molina Bustillos, Sebastián Pereyra, Kevin Uruchi |
| Format | Virtual evening call, open round where each member answered "What went well", "What could be improved" and proposed action items |

#### 5.1.1 What Went Well

**Karen Ivonne Cruz Alvarez**
- Covered all 5 `Blocks` endpoints with 67 test cases, including 4 E2E flows.
- Flagging ambiguous documentation behaviors early avoided wrong assumptions.
- The team answered questions quickly whenever I got stuck.
- The shared test-case format made my module easy to review.
- We laughed a lot, which kept the stress low.

**Gabriel Marcos Guaman Ortuño**
- My `GabrielGuamanTests.md` worked well as a template for everyone.
- Exploring `Users` and `OAuth` first helped the team understand the API.
- Communication was open and nobody was afraid to ask for help.
- We delivered every deadline despite the pressure.
- The team atmosphere was friendly and relaxed.

**Valentina Molina Bustillos**
- The `Data sources` spec was finished on time and with clear acceptance criteria.
- Having Gabriel's template saved us a lot of formatting doubts.
- Everyone gave useful feedback on each other's work.
- Humor kept long working sessions enjoyable.
- We trusted each other to deliver our own modules.

**Sebastián Pereyra**
- `Databases` and `Search` were well covered and documented.
- Dividing the work by module avoided overlaps and conflicts.
- The group chat kept us in sync all the time.
- We handled the workload calmly, even close to deadlines.
- Good teamwork: everyone took their part seriously.

**Kevin Uruchi**
- The `Pages` spec was completed with consistent structure and naming.
- Modules were well distributed and every member owned theirs.
- Quick decisions in calls kept us moving.
- There was no tension in the team, only good vibes.
- We always met the delivery dates.

![Retrospective board](caps/retrospective/retrospective_1.png)
---

#### 5.1.2 What Could Be Improved

**Karen Ivonne Cruz Alvarez**
- Organize the lab template earlier instead of at the last minute.
- Resolve documentation ambiguities sooner, not after the first run.
- Avoid last-day crunches on the E2E flows.
- Schedule meetings at better hours than late at night.
- Review each other's cases before the final delivery.

**Gabriel Marcos Guaman Ortuño**
- Share the template on day one so everyone follows one format from the start.
- Set internal deadlines before the official one.
- Agree on naming conventions earlier.
- Time sometimes beat us; plan the work with more buffer.
- Fewer late-night meetings, which reduce focus.

**Valentina Molina Bustillos**
- Start the lab earlier to avoid rushing the final hours.
- Define the document structure before writing, not after.
- Do a peer review round before submitting.
- Keep a shared checklist of pending items.
- Pick meeting times when everyone is rested.

**Sebastián Pereyra**
- Prepare the report template ahead of time.
- Divide the activities with clear internal due dates.
- Keep a single place to track progress and open questions.
- Avoid leaving final integration to the last day.
- Move meetings earlier in the day.

**Kevin Uruchi**
- Align on test-case conventions before starting.
- Budget more time for review and consistency checks.
- Write down decisions made in calls so nothing is forgotten.
- Reduce the night-time meetings, since they made us tired.
- Start the shared document earlier to merge everything calmly.

![Retrospective board](caps/retrospective/retrospective_2.png)
---

#### 5.1.3 Action Items

| Action | Owner | Notes |
|---|---|---|
| Prepare and share the lab template on the day the lab is released | Gabriel Marcos Guaman Ortuño | Reuse the structure of `GabrielGuamanTests.md` as the base |
| Set internal deadlines 1 day before the official delivery | Kevin Uruchi | Leaves time for integration and final review |
| Run a peer review round of all test-case files before submitting | Valentina Molina Bustillos | Each member reviews one other module |
| Clarify ambiguous API behaviors early and log them in a shared list | Karen Ivonne Cruz Alvarez | Avoids fixing assumptions only after the first Postman run |
| Keep a shared progress checklist for pending items per member | Sebastián Pereyra | Visible to everyone; updated after each call |
| Schedule team meetings earlier in the day when possible | All | Keep night calls only for urgent matters |

![Retrospective board](caps/retrospective/retrospective_3.png)
---

### 5.2 Feedback for Teammates

| From | To | Feedback |
|---|---|---|
| Gabriel Marcos Guaman Ortuño | Kevin Uruchi Coarite | **What went well**<br>Kevin designed the three-layer architecture (`core/`, `main/`, `tests/`) that the whole team used, and the Pages module was one of the most complete suites of the framework, with happy path, negative, boundary and E2E cases, soft checks and JSON schemas for every endpoint. He kept the Postman collection `Notion API - Pages` aligned with the Vitest code, so both tools describe the same tests. In Lab 07 he covered every part of his module, from the four load profiles and the `429` evidence to the performance spec `TC_PAGES_PERF_001` to `007`, and he also documented the `429` analysis and the comparison with the other team for the whole group.<br><br>**What didn't go well**<br>Some feedback items of the Pages module were carried over between labs. The dataset and GenAI procedure were missing in Lab 04, the coverage matrix stayed in an external sheet in Lab 06, and the `429` retry was proposed in Lab 06 but applied only in Lab 07. In Lab 04 the suite was also delivered outside `main` and 15 tests failed because of stale expectations. The Postman collection had more cases than the code at some point and had to be reduced.<br><br>**Needs rework**<br>The `429` retry now lives in `PagesAPI`. It would be better to move it to `RequestManager` as the default for every module and remove the fixed `350 ms` waits of the Pages hooks. The Pages suite is large, so its long helper file (`pagesHooks.ts`) could be split into smaller files by endpoint.<br><br>**What should we do differently**<br>Close each feedback item in the same lab where it is received, merge the Pages changes into `main` earlier in the week, and run the move cases that depend on Notion rules (descendant and trashed pages) against the real workspace before each delivery. |
| Valentina Molina | Karen Ivonne Cruz Alvarez | **What went well**<br>Karen built the `Blocks` suite with great rigor: all 72 Lab 01 cases implemented as 81 requests, each checked in several layers (status, `Content-Type`, SLA, error contract and data integrity with a follow-up `GET`). Her shared helper prelude, with sandbox creation and automatic cleanup, made every case independent. She also set up ESLint v9, Prettier and the full GitHub Actions pipeline (quality, smoke, regression, nightly run, artifacts and an issue on failure), which the whole team relied on. In Lab 06 she added the Blocks coverage script, strict schemas, soft assertions, the `DataFactory` unit tests (100% coverage) and 144 unit tests in total.<br><br>**What didn't go well**<br>Several deliverables stayed pending for live execution: in Lab 05 the live-run figures and the three consecutive pipeline runs, and in Lab 06 the new Blocks tests, the parallel runs and the module results table. Screenshots were also still to be captured near the deadline. In Lab 03, 7 of the 81 Blocks tests failed, partly because of Notion API contract discrepancies.<br><br>**Needs rework**<br>The fixed `350 ms` throttling in `blocksHooks.ts` should be replaced by a shared `429` retry in `RequestManager`. The Blocks catalog and coverage script should be re-run against the live workspace to confirm the numbers.<br><br>**What should we do differently**<br>Request and configure the real Notion secrets at the start of each lab, so the live runs and screenshots are done in parallel with the code and not left for the last day. |
| Karen Cruz | Sebastián Pereyra | **What went well**<br>Sebastián delivered a very consistent `Databases` and `Search` module: Postman collection with `13/13` passing, then Vitest suites, the `DatabasesAPI` and `SearchAPI` classes, hooks with automatic cleanup and the `DataFactory` utility. He documented real Notion defects (DEF-DB-01 to 03) and wrote the library review and the group reflection in Lab 03. In Lab 05 he automated all 15 invalid-ID cases from a CSV and added unit tests for the logger. In Lab 06 his coverage analyzer, strict schemas, fail-fast evidence (`9.02s` to `1.71s`) and parallel runs (`61.39s` to `33.35s`, `58/58` passed) were some of the clearest results of the group.<br><br>**What didn't go well**<br>In Lab 04 his contribution was smaller than the rest of the team (9 Databases and 6 Search tests), and in Lab 05 the live Notion runs stayed pending because the `.env` credentials were missing. `TC_DB_E2E_003` is skipped when `NOTION_TOKEN_READ_ONLY` is not available.<br><br>**Needs rework**<br>The read-only token should be configured in CI so the skipped E2E case runs in every pipeline. The `Search` tests that depend on eventual consistency could use a shared polling helper instead of per-test waits.<br><br>**What should we do differently**<br>Share the credentials with the team on day one, take a bigger part of the shared framework work early, and review the Databases tests with another member before delivery. |
| Sebastian Pereyra | Valentina Molina Bustillos | **What went well**<br>Valentina implemented the Singleton `RequestManager` with its UML diagram, the base of the framework that every module uses. She refactored Data Sources, Comments and File Uploads into the three layers, reached `30/30` in Newman in Lab 03 and wrote the Git workflow proposal with visual guides. In Lab 06 she rewrote the three modules with Zod schemas, function-based hooks, `withRetry` for `429`, 56 scenarios across 18 files and multipart upload support. Her `SchemaValidator` and `RequestManager` unit tests reached 100% coverage, and she got the CI back to green.<br><br>**What didn't go well**<br>Her row of the Lab 05 participation table stayed empty (`TODO`) when the document was reviewed, so her work was not visible in that report. Two checks remain pending in Lab 06: `multi_part` uploads, which are blocked by the free plan, and the `assigned` status check.<br><br>**Needs rework**<br>The ESLint exclusions for `RequestManager`, `dataSourcesAPI` and `logger` should be reviewed again and reduced when possible. The multipart cases need an alternative (a mock or a paid workspace) so they are not left unverified.<br><br>**What should we do differently**<br>Fill in the participation table while working and not at the end, and tell the team early when a plan limitation blocks a case, so we can find a solution together. |
| Kevin Uruchi Coarite | Gabriel Marcos Guaman Ortuño | **What went well**<br>Gabriel took Users & OAuth from Postman and Newman to Vitest with Zod contracts, GenAI datasets, chained E2E flows and soft assertions, and his contributions to the shared core helped every module. The Pino logger and the `LogReporter` gave the team structured logs and an HTML report of errors, latency and `429` responses, which was used in the CI artifacts and in the load analysis. In Lab 07 he isolated the read-only Users endpoints in a clean Postman collection, ran the four load profiles plus a 200 VU stress run, and added the Users performance spec (`TC_USR_PERF_001` to `003`). He also led the cross-team comparison with payload size probes and consolidated the final presentation documents (`4.1`), which gave the group one clear view of the whole course.<br><br>**What didn't go well**<br>Some live runs and screenshots of Users & OAuth reached `main` close to the deadline, so the documentation described work that was still under review for a short time. The OAuth cases depend on single-use authorization codes and manual tokens, so several conditional tests were skipped in CI when those values were missing.<br><br>**Needs rework**<br>The load tests of Users cover only the three read-only endpoints, so the OAuth endpoints still have no performance data. The OAuth credentials could be refreshed automatically in a setup step, so the conditional cases run in every pipeline instead of being skipped.<br><br>**What should we do differently**<br>Configure every OAuth secret and optional token in CI from the start, open smaller pull requests earlier in the week, and keep the long documentation sections shorter so the main results are easier to find. |

---

<div style="page-break-after: always;"></div>

## Team Participation

| Team Member | Lab 07 Contributions & Implemented Scope | Section / Item Worked On | Additional Comments & Status |
|---|---|---|---|
| **Gabriel Marcos Guaman Ortuño** | Created sanitized Postman performance collection and environment (`postman/gabrielGuaman/`) covering the 3 read-only `Users` endpoints (`Users & OAuth` scope, excluding state-mutating/OAuth-client-gated endpoints). Executed and analyzed all 4 load profiles (`Fixed`, `Ramp-up`, `Spike`, `Peak`) plus a `200 VU` high-load stress verification, documenting Notion's ~3 req/s per-token rate limit convergence, burst window behavior, per-endpoint latency stability, and `429` evidence/mitigation (`1.2.3`). Completed Activity #2 (`2.1`, `2.2`, `2.3`): cross-team load-test comparison (Notion API vs. Local App, DummyJSON, and Monday.com GraphQL), read-only HTTP payload-size probes (`KB` and item counts), latency-vs.-data analysis, and Local vs. Cloud architectural comparison. Implemented and live-verified the sequential latency performance spec for `Users` (`tests/scenarios/users/users.performance.test.ts`, `TC_USR_PERF_001`–`003`, `perf_users_vitest.png`, `3.2.3`). Consolidated the complete Final Presentation Documents section (`4.1.1`–`4.1.5`: presentation outline, verified visual evidence inventory, Labs 01–07 course metrics, cross-module defect report, and technical discussion), recorded final framework improvements (`4.2`), and completed team retrospective feedback (`5.2`). | Activity 1.1 (`1.1.2`), Activity 1.2 (`1.2.3`), Activity 2 (`2.1`, `2.2`, `2.3`), Activity 3 (`3.2.3`), Activity 4 (`4.1`, `4.2`), Activity 5 (`5.2`) | All assigned Lab 07 sections complete; all evidence screenshots (`load_test_01..04.png`, `429_01..02.png`, `perf_users_vitest.png`, `slides_cover.png`) uploaded to `labs/lab07/caps/gabrielguaman/`. |
| **Valentina Molina Bustillos** | Execution and analysis of Postman load tests (Fixed, Ramp-up, Spike, Peak) for Data Sources, Comments & File Uploads. Documented the HTTP 429 rate limit behavior, response times, and the impact of shared environment variables causing 404s. Implemented final framework improvements: added new E2E flows for state transitions (`CMT-E2E-002`, `FU-E2E-002`, `DS-E2E-002`), replaced hard checks with `expect.soft()` for better failure visibility, and achieved 100% test coverage on `assertions.ts` and `SchemaValidator.ts`. | Activities 1.1, 1.2.3, 4.2 (Data Sources / Comments / File Uploads scope) | All local tests passing (153 unit tests, 59 scenarios). Postman collection and coverage screenshots uploaded to `labs/lab07/`. |
| **Karen Ivonne Cruz Alvarez** | Built the Postman load collection and environment for the Blocks module (5 endpoints, Setup/Teardown isolated per iteration) and executed the four load profiles (Fixed, Ramp-up, Spike, Peak). Documented the response times, the HTTP 429 behavior and the two `400` errors. Added the Blocks performance spec `blocks.performance.test.ts` (`TC_BLK_PERF_001` to `006`). | Activities 1.1, 1.2.3, 2.2, 3.2.3, 4.2 (Blocks scope) | Load tests executed and documented. Screenshots in `caps/karen_cruz/`. |
| **Sebastián Pereyra** | Added direct data-source query support, improved database/search test isolation and coverage, and implemented opt-in request timing/response-size/429 retry metrics plus performance summaries in `logReporter`. Ran and documented four Postman profiles for Databases & Search, including HTTP 429 evidence on Fixed run #22. | Activities 1.1, 1.2.3, 2.2, 3.2.3, 4.2 (Databases & Search and shared framework metrics) | PR #38; screenshots in `labs/lab07/caps/sebastian/` (`load_test_01..04.png`, `load_test_01_errors.png`, `429_01.png`). Fixed run #22 (`5.57 req/s`) triggered `429` (`8.41%` test failures); `Retry-After` is not exposed in Postman Performance UI. |
| **Kevin Uruchi** | Synchronized the Postman collection `Notion API - Pages` with the Vitest suite (61 code cases plus E2E flows, `postman/kevin_uruchi/Notion_API_Pages.postman_collection.json`) and executed the four load profiles (`Fixed`, `Ramp-up`, `Spike`, `Peak`) on the five Pages endpoints, documenting response times and the `429` evidence. Documented for the whole group the applications that return `429` and the cause of the error (`1.2.1`, `1.2.2`). Reviewed and completed the cross-team comparison with Group 3 (monday.com GraphQL), restructuring `2.1` into the summary by application, Group 2 by module, monday.com by module and the reference baselines, adding the Pages analysis of response time vs amount of data (`2.2`) and the comparability notes of `2.3.2`. Implemented the Pages performance spec `tests/scenarios/pages/pages.performance.test.ts` (`TC_PAGES_PERF_001` to `007`) with the script `test:perf:pages`. Implemented the last framework improvements from the Lab 04 to Lab 06 feedback (schema checks in the move and stateless suites, `429` retry in `PagesAPI`, Pages dataset with its GenAI spec, `scripts/pagesCoverage.ts`, coverage thresholds for `SchemaValidator`, `assertions` and `logReporter`, and the project `README.md`), and wrote the team feedback of `5.2`. | Activity 1.1 (`1.1.2`), Activity 1.2 (`1.2.1`, `1.2.2`, `1.2.3`), Activity 2 (`2.1`, `2.2`, `2.3.2`), Activity 3 (`3.2.3`), Activity 4 (`4.2`), Activity 5 (`5.2`) | All assigned sections complete. Performance spec run against the real Notion workspace with 6 passed and 1 skipped. Screenshots in `caps/kevin_uruchi/` (`load_test_01..04.png`, `429_01..02.png`, `act3_performance.png`). |

