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
| Fixed (low) | | | | | | | | | | |
| Ramp-up (medium) | | | | | | | | | | |
| Spike (high) | | | | | | | | | | |
| Peak | | | | | | | | | | |

Endpoints included in the collection

- `METHOD /v1/...`

Observations

- _TODO_

![Load test - kevin](caps/kevin/load_test_01.png)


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
| Fixed (low) | | | | | | | | | | |
| Ramp-up (medium) | | | | | | | | | | |
| Spike (high) | | | | | | | | | | |
| Peak | | | | | | | | | | |

Endpoints included in the collection

- `METHOD /v1/...`

Observations

- _TODO_

![Load test - valentina](caps/valentina/load_test_01.png)


#### Gabriel Marcos Guaman Ortuño - Users & OAuth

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

![Load test - gabrielguaman](caps/gabrielguaman/load_test_01.png)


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
| | | | |

_TODO_

![429 evidence - kevin](caps/kevin/429_01.png)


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
| | | | |

_TODO_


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
| **Gabriel Marcos Guaman Ortuño** | | | |
| **Valentina Molina Bustillos** | | | |
| **Karen Ivonne Cruz Alvarez** | | | |
| **Sebastián Pereyra** | | | |
| **Kevin Uruchi** | | | |
