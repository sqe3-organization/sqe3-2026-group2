// tests/hooks/databases/databasesHooks.ts
import fs from 'fs';
import path from 'path';
import { expect } from 'vitest';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { DataFactory } from '../../../core/utils/dataFactory';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { SearchAPI } from '../../../main/api/endpoints/searchAPI';
import {
  DatabaseObjectSchema,
  NotionErrorSchema,
  UUIDv4Regex,
} from '../../../main/api/resources/schemas/databasesSchemas';
import {
  DocumentedDatabaseErrorStatus,
  notionDatabaseErrorSchemaFor,
  StrictDatabaseObjectSchema,
  StrictDatabaseQueryListSchema,
  StrictSearchListSchema,
} from '../../../main/api/resources/schemas/databasesStrictSchemas';

export const DATABASES_THROTTLE_MS = 350;
export const DATABASES_SLA_MS = 10_000;
export const DEFAULT_DATABASE_COVER_URL =
  process.env.NOTION_TEST_COVER_URL || 'https://images.unsplash.com/photo-1551288049-bebda4e38f71';
export const UPDATED_DATABASE_COVER_URL =
  process.env.NOTION_TEST_UPDATED_COVER_URL ||
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe';

export interface SearchPollingConfig {
  timeoutMs: number;
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

function parsePositiveIntEnv(key: string, fallback: number): number {
  const raw = (process.env[key] ?? '').trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function resolveSearchPollingConfig(): SearchPollingConfig {
  return {
    timeoutMs: parsePositiveIntEnv('SEARCH_INDEX_TIMEOUT_MS', 90_000),
    maxAttempts: parsePositiveIntEnv('SEARCH_POLL_MAX_ATTEMPTS', 10),
    baseDelayMs: parsePositiveIntEnv('SEARCH_POLL_BASE_MS', 1_500),
    maxDelayMs: parsePositiveIntEnv('SEARCH_POLL_MAX_DELAY_MS', 6_000),
  };
}

export interface DatabaseTracker {
  ids: string[];
  track(databaseId: string): void;
  untrack(databaseId: string): void;
  archiveAll(): Promise<void>;
}

const PLACEHOLDER_IDS = new Set([
  '',
  'YOUR_SHARED_PARENT_PAGE_UUID',
  'your_notion_page_id_here',
  'tu_database_id_aqui',
]);

const databasesAPI = new DatabasesAPI();

/**
 * Creates a suite-scoped tracker for created database IDs so cleanup stays isolated per suite.
 */
export function createDatabaseTracker(): DatabaseTracker {
  const ids: string[] = [];

  return {
    ids,
    track(databaseId: string): void {
      if (databaseId && !ids.includes(databaseId)) {
        ids.push(databaseId);
      }
    },
    untrack(databaseId: string): void {
      const idx = ids.indexOf(databaseId);
      if (idx !== -1) {
        ids.splice(idx, 1);
      }
    },
    async archiveAll(): Promise<void> {
      await archiveCreatedDatabases(ids);
    },
  };
}

/** @deprecated Prefer createDatabaseTracker() for suite-scoped isolation. */
export const createdDatabaseIds: string[] = [];

export interface InvalidDatabaseIdCase {
  id: number;
  test_case_id: string;
  category:
    | 'invalid_format'
    | 'nonexistent_uuid'
    | 'injection_attempt'
    | 'special_characters'
    | 'boundary_value';
  input_value: string;
  expected_status_code: number;
  description: string;
}

export interface CreateDatabaseFixtureOptions {
  title?: string;
  isInline?: boolean;
  iconEmoji?: string;
  coverUrl?: string;
  properties?: Record<string, unknown>;
}

export interface DatabaseFixtureResult {
  id: string;
  title: string;
  data: Record<string, unknown>;
  response: TimedAxiosResponse;
}

export interface ExpectedDatabaseIntegrity {
  id?: string;
  parentPageId?: string;
  title?: string;
  description?: string;
  archived?: boolean;
  inTrash?: boolean;
  isInline?: boolean;
  iconEmoji?: string;
  coverUrl?: string;
}

/**
 * Enforces Notion API's ~3 req/s rate limit between consecutive requests.
 */
export async function throttleDatabasesRequest(delayMs = DATABASES_THROTTLE_MS): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
}

/**
 * Normalizes canonical 36-char and compact 32-char UUIDs for comparison.
 */
export function normalizeUuid(id: string): string {
  return id.replace(/-/g, '').toLowerCase();
}

/**
 * Extracts concatenated plain text from a Notion rich_text array.
 */
export function extractRichTextPlain(richText: unknown): string {
  if (!Array.isArray(richText)) {
    return '';
  }

  return richText
    .map((item) => {
      if (typeof item !== 'object' || item === null) {
        return '';
      }
      const record = item as Record<string, unknown>;
      if (typeof record.plain_text === 'string') {
        return record.plain_text;
      }
      const textObj = record.text as Record<string, unknown> | undefined;
      return typeof textObj?.content === 'string' ? textObj.content : '';
    })
    .join('');
}

/**
 * Resolves the parent page UUID from supported env vars, falling back to SearchAPI when unset.
 */
export async function resolveParentPageId(): Promise<string> {
  const candidates = [
    process.env.NOTION_ROOT_PAGE_ID,
    process.env.PARENT_PAGE_ID,
    process.env.NOTION_PAGE_ID,
    process.env.NOTION_TEST_PAGE_ID,
  ];

  for (const raw of candidates) {
    const candidate = (raw ?? '').trim();
    if (candidate && !PLACEHOLDER_IDS.has(candidate)) {
      if (!UUIDv4Regex.test(candidate) && !/^[0-9a-f]{32}$/i.test(candidate)) {
        throw new Error(`[DatabasesHooks] Invalid parent page UUID in env: "${candidate}"`);
      }
      Logger.debug(`[DatabasesHooks] Resolved parentPageId from environment: ${candidate}`);
      return candidate;
    }
  }

  Logger.info('[DatabasesHooks] Parent page env var unset; discovering page via SearchAPI');
  const searchAPI = new SearchAPI();
  const res = await searchAPI.search({
    filter: { value: 'page', property: 'object' },
    page_size: 1,
  });

  const results = (res.data as Record<string, unknown>)?.results;
  if (res.status !== 200 || !Array.isArray(results) || results.length === 0) {
    throw new Error(
      `[DatabasesHooks] Unable to resolve parentPageId via SearchAPI (status ${res.status}). Set NOTION_ROOT_PAGE_ID or PARENT_PAGE_ID in .env.`
    );
  }

  const firstPage = results[0] as Record<string, unknown>;
  const discoveredId = String(firstPage.id ?? '');
  if (!UUIDv4Regex.test(discoveredId)) {
    throw new Error(`[DatabasesHooks] Discovered page ID is not a valid UUIDv4: "${discoveredId}"`);
  }

  Logger.info(`[DatabasesHooks] Discovered parentPageId via SearchAPI: ${discoveredId}`);
  return discoveredId;
}

/**
 * Creates a tracked database fixture inside the given parent page.
 */
export async function createDatabaseFixture(
  parentPageId: string,
  options: CreateDatabaseFixtureOptions = {},
  tracker?: DatabaseTracker
): Promise<DatabaseFixtureResult> {
  const title = options.title ?? DataFactory.title('Test DB');
  const properties = options.properties ?? { Name: { title: {} } };

  const body: Record<string, unknown> = {
    parent: { type: 'page_id', page_id: parentPageId },
    title: [{ type: 'text', text: { content: title } }],
    initial_data_source: { properties },
  };

  if (options.isInline !== undefined) {
    body.is_inline = options.isInline;
  }
  if (options.iconEmoji) {
    body.icon = { type: 'emoji', emoji: options.iconEmoji };
  }
  if (options.coverUrl) {
    body.cover = { type: 'external', external: { url: options.coverUrl } };
  }

  const response = await databasesAPI.createDatabase(body);
  if (response.status !== 200) {
    Logger.error('[DatabasesHooks] Failed to create test database in precondition', {
      status: response.status,
      body: response.data,
    });
    throw new Error(`createDatabaseFixture precondition failed with status ${response.status}`);
  }

  const data = response.data as Record<string, unknown>;
  const databaseId = String(data.id);
  if (tracker) {
    tracker.track(databaseId);
  } else {
    createdDatabaseIds.push(databaseId);
  }
  Logger.info(`[DatabasesHooks] Created test database: ${databaseId}`);

  return { id: databaseId, title, data, response };
}

/**
 * Creates a minimal inline database inside the given parent page and returns its ID.
 */
export async function createTestDatabase(
  parentPageId: string,
  tracker?: DatabaseTracker
): Promise<string> {
  const fixture = await createDatabaseFixture(parentPageId, {}, tracker);
  return fixture.id;
}

/**
 * Removes a database ID from cleanup tracking once a test has already trashed it.
 */
export function untrackDatabaseId(databaseId: string): void {
  const idx = createdDatabaseIds.indexOf(databaseId);
  if (idx !== -1) {
    createdDatabaseIds.splice(idx, 1);
  }
}

/**
 * Resolves an optional capability-restricted Notion token for 403 E2E scenarios.
 */
export function resolveRestrictedNotionToken(
  preferredEnvKeys: string[] = [
    'NOTION_TOKEN_READ_ONLY',
    'NOTION_TOKEN_INSERT_ONLY',
    'RESTRICTED_TOKEN',
  ]
): string | undefined {
  for (const key of preferredEnvKeys) {
    const val = (process.env[key] ?? '').trim();
    if (
      val &&
      !val.startsWith('ntn_YOUR_') &&
      !val.includes('YOUR_') &&
      !val.includes('your_') &&
      !val.includes('tu_')
    ) {
      return val;
    }
  }
  return undefined;
}

/**
 * Archives all databases tracked during the suite to clean up the Notion workspace.
 */
export async function archiveCreatedDatabases(
  targetIds: string[] = createdDatabaseIds
): Promise<void> {
  for (const dbId of targetIds) {
    try {
      await throttleDatabasesRequest();
      const res = await databasesAPI.updateDatabase(dbId, { in_trash: true });
      if (res.status === 200) {
        Logger.info(`[DatabasesHooks] Archived database: ${dbId}`);
      } else {
        Logger.warn(`[DatabasesHooks] Teardown archive returned HTTP ${res.status} for ${dbId}`);
      }
    } catch (err) {
      Logger.warn(`[DatabasesHooks] Could not archive database ${dbId}`, err);
    }
  }
  targetIds.length = 0;
}

/**
 * Verifies common HTTP JSON headers, traceability headers, and latency SLA.
 */
export function assertDatabaseCommonHeadersAndSla(
  response: TimedAxiosResponse,
  maxSlaMs = DATABASES_SLA_MS
): void {
  const headers = response.headers as Record<string, unknown>;
  const contentType = String(headers['content-type'] ?? '');
  expect(contentType.toLowerCase()).toContain('application/json');

  const bodyRecord = response.data as Record<string, unknown> | undefined;
  const traceHeader =
    headers['x-notion-request-id'] ||
    headers['x-request-id'] ||
    headers['cf-ray'] ||
    bodyRecord?.request_id;
  expect(Boolean(traceHeader)).toBe(true);

  expect(typeof response.durationMs).toBe('number');
  expect(response.durationMs).toBeLessThan(maxSlaMs);
}

/**
 * Verifies Notion error envelope schema, HTTP status coherence, and expected error code.
 */
export function assertDatabaseErrorContract(
  response: TimedAxiosResponse,
  expectedStatus: number,
  expectedCode?: string
): void {
  expect(response.status).toBe(expectedStatus);
  assertDatabaseCommonHeadersAndSla(response);

  const errorBody = SchemaValidator.assertValid(NotionErrorSchema, response.data);
  expect(errorBody.object).toBe('error');
  expect(errorBody.status).toBe(expectedStatus);
  expect(errorBody.message.trim().length).toBeGreaterThan(0);

  if (expectedCode) {
    expect(errorBody.code).toBe(expectedCode);
  }
}

/**
 * Verifies Notion error envelope against strict per-status documented error codes.
 */
export function assertStrictDatabaseErrorContract(
  response: TimedAxiosResponse,
  expectedStatus: DocumentedDatabaseErrorStatus,
  expectedCode?: string
): void {
  expect(response.status).toBe(expectedStatus);
  assertDatabaseCommonHeadersAndSla(response);

  const errorSchema = notionDatabaseErrorSchemaFor(expectedStatus);
  const errorBody = SchemaValidator.assertValid(errorSchema, response.data);
  if (expectedCode) {
    expect(errorBody.code).toBe(expectedCode);
  }
}

/**
 * Soft-assertion contract validator for Notion Database objects.
 * Preconditions (like HTTP status) should remain hard; independent fields are reported together.
 */
export function assertDatabaseContractSoft(
  rawData: unknown,
  expected: ExpectedDatabaseIntegrity
): void {
  SchemaValidator.assertValidSoft(StrictDatabaseObjectSchema, rawData, 'DatabaseObject');
  if (typeof rawData !== 'object' || rawData === null) {
    return;
  }

  const db = rawData as Record<string, unknown>;
  expect.soft(db.object, 'DatabaseObject.object').toBe('database');

  if (expected.id !== undefined && typeof db.id === 'string') {
    expect.soft(normalizeUuid(db.id), 'DatabaseObject.id').toBe(normalizeUuid(expected.id));
  }
  if (expected.parentPageId !== undefined) {
    const parent = db.parent as Record<string, unknown> | undefined;
    expect.soft(parent?.type, 'DatabaseObject.parent.type').toBe('page_id');
    if (typeof parent?.page_id === 'string') {
      expect
        .soft(normalizeUuid(parent.page_id), 'DatabaseObject.parent.page_id')
        .toBe(normalizeUuid(expected.parentPageId));
    }
  }
  if (expected.title !== undefined) {
    expect.soft(extractRichTextPlain(db.title), 'DatabaseObject.title').toBe(expected.title);
  }
  if (expected.description !== undefined) {
    expect
      .soft(extractRichTextPlain(db.description), 'DatabaseObject.description')
      .toBe(expected.description);
  }
  if (expected.archived !== undefined) {
    expect.soft(db.archived, 'DatabaseObject.archived').toBe(expected.archived);
  }
  if (expected.inTrash !== undefined) {
    expect.soft(db.in_trash, 'DatabaseObject.in_trash').toBe(expected.inTrash);
  }
  if (expected.isInline !== undefined) {
    expect.soft(db.is_inline, 'DatabaseObject.is_inline').toBe(expected.isInline);
  }
  if (expected.iconEmoji !== undefined) {
    expect.soft(db.icon, 'DatabaseObject.icon').toMatchObject({
      type: 'emoji',
      emoji: expected.iconEmoji,
    });
  }
  if (expected.coverUrl !== undefined) {
    expect.soft(db.cover, 'DatabaseObject.cover').toMatchObject({
      type: 'external',
      external: { url: expected.coverUrl },
    });
  }
  expect.soft(Array.isArray(db.data_sources), 'DatabaseObject.data_sources').toBe(true);
}

/**
 * Soft-assertion contract validator for data_sources/:id/query paginated responses.
 */
export function assertDatabaseQueryListContractSoft(
  rawData: unknown,
  expectedCount?: number
): void {
  SchemaValidator.assertValidSoft(StrictDatabaseQueryListSchema, rawData, 'DatabaseQueryList');
  if (typeof rawData !== 'object' || rawData === null) {
    return;
  }
  const list = rawData as Record<string, unknown>;
  expect.soft(list.object, 'DatabaseQueryList.object').toBe('list');
  expect.soft(typeof list.has_more, 'DatabaseQueryList.has_more').toBe('boolean');
  if (expectedCount !== undefined && Array.isArray(list.results)) {
    expect.soft(list.results, 'DatabaseQueryList.results.length').toHaveLength(expectedCount);
  }
}

/**
 * Soft-assertion contract validator for POST /search paginated responses.
 */
export function assertSearchListContractSoft(
  rawData: unknown,
  expectedResultObject?: 'page' | 'data_source' | 'database'
): void {
  SchemaValidator.assertValidSoft(StrictSearchListSchema, rawData, 'SearchList');
  if (typeof rawData !== 'object' || rawData === null) {
    return;
  }
  const list = rawData as Record<string, unknown>;
  expect.soft(list.object, 'SearchList.object').toBe('list');
  if (expectedResultObject && Array.isArray(list.results)) {
    for (let i = 0; i < list.results.length; i += 1) {
      const item = list.results[i] as Record<string, unknown>;
      expect.soft(item.object, `SearchList.results[${i}].object`).toBe(expectedResultObject);
    }
  }
}

/**
 * Verifies schema AND data integrity on a Notion Database container object.
 */
export function assertDatabaseIntegrity(
  rawData: unknown,
  expected: ExpectedDatabaseIntegrity
): Record<string, unknown> {
  const validated = SchemaValidator.assertValid(DatabaseObjectSchema, rawData);

  expect(Number.isNaN(Date.parse(validated.created_time))).toBe(false);
  expect(Number.isNaN(Date.parse(validated.last_edited_time))).toBe(false);
  expect(Array.isArray(validated.data_sources) || typeof validated.properties === 'object').toBe(
    true
  );

  if (expected.id !== undefined) {
    expect(normalizeUuid(validated.id)).toBe(normalizeUuid(expected.id));
  }
  if (expected.parentPageId !== undefined) {
    expect(validated.parent.type).toBe('page_id');
    expect(validated.parent.page_id).toBeDefined();
    expect(normalizeUuid(validated.parent.page_id!)).toBe(normalizeUuid(expected.parentPageId));
  }
  if (expected.title !== undefined) {
    expect(extractRichTextPlain(validated.title)).toBe(expected.title);
  }
  if (expected.archived !== undefined) {
    expect(validated.archived).toBe(expected.archived);
  }
  if (expected.inTrash !== undefined) {
    expect(validated.in_trash).toBe(expected.inTrash);
  }
  if (expected.isInline !== undefined) {
    expect(validated.is_inline).toBe(expected.isInline);
  }

  return validated;
}

/**
 * Verifies immutable fields (id, created_time, parent) remain unchanged across updates.
 */
export function assertDatabaseMetadataInvariance(
  before: Record<string, unknown>,
  after: Record<string, unknown>
): void {
  expect(after.id).toBe(before.id);
  expect(after.created_time).toBe(before.created_time);
  expect(after.parent).toEqual(before.parent);

  const beforeEdited = Date.parse(String(before.last_edited_time));
  const afterEdited = Date.parse(String(after.last_edited_time));
  expect(afterEdited).toBeGreaterThanOrEqual(beforeEdited);
}

/**
 * Parses one RFC 4180 CSV line supporting quoted values with commas, spaces, or quotes.
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  fields.push(current);
  return fields;
}

/**
 * Loads and parses main/api/resources/data/databases_invalid_ids.csv for data-driven tests.
 */
export function loadInvalidDatabaseIdsDataset(): InvalidDatabaseIdCase[] {
  const csvPath = path.resolve(
    process.cwd(),
    'main',
    'api',
    'resources',
    'data',
    'databases_invalid_ids.csv'
  );
  const rawContent = fs.readFileSync(csvPath, 'utf-8');
  const lines = rawContent.split(/\r?\n/).filter((line) => line.length > 0);

  return lines.slice(1).map((line) => {
    const [idRaw, testCaseId, category, inputValue, expectedStatusRaw, description] =
      parseCsvLine(line);

    return {
      id: Number(idRaw),
      test_case_id: testCaseId,
      category: category as InvalidDatabaseIdCase['category'],
      input_value: inputValue,
      expected_status_code: Number(expectedStatusRaw),
      description,
    };
  });
}
