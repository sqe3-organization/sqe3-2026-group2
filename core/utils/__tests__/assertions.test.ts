import { describe, it, expect } from 'vitest';
import {
  assertCommonHeadersAndSla,
  assertNotionErrorContract,
  isEdgeFirewallBlock,
  assertNotionErrorOrEdgeBlock,
  assertOAuthErrorContract,
  assertDatabaseObjectContract,
  assertSearchListContract,
} from '../assertions';
import { TimedAxiosResponse } from '../../api/RequestManager';

// Helper para crear respuestas falsas de Axios
function mockResponse(overrides: Partial<TimedAxiosResponse> = {}): TimedAxiosResponse {
  return {
    status: 200,
    statusText: 'OK',
    headers: {
      'content-type': 'application/json',
      'x-notion-request-id': 'req-123',
    },
    data: {},
    durationMs: 150,
    config: {} as any,
    ...overrides,
  };
}

describe('Assertions · assertCommonHeadersAndSla', () => {
  it('passes with valid headers and SLA', () => {
    expect(() => assertCommonHeadersAndSla(mockResponse())).not.toThrow();
  });

  it('fails if content-type is not application/json', () => {
    const res = mockResponse({ headers: { 'content-type': 'text/html' } });
    expect(() => assertCommonHeadersAndSla(res)).toThrow();
  });

  it('fails if no trace header is present', () => {
    const res = mockResponse({ headers: { 'content-type': 'application/json' }, data: {} });
    expect(() => assertCommonHeadersAndSla(res)).toThrow();
  });

  it('passes if trace header is in the body instead of headers', () => {
    const res = mockResponse({
      headers: { 'content-type': 'application/json' },
      data: { request_id: 'req-456' },
    });
    expect(() => assertCommonHeadersAndSla(res)).not.toThrow();
  });

  it('fails if duration exceeds SLA', () => {
    const res = mockResponse({ durationMs: 6000 });
    expect(() => assertCommonHeadersAndSla(res, 5000)).toThrow();
  });

  it('uses an empty string when content-type header is missing', () => {
    const res = mockResponse({ headers: {} }); // Sin content-type
    expect(() => assertCommonHeadersAndSla(res)).toThrow();
  });
});

describe('Assertions · assertNotionErrorContract', () => {
  const validError = {
    object: 'error',
    status: 400,
    code: 'validation_error',
    message: 'Missing field',
  };

  it('passes for a valid Notion error', () => {
    const res = mockResponse({ status: 400, data: validError });
    expect(() => assertNotionErrorContract(res, 400, 'validation_error')).not.toThrow();
  });

  it('fails if schema validation fails', () => {
    const res = mockResponse({ status: 400, data: { object: 'error' } }); // missing fields
    expect(() => assertNotionErrorContract(res, 400, 'validation_error')).toThrow();
  });

  it('fails if status code does not match expected', () => {
    const res = mockResponse({ status: 401, data: validError });
    expect(() => assertNotionErrorContract(res, 400, 'validation_error')).toThrow();
  });

  it('fails if error code does not match expected', () => {
    const res = mockResponse({ status: 400, data: validError });
    expect(() => assertNotionErrorContract(res, 400, 'unauthorized')).toThrow();
  });
});

describe('Assertions · isEdgeFirewallBlock & assertNotionErrorOrEdgeBlock', () => {
  it('detects a Cloudflare block (403 without Notion error body)', () => {
    const res = mockResponse({ status: 403, data: '<html>Blocked</html>' });
    expect(isEdgeFirewallBlock(res)).toBe(true);
  });

  it('does not flag a real Notion 403', () => {
    const res = mockResponse({ status: 403, data: { object: 'error' } });
    expect(isEdgeFirewallBlock(res)).toBe(false);
  });

  it('passes in assertNotionErrorOrEdgeBlock if it is an edge block', () => {
    const res = mockResponse({ status: 403, data: 'html block' });
    expect(() => assertNotionErrorOrEdgeBlock(res, 403, 'restricted_resource')).not.toThrow();
  });

  it('falls back to normal error contract if not an edge block', () => {
    const res = mockResponse({
      status: 400,
      data: { object: 'error', status: 400, code: 'validation_error', message: 'err' },
    });
    expect(() => assertNotionErrorOrEdgeBlock(res, 400, 'validation_error')).not.toThrow();
  });
});

describe('Assertions · assertOAuthErrorContract', () => {
  it('passes for RFC 6749 error format', () => {
    const res = mockResponse({ status: 400, data: { error: 'invalid_grant' } });
    expect(() => assertOAuthErrorContract(res, 400, 'invalid_grant')).not.toThrow();
  });

  it('passes for Notion gateway format (code instead of error)', () => {
    const res = mockResponse({ status: 400, data: { code: 'invalid_grant' } });
    expect(() => assertOAuthErrorContract(res, 400, ['invalid_grant', 'other'])).not.toThrow();
  });

  it('fails if the error code is not in the allowed list', () => {
    const res = mockResponse({ status: 400, data: { error: 'invalid_grant' } });
    expect(() => assertOAuthErrorContract(res, 400, 'unauthorized')).toThrow();
  });

  it('prefers the error field over the code field when both are present', () => {
    const res = mockResponse({
      status: 400,
      data: { error: 'invalid_grant', code: 'ignored_code' },
    });
    expect(() => assertOAuthErrorContract(res, 400, 'invalid_grant')).not.toThrow();
  });

  it('falls back to the code field when error is undefined', () => {
    const res = mockResponse({
      status: 400,
      data: { error: null, code: 'invalid_grant' },
    });
    expect(() => assertOAuthErrorContract(res, 400, 'invalid_grant')).not.toThrow();
  });
});

describe('Assertions · assertDatabaseObjectContract', () => {
  const validDb = {
    object: 'database',
    id: '123e4567-e89b-42d3-a456-426614174000',
    created_time: '2026-12-01T00:00:00Z',
    last_edited_time: '2026-12-01T00:00:00Z',
    title: [],
    properties: {},
    parent: { type: 'workspace', workspace: true }, // <-- ESTO FALTABA
  };

  it('passes for a valid database object', () => {
    const res = mockResponse({ data: validDb });
    expect(() => assertDatabaseObjectContract(res)).not.toThrow();
  });

  it('fails if schema validation fails', () => {
    const res = mockResponse({ data: { object: 'database' } }); // missing fields
    expect(() => assertDatabaseObjectContract(res)).toThrow();
  });

  it('fails if properties is not an object', () => {
    const res = mockResponse({ data: { ...validDb, properties: 'string' } });
    expect(() => assertDatabaseObjectContract(res)).toThrow();
  });
});

describe('Assertions · assertSearchListContract', () => {
  const validSearch = {
    object: 'list',
    results: [],
    next_cursor: null,
    has_more: false,
  };

  it('passes for a valid search list', () => {
    const res = mockResponse({ data: validSearch });
    expect(() => assertSearchListContract(res)).not.toThrow();
  });

  it('fails if schema validation fails', () => {
    const res = mockResponse({ data: { object: 'list' } }); // missing fields
    expect(() => assertSearchListContract(res)).toThrow();
  });

  it('fails if has_more is not a boolean', () => {
    const res = mockResponse({ data: { ...validSearch, has_more: 'false' } });
    expect(() => assertSearchListContract(res)).toThrow();
  });
});
