// tests/hooks/users/usersHooks.ts
import { expect } from 'vitest';
import { z } from 'zod';
import { TimedAxiosResponse } from '../../../core/api/RequestManager';
import { EnvConfig } from '../../../core/utils/envConfig';
import { Logger } from '../../../core/utils/logger';
import { SchemaValidator } from '../../../core/utils/schemaValidator';
import { UsersAPI } from '../../../main/api/endpoints/usersAPI';
import {
  NotionErrorSchema,
  UserObject,
  UserObjectSchema,
  PaginatedUsersListSchema,
  UUIDv4Regex,
} from '../../../main/api/resources/schemas/usersSchemas';

const PLACEHOLDER_ENV_PATTERN = /(YOUR_|sample_|placeholder)/i;

/**
 * Detects unset, blank, or `.env.example` template placeholder secret values so
 * precondition hooks never treat template strings as live credentials.
 */
export function isPlaceholderSecret(value?: string): boolean {
  const trimmed = (value || '').trim();
  return trimmed.length === 0 || PLACEHOLDER_ENV_PATTERN.test(trimmed);
}

/**
 * Formats a concise diagnostic summary of an unexpected HTTP response for assertion messages.
 */
export function formatResponseDiagnostics(response: TimedAxiosResponse): string {
  const serializedBody = JSON.stringify(response.data ?? null);
  const bodyPreview =
    serializedBody.length > 240 ? `${serializedBody.slice(0, 240)}...` : serializedBody;
  return `status=${response.status}, durationMs=${response.durationMs}, body=${bodyPreview}`;
}

export interface UsersTelemetryEntry {
  testName: string;
  status: number;
  durationMs: number;
}

/**
 * Isolated per-suite Test Context for Users scenarios.
 * Eliminates global mutable variables and hardcoded workspace UUIDs.
 */
export interface UsersTestContext {
  botUserId: string;
  targetUserId: string;
  targetUserType: 'person' | 'bot' | '';
  targetUserName: string | null;
  compactUserId: string;
  firstPageUserId: string;
  nextCursor: string | null;
  hasMoreUsers: boolean;
  telemetry: UsersTelemetryEntry[];
  lastResponse: TimedAxiosResponse | null;
}

export function createUsersTestContext(): UsersTestContext {
  return {
    botUserId: '',
    targetUserId: '',
    targetUserType: '',
    targetUserName: null,
    compactUserId: '',
    firstPageUserId: '',
    nextCursor: null,
    hasMoreUsers: false,
    telemetry: [],
    lastResponse: null,
  };
}

/**
 * Rate-limit guard aligned with Notion API's ~3 requests/second threshold.
 */
export const throttleUsersRequest = (ms = 350): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Precondition hook (beforeAll): dynamically discovers botUserId, a workspace targetUserId,
 * its 32-character compact UUID equivalent, and initial pagination cursor state.
 */
export async function seedUsersContext(
  usersApi: UsersAPI,
  context: UsersTestContext
): Promise<UsersTestContext> {
  let meUser: UserObject | null = null;
  const meRes = await usersApi.getMe();
  if (meRes.status === 200) {
    const validatedMe = SchemaValidator.validate(UserObjectSchema, meRes.data);
    if (validatedMe.success && validatedMe.data) {
      meUser = validatedMe.data;
      context.botUserId = validatedMe.data.id;
    } else if (typeof meRes.data?.id === 'string' && meRes.data.id.length > 0) {
      context.botUserId = meRes.data.id;
    }
  }

  await throttleUsersRequest();

  const listRes = await usersApi.listUsers({ page_size: 100 });
  if (listRes.status === 200) {
    const validatedList = SchemaValidator.validate(PaginatedUsersListSchema, listRes.data);
    const results: Array<Partial<UserObject>> =
      validatedList.success && validatedList.data
        ? validatedList.data.results
        : Array.isArray(listRes.data?.results)
          ? listRes.data.results
          : [];

    if (results.length > 0) {
      const target =
        results.find((u) => u.type === 'person' && typeof u.id === 'string' && u.id.length > 0) ??
        results.find((u) => typeof u.id === 'string' && u.id.length > 0);
      const bot =
        results.find((u) => u.type === 'bot' && typeof u.id === 'string' && u.id.length > 0) ??
        target;

      if (target?.id) {
        context.targetUserId = target.id;
        context.targetUserType =
          target.type === 'person' || target.type === 'bot' ? target.type : '';
        context.targetUserName = target.name ?? null;
        context.compactUserId = target.id.replace(/-/g, '');
      }

      if (!context.botUserId && bot?.id) {
        context.botUserId = bot.id;
      }
    }
  }

  await throttleUsersRequest();

  const page1Res = await usersApi.listUsers({ page_size: 1 });
  if (page1Res.status === 200) {
    const validatedPage1 = SchemaValidator.validate(PaginatedUsersListSchema, page1Res.data);
    if (validatedPage1.success && validatedPage1.data && validatedPage1.data.results.length > 0) {
      context.firstPageUserId = validatedPage1.data.results[0].id;
      context.nextCursor = validatedPage1.data.next_cursor;
      context.hasMoreUsers = validatedPage1.data.has_more;
    } else if (Array.isArray(page1Res.data?.results) && page1Res.data.results.length > 0) {
      const first = page1Res.data.results[0];
      if (typeof first?.id === 'string' && first.id.length > 0) {
        context.firstPageUserId = first.id;
      }
      context.nextCursor =
        typeof page1Res.data.next_cursor === 'string' ? page1Res.data.next_cursor : null;
      context.hasMoreUsers = Boolean(page1Res.data.has_more);
    }
  }

  if (!context.targetUserId) {
    const fallbackId = context.firstPageUserId || context.botUserId;
    if (fallbackId) {
      context.targetUserId = fallbackId;
      context.targetUserType = fallbackId === context.botUserId ? (meUser?.type ?? 'bot') : '';
      context.targetUserName = fallbackId === context.botUserId ? (meUser?.name ?? null) : null;
      context.compactUserId = fallbackId.replace(/-/g, '');
    }
  }

  Logger.info('Seeded UsersTestContext preconditions', {
    botUserId: context.botUserId,
    targetUserId: context.targetUserId,
    hasMoreUsers: context.hasMoreUsers,
  });

  return context;
}

/**
 * Per-test reset hook (beforeEach).
 */
export function resetPerTestUsersState(context: UsersTestContext): void {
  context.lastResponse = null;
}

/**
 * Per-test telemetry hook (afterEach).
 */
export function recordUsersTelemetry(context: UsersTestContext, testName: string): void {
  if (!context.lastResponse) {
    return;
  }

  const entry: UsersTelemetryEntry = {
    testName,
    status: context.lastResponse.status,
    durationMs: context.lastResponse.durationMs,
  };
  context.telemetry.push(entry);
  Logger.debug(`Users telemetry recorded: ${entry.testName}`, entry);
}

/**
 * Postcondition hook (afterAll): logs suite telemetry metrics and wipes context state.
 */
export function cleanupUsersContext(context: UsersTestContext): void {
  Logger.info('Cleaning up UsersTestContext postconditions', {
    executedRequests: context.telemetry.length,
  });

  context.botUserId = '';
  context.targetUserId = '';
  context.targetUserType = '';
  context.targetUserName = null;
  context.compactUserId = '';
  context.firstPageUserId = '';
  context.nextCursor = null;
  context.hasMoreUsers = false;
  context.telemetry.length = 0;
  context.lastResponse = null;
}

/**
 * Resolves an active OAuth access token from environment configuration, falling back
 * to the workspace internal integration token when no live public OAuth token is provisioned.
 */
export function getEffectiveOAuthOrBearerToken(): string {
  const rawOAuthToken = process.env.OAUTH_ACCESS_TOKEN || '';
  if (isPlaceholderSecret(rawOAuthToken)) {
    return EnvConfig.load().token;
  }
  return rawOAuthToken.trim();
}

/**
 * Resolves the secondary restricted integration token (No user information capability).
 */
export function getRestrictedIntegrationToken(): string {
  return process.env.RESTRICTED_TOKEN || '';
}

/**
 * Verifies common HTTP response headers, traceability identifier, and latency SLA.
 */
export function assertCommonHeadersAndSla(response: TimedAxiosResponse, maxSlaMs = 5000): void {
  const contentType = String(response.headers['content-type'] || '');
  expect(
    contentType.toLowerCase(),
    `Expected JSON content-type (${formatResponseDiagnostics(response)})`
  ).toContain('application/json');

  const traceHeader =
    response.headers['x-notion-request-id'] ||
    response.headers['x-request-id'] ||
    response.headers['cf-ray'] ||
    response.data?.request_id;
  expect(
    Boolean(traceHeader),
    `Expected traceability header or request_id (${formatResponseDiagnostics(response)})`
  ).toBe(true);

  expect(typeof response.durationMs).toBe('number');
  expect(
    response.durationMs,
    `Expected response latency < ${maxSlaMs}ms (${formatResponseDiagnostics(response)})`
  ).toBeLessThan(maxSlaMs);
}

/**
 * Reusable typed success contract assertion consolidating HTTP status, common headers/SLA,
 * and Zod schema validation across Users and OAuth suites.
 */
export function assertSchemaSuccessContract<T>(
  response: TimedAxiosResponse,
  schema: z.ZodType<T>,
  expectedStatus = 200,
  maxSlaMs = 5000
): T {
  expect(
    response.status,
    `Expected HTTP ${expectedStatus} (${formatResponseDiagnostics(response)})`
  ).toBe(expectedStatus);
  assertCommonHeadersAndSla(response, maxSlaMs);

  return SchemaValidator.assertValid(schema, response.data);
}

/**
 * Verifies standard Notion API error responses using the Core SchemaValidator
 * with enriched status/payload diagnostics on assertion failure.
 */
export function assertNotionErrorContract(
  response: TimedAxiosResponse,
  expectedStatus: number,
  expectedCode: string
): void {
  expect(
    response.status,
    `Expected HTTP ${expectedStatus} (${expectedCode}), received ${formatResponseDiagnostics(response)}`
  ).toBe(expectedStatus);
  assertCommonHeadersAndSla(response);

  const validated = SchemaValidator.assertValid(NotionErrorSchema, response.data);
  expect(validated.object).toBe('error');
  expect(validated.status).toBe(expectedStatus);
  expect(
    validated.code,
    `Expected Notion error code "${expectedCode}", received ${formatResponseDiagnostics(response)}`
  ).toBe(expectedCode);
  expect(validated.message.length).toBeGreaterThan(0);
}

export interface ExpectedUserContract {
  id?: string;
  type?: 'person' | 'bot';
  name?: string | null;
}

/**
 * Validates multiple independent fields of a Notion User object in a single pass using
 * native Vitest `expect.soft()` combined with Zod `UserObjectSchema` issue reporting.
 * Keep HTTP status (`expect(res.status).toBe(200)`) and chained preconditions as hard `expect()`.
 */
export function assertUserContractSoft(user: unknown, expected: ExpectedUserContract = {}): void {
  const parsed = UserObjectSchema.safeParse(user);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const pathLabel = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      expect
        .soft(false, `UserObjectSchema violation at "${pathLabel}": ${issue.message}`)
        .toBe(true);
    }
  }

  const candidate = (user && typeof user === 'object' ? user : {}) as Partial<UserObject>;

  expect.soft(candidate.object, 'User.object must equal "user"').toBe('user');
  expect.soft(candidate.id, 'User.id must match canonical 36-char UUIDv4').toMatch(UUIDv4Regex);

  if (expected.id !== undefined) {
    expect.soft(candidate.id, 'User.id must match expected UUID').toBe(expected.id);
  }

  if (expected.type !== undefined) {
    expect.soft(candidate.type, `User.type must equal "${expected.type}"`).toBe(expected.type);
  } else {
    expect
      .soft(['person', 'bot'], 'User.type must be either "person" or "bot"')
      .toContain(candidate.type);
  }

  if (expected.name !== undefined) {
    expect.soft(candidate.name ?? null, 'User.name must match expected name').toBe(expected.name);
  } else {
    expect
      .soft(
        candidate.name === null ||
          candidate.name === undefined ||
          typeof candidate.name === 'string',
        'User.name must be string, null, or undefined'
      )
      .toBe(true);
  }

  expect
    .soft(
      candidate.avatar_url === null ||
        candidate.avatar_url === undefined ||
        /^https?:\/\/.+/i.test(candidate.avatar_url),
      'User.avatar_url must be null, undefined, or a valid HTTP(S) URI'
    )
    .toBe(true);

  const effectiveType = expected.type ?? candidate.type;
  if (effectiveType === 'person') {
    expect
      .soft(
        candidate.person !== undefined && typeof candidate.person === 'object',
        'Person user must expose a "person" payload object'
      )
      .toBe(true);
    expect
      .soft(candidate.bot, 'Person user must not expose a "bot" payload object')
      .toBeUndefined();
  } else if (effectiveType === 'bot') {
    expect
      .soft(
        candidate.bot !== undefined && typeof candidate.bot === 'object',
        'Bot user must expose a "bot" payload object'
      )
      .toBe(true);
    expect
      .soft(candidate.person, 'Bot user must not expose a "person" payload object')
      .toBeUndefined();
  }
}
