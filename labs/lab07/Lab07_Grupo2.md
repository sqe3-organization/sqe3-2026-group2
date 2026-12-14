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

The main comparison is between the two applications under test, the **Notion API** (Group 2) and the **monday.com GraphQL API** (Other Team). Both are cloud SaaS work-management platforms reached over the internet. The Other Team also ran a **local application** and the **DummyJSON** public API as reference baselines, which are used for the local vs cloud comparison of section 2.3.

#### 2.1.1 Summary by Application

| Application | Role | Hosting | VUs | Avg (ms) | P95 (ms) | Error Rate | Max Throughput (req/s) | Rate-Limit Model |
|---|---|---|---:|---:|---:|---:|---:|---|
| **Notion API** | **Application under test (Group 2)** | **Cloud** | **3–5** | **353–498** | **426–1,016** | **0–66.03 %** | **7.48** | **~3 req/s per integration token** |
| **monday.com GraphQL** | **Application under test (Other Team)** | **Cloud** | **1–20** | **150–488** | **205–812** | **0–98.00 %** | **53.00** | **Complexity budget per minute** |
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

_TODO_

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
| DEF-DB-001 | Databases & Search | `2025-09-03` breaking contract changes: `POST /databases/:id/query` returns `400` (moved to `/data_sources/:id/query`), `POST /search` rejects `database` filter in favor of `data_source`, and `DatabaseObject` replaces `properties` with `data_sources` | High | High | Resolved (tests & API client adapted) | Lab 05 |
| DEF-DB-002 | Databases & Search | Undocumented/strict payload rules: `POST /databases` rejects `cover` when `is_inline: true` (`400 validation_error`) and empty `title: []` normalizes to `"New database"` | Medium | Medium | Resolved (tests & schemas aligned) | Lab 06 |
| DEF-DB-003 | Databases & Search | Sustained traffic above `~3 req/s` triggers HTTP `429 rate_limited` (Fixed run #22 at `5.57 req/s`: `11/66` Search, `10/64` Create DB); `403` in `databases_api_catalog.json` is not reproducible on read endpoints with `NOTION_TOKEN_READ_ONLY` | Medium | Medium | Mitigated (`Retry-After` opt-in handler & catalog annotated) | Lab 07 |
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
| **Gabriel Marcos Guaman Ortuño** | Created sanitized Postman performance collection and environment (`postman/gabrielGuaman/`) covering the 3 read-only `Users` endpoints (`Users & OAuth` scope, excluding state-mutating/OAuth-client-gated endpoints). Executed and analyzed all 4 load profiles (`Fixed`, `Ramp-up`, `Spike`, `Peak`), documenting Notion's ~3 req/s per-token rate limit convergence, burst window behavior, and per-endpoint latency stability. Completed Activity #2 (`2.1`, `2.2`, `2.3`): cross-team load-test comparison (Notion API vs. Local App, DummyJSON, and Monday.com GraphQL), read-only HTTP payload-size probes (`KB` and item counts) and latency-vs.-data analysis, and Local vs. Cloud architectural comparison. | Activity 1.1 (`1.1.2` Users & OAuth scope), Activity 2 (`2.1`, `2.2`, `2.3`) | Activities 1.1 and 2 complete; screenshots uploaded to `labs/lab07/caps/gabrielguaman/`. Remaining Lab 07 activities pending team coordination. |
| **Valentina Molina Bustillos** | Execution and analysis of Postman load tests (Fixed, Ramp-up, Spike, Peak) for Data Sources, Comments & File Uploads. Documented the HTTP 429 rate limit behavior, response times, and the impact of shared environment variables causing 404s. Implemented final framework improvements: added new E2E flows for state transitions (`CMT-E2E-002`, `FU-E2E-002`, `DS-E2E-002`), replaced hard checks with `expect.soft()` for better failure visibility, and achieved 100% test coverage on `assertions.ts` and `SchemaValidator.ts`. | Activities 1.1, 1.2.3, 4.2 (Data Sources / Comments / File Uploads scope) | All local tests passing (153 unit tests, 59 scenarios). Postman collection and coverage screenshots uploaded to `labs/lab07/`. |
| **Karen Ivonne Cruz Alvarez** | Built the Postman load collection and environment for the Blocks module (5 endpoints, Setup/Teardown isolated per iteration) and executed the four load profiles (Fixed, Ramp-up, Spike, Peak). Documented the response times, the HTTP 429 behavior and the two `400` errors. Added the Blocks performance spec `blocks.performance.test.ts` (`TC_BLK_PERF_001` to `006`). | Activities 1.1, 1.2.3, 2.2, 3.2.3, 4.2 (Blocks scope) | Load tests executed and documented. Screenshots in `caps/karen_cruz/`. |
| **Sebastián Pereyra** | Added direct data-source query support, improved database/search test isolation and coverage, and implemented opt-in request timing/response-size/429 retry metrics plus performance summaries in `logReporter`. Ran and documented four Postman profiles for Databases & Search, including HTTP 429 evidence on Fixed run #22. | Activities 1.1, 1.2.3, 2.2, 3.2.3, 4.2 (Databases & Search and shared framework metrics) | PR #38; screenshots in `labs/lab07/caps/sebastian/` (`load_test_01..04.png`, `load_test_01_errors.png`, `429_01.png`). Fixed run #22 (`5.57 req/s`) triggered `429` (`8.41%` test failures); `Retry-After` is not exposed in Postman Performance UI. |
| **Kevin Uruchi** | | | |

