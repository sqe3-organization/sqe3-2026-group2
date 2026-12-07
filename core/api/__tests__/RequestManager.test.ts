// core/api/__tests__/RequestManager.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios, {
  AxiosInstance,
  AxiosResponse,
  CreateAxiosDefaults,
  InternalAxiosRequestConfig,
} from 'axios';
import { RequestManager, TimedAxiosResponse } from '../RequestManager';
import { EnvConfig } from '../../utils/envConfig';
import { Logger } from '../../utils/logger';

vi.mock('axios', () => ({
  default: {
    create: vi.fn(),
  },
}));

type RequestInterceptorFn = (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig;
type ResponseInterceptorFn = (response: AxiosResponse) => AxiosResponse;

interface MockAxiosHandle {
  instance: AxiosInstance;
  getRequestInterceptor: () => RequestInterceptorFn;
  getResponseInterceptor: () => ResponseInterceptorFn;
}

function createMockAxiosHandle(): MockAxiosHandle {
  let capturedRequestInterceptor: RequestInterceptorFn | undefined;
  let capturedResponseInterceptor: ResponseInterceptorFn | undefined;

  const instance = {
    interceptors: {
      request: {
        use: vi.fn((fn: RequestInterceptorFn) => {
          capturedRequestInterceptor = fn;
          return 0;
        }),
      },
      response: {
        use: vi.fn((fn: ResponseInterceptorFn) => {
          capturedResponseInterceptor = fn;
          return 0;
        }),
      },
    },
    defaults: {
      headers: {
        common: {} as Record<string, unknown>,
      },
    },
  } as unknown as AxiosInstance;

  return {
    instance,
    getRequestInterceptor: () => {
      if (!capturedRequestInterceptor) {
        throw new Error('Request interceptor was not registered');
      }
      return capturedRequestInterceptor;
    },
    getResponseInterceptor: () => {
      if (!capturedResponseInterceptor) {
        throw new Error('Response interceptor was not registered');
      }
      return capturedResponseInterceptor;
    },
  };
}

const MOCK_ENV_CONFIG = {
  baseUrl: 'https://api.notion.com/v1',
  notionVersion: '2025-09-03',
  token: 'ntn_mock_default_token_12345',
  timeoutMs: 15000,
} as EnvConfig;

describe('Core Unit Tests — RequestManager', () => {
  const originalOAuthClientId = process.env.OAUTH_CLIENT_ID;
  const originalOAuthClientSecret = process.env.OAUTH_CLIENT_SECRET;
  const mockedAxiosCreate = vi.mocked(axios.create);

  let envLoadSpy: ReturnType<typeof vi.spyOn>;
  let loggerDebugSpy: ReturnType<typeof vi.spyOn>;
  let createdHandles: MockAxiosHandle[];

  beforeEach(() => {
    vi.clearAllMocks();
    Reflect.set(RequestManager, 'instance', undefined);

    createdHandles = [];
    mockedAxiosCreate.mockImplementation(() => {
      const handle = createMockAxiosHandle();
      createdHandles.push(handle);
      return handle.instance;
    });

    envLoadSpy = vi.spyOn(EnvConfig, 'load').mockReturnValue(MOCK_ENV_CONFIG);
    loggerDebugSpy = vi.spyOn(Logger, 'debug').mockImplementation(() => undefined);

    delete process.env.OAUTH_CLIENT_ID;
    delete process.env.OAUTH_CLIENT_SECRET;
  });

  afterEach(() => {
    vi.restoreAllMocks();

    if (originalOAuthClientId === undefined) {
      delete process.env.OAUTH_CLIENT_ID;
    } else {
      process.env.OAUTH_CLIENT_ID = originalOAuthClientId;
    }

    if (originalOAuthClientSecret === undefined) {
      delete process.env.OAUTH_CLIENT_SECRET;
    } else {
      process.env.OAUTH_CLIENT_SECRET = originalOAuthClientSecret;
    }
  });

  describe('Singleton Lifecycle', () => {
    it('UT_REQ_MGR_001 - returns the exact same RequestManager instance across repeated getInstance() calls', () => {
      const first = RequestManager.getInstance();
      const second = RequestManager.getInstance();

      expect(first).toBe(second);
      expect(envLoadSpy).toHaveBeenCalledTimes(1);
    });

    it('UT_REQ_MGR_002 - initializes a fresh instance when the Singleton reference is reset', () => {
      const first = RequestManager.getInstance();
      Reflect.set(RequestManager, 'instance', undefined);
      const second = RequestManager.getInstance();

      expect(first).not.toBe(second);
      expect(envLoadSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('Client Caching (clientCache)', () => {
    it('UT_REQ_MGR_003 - caches and returns the same AxiosInstance for identical options without invoking axios.create again', () => {
      const manager = RequestManager.getInstance();
      const options = { authType: 'bearer' as const, bearerToken: 'ntn_cached_token' };

      const clientA = manager.getClient(options);
      const clientB = manager.getClient({ ...options });

      expect(clientA).toBe(clientB);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(1);
    });

    it('UT_REQ_MGR_004 - creates and caches distinct AxiosInstance objects for different options', () => {
      const manager = RequestManager.getInstance();

      const defaultNoArgsClient = manager.getClient();
      const bearerClient = manager.getClient({
        authType: 'bearer',
        bearerToken: 'ntn_custom_token',
      });
      const noneAuthClient = manager.getClient({ authType: 'none' });

      expect(defaultNoArgsClient).not.toBe(bearerClient);
      expect(bearerClient).not.toBe(noneAuthClient);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(3);

      // Re-fetching empty options hits cache
      expect(manager.getClient({})).toBe(defaultNoArgsClient);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(3);
    });
  });

  describe('Default Bearer Client (getDefaultClient)', () => {
    it('UT_REQ_MGR_005 - configures Authorization Bearer, Notion-Version, JSON headers, baseURL, timeout, and non-throwing validateStatus', () => {
      const manager = RequestManager.getInstance();
      const client = manager.getDefaultClient();

      expect(client).toBe(createdHandles[0].instance);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(1);

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.baseURL).toBe(MOCK_ENV_CONFIG.baseUrl);
      expect(passedConfig.timeout).toBe(MOCK_ENV_CONFIG.timeoutMs);
      expect(passedConfig.headers).toEqual({
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Notion-Version': MOCK_ENV_CONFIG.notionVersion,
        Authorization: `Bearer ${MOCK_ENV_CONFIG.token}`,
      });

      expect(typeof passedConfig.validateStatus).toBe('function');
      expect(passedConfig.validateStatus!(200)).toBe(true);
      expect(passedConfig.validateStatus!(400)).toBe(true);
      expect(passedConfig.validateStatus!(401)).toBe(true);
      expect(passedConfig.validateStatus!(500)).toBe(true);
    });

    it('UT_REQ_MGR_006 - reuses the cached default Bearer client across repeated getDefaultClient() calls', () => {
      const manager = RequestManager.getInstance();

      const first = manager.getDefaultClient();
      const second = manager.getDefaultClient();

      expect(first).toBe(second);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(1);
    });
  });

  describe('Authentication Strategies', () => {
    it('UT_REQ_MGR_007 - sets Authorization header for authType "bearer" with custom token', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({ authType: 'bearer', bearerToken: 'ntn_custom_override_999' });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Authorization: 'Bearer ntn_custom_override_999',
      });
    });

    it('UT_REQ_MGR_008 - omits Authorization header when authType is "bearer" and bearerToken is undefined', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({ authType: 'bearer' });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).not.toHaveProperty('Authorization');
    });

    it('UT_REQ_MGR_009 - encodes explicit basicClientId and basicClientSecret into exact Base64 Basic Authorization header', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({
        authType: 'basic',
        basicClientId: 'client_123',
        basicClientSecret: 'secret_xyz',
      });

      const expectedEncoded = Buffer.from('client_123:secret_xyz').toString('base64');
      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Authorization: `Basic ${expectedEncoded}`,
      });
    });

    it('UT_REQ_MGR_010 - falls back to process.env.OAUTH_CLIENT_ID and OAUTH_CLIENT_SECRET for authType "basic"', () => {
      process.env.OAUTH_CLIENT_ID = 'env_client_id';
      process.env.OAUTH_CLIENT_SECRET = 'env_client_secret';

      const manager = RequestManager.getInstance();
      manager.getClient({ authType: 'basic' });

      const expectedEncoded = Buffer.from('env_client_id:env_client_secret').toString('base64');
      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Authorization: `Basic ${expectedEncoded}`,
      });
    });

    it('UT_REQ_MGR_011 - defaults missing basic credentials to empty strings when neither options nor env vars are set', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({ authType: 'basic' });

      const expectedEncoded = Buffer.from(':').toString('base64');
      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Authorization: `Basic ${expectedEncoded}`,
      });
    });

    it('UT_REQ_MGR_012 - omits Authorization header completely when authType is "none"', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({ authType: 'none' });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).not.toHaveProperty('Authorization');
      expect(passedConfig.headers).toMatchObject({
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Notion-Version': MOCK_ENV_CONFIG.notionVersion,
      });
    });
  });

  describe('Header Overrides & Negative Options', () => {
    it('UT_REQ_MGR_013 - removes Notion-Version header when omitNotionVersion is true', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({
        authType: 'bearer',
        bearerToken: 'ntn_test',
        omitNotionVersion: true,
      });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).not.toHaveProperty('Notion-Version');
    });

    it('UT_REQ_MGR_014 - overrides default Notion-Version when a custom notionVersion string is provided', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({
        authType: 'bearer',
        bearerToken: 'ntn_test',
        notionVersion: '2022-06-28',
      });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        'Notion-Version': '2022-06-28',
      });
    });

    it('UT_REQ_MGR_015 - falls back to env default Notion-Version when notionVersion is explicitly null', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({
        authType: 'bearer',
        bearerToken: 'ntn_test',
        notionVersion: null,
      });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        'Notion-Version': MOCK_ENV_CONFIG.notionVersion,
      });
    });

    it('UT_REQ_MGR_016 - merges custom extraHeaders and allows overriding standard header keys', () => {
      const manager = RequestManager.getInstance();
      manager.getClient({
        authType: 'none',
        extraHeaders: {
          'X-Trace-Id': 'trace-abc-123',
          'Content-Type': 'text/plain',
        },
      });

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Accept: 'application/json',
        'Content-Type': 'text/plain',
        'Notion-Version': MOCK_ENV_CONFIG.notionVersion,
        'X-Trace-Id': 'trace-abc-123',
      });
    });
  });

  describe('Timing & Logging Interceptors (attachTimingInterceptors)', () => {
    it('UT_REQ_MGR_017 - stamps _startTime, logs uppercase method/url, and computes rounded non-negative durationMs', () => {
      const perfSpy = vi
        .spyOn(performance, 'now')
        .mockReturnValueOnce(1000.2)
        .mockReturnValueOnce(1142.8);

      const manager = RequestManager.getInstance();
      manager.getDefaultClient();

      const requestInterceptor = createdHandles[0].getRequestInterceptor();
      const responseInterceptor = createdHandles[0].getResponseInterceptor();

      const reqConfig = {
        method: 'get',
        url: '/users/me',
        headers: {},
      } as InternalAxiosRequestConfig;

      const stampedConfig = requestInterceptor(reqConfig);
      expect(Reflect.get(stampedConfig, '_startTime')).toBe(1000.2);
      expect(loggerDebugSpy).toHaveBeenCalledWith('Request: GET /users/me');

      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { object: 'user' },
        config: stampedConfig,
      } as AxiosResponse;

      const timedResponse = responseInterceptor(mockResponse) as TimedAxiosResponse;
      expect(typeof timedResponse.durationMs).toBe('number');
      expect(timedResponse.durationMs).toBeGreaterThanOrEqual(0);
      expect(timedResponse.durationMs).toBe(143);
      expect(loggerDebugSpy).toHaveBeenCalledWith('Response: 200 (143ms)');
      expect(perfSpy).toHaveBeenCalledTimes(2);
    });

    it('UT_REQ_MGR_018 - handles missing request method and missing _startTime gracefully with 0ms fallback', () => {
      vi.spyOn(performance, 'now')
        .mockReturnValueOnce(500)
        .mockReturnValueOnce(500)
        .mockReturnValueOnce(500);

      const manager = RequestManager.getInstance();
      manager.getDefaultClient();

      const requestInterceptor = createdHandles[0].getRequestInterceptor();
      const responseInterceptor = createdHandles[0].getResponseInterceptor();

      const reqWithoutMethod = {
        url: '/oauth/introspect',
        headers: {},
      } as InternalAxiosRequestConfig;

      requestInterceptor(reqWithoutMethod);
      expect(loggerDebugSpy).toHaveBeenCalledWith('Request: undefined /oauth/introspect');

      const responseWithoutStartTime = {
        status: 404,
        statusText: 'Not Found',
        headers: {},
        data: { object: 'error' },
        config: { headers: {} } as InternalAxiosRequestConfig,
      } as AxiosResponse;

      const timedResponse = responseInterceptor(responseWithoutStartTime) as TimedAxiosResponse;
      expect(timedResponse.durationMs).toBe(0);
      expect(loggerDebugSpy).toHaveBeenCalledWith('Response: 404 (0ms)');
    });
  });

  describe('Multipart Client (getMultipartClient)', () => {
    it('UT_REQ_MGR_019 - builds a multipart client with the bearer Authorization but no fixed Content-Type', () => {
      const manager = RequestManager.getInstance();
      const client = manager.getMultipartClient();

      expect(client).toBe(createdHandles[0].instance);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(1);

      const passedConfig = mockedAxiosCreate.mock.calls[0][0] as CreateAxiosDefaults;
      expect(passedConfig.headers).toMatchObject({
        Accept: 'application/json',
        Authorization: `Bearer ${MOCK_ENV_CONFIG.token}`,
      });
    });

    it('UT_REQ_MGR_020 - reuses the cached multipart client across repeated calls', () => {
      const manager = RequestManager.getInstance();
      const first = manager.getMultipartClient();
      const second = manager.getMultipartClient();

      expect(first).toBe(second);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(1);
    });

    it('UT_REQ_MGR_021 - uses a dedicated cache key so the multipart client differs from the default bearer client', () => {
      const manager = RequestManager.getInstance();
      const multipart = manager.getMultipartClient();
      const defaultClient = manager.getDefaultClient();

      expect(multipart).not.toBe(defaultClient);
      expect(mockedAxiosCreate).toHaveBeenCalledTimes(2);
    });
  });
});
