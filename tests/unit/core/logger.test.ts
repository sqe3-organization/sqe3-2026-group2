// tests/unit/core/logger.test.ts
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockPinoInstance = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
};

const mockDestination = vi.fn((_opts?: Record<string, unknown>) => ({ type: 'file-stream' }));
const mockMultistream = vi.fn((streams: unknown[]) => ({ type: 'multistream', streams }));
const mockIsoTime = vi.fn(() => ',"time":"2026-11-29T00:00:00.000Z"');
const mockPino = Object.assign(
  vi.fn((_opts?: Record<string, unknown>, _stream?: unknown) => mockPinoInstance),
  {
    destination: mockDestination,
    multistream: mockMultistream,
    stdTimeFunctions: {
      isoTime: mockIsoTime,
    },
  }
);

const mockPinoPretty = vi.fn(() => ({ type: 'pretty-stream' }));
const mockDotenvConfig = vi.fn();

vi.mock('pino', () => ({
  default: mockPino,
}));

vi.mock('pino-pretty', () => ({
  default: mockPinoPretty,
}));

vi.mock('dotenv', () => ({
  default: {
    config: mockDotenvConfig,
  },
}));

describe('Core Layer — Logger Unit Tests (core/utils/logger.ts)', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.LOG_LEVEL;
    delete process.env.DEBUG;
    delete process.env.LOG_FILE_PATH;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  async function importLogger() {
    const mod = await import('../../../core/utils/logger.js');
    return mod.Logger;
  }

  it('UNIT_LOG_001 - Initializes Pino singleton once and reuses the same instance across log calls', async () => {
    const Logger = await importLogger();

    Logger.info('First message');
    Logger.warn('Second message');
    Logger.error('Third message');

    expect(mockDotenvConfig).toHaveBeenCalledTimes(1);
    expect(mockPino).toHaveBeenCalledTimes(1);
    expect(mockDestination).toHaveBeenCalledTimes(1);
    expect(mockPinoPretty).toHaveBeenCalledTimes(1);
    expect(mockMultistream).toHaveBeenCalledTimes(1);
  });

  it('UNIT_LOG_002 - Defaults log level to info when LOG_LEVEL and DEBUG are unset', async () => {
    const Logger = await importLogger();
    Logger.info('Default level check');

    const [pinoOptions] = mockPino.mock.calls[0] as unknown as [
      { level: string; base: null; timestamp: unknown },
    ];
    expect(pinoOptions.level).toBe('info');
    expect(pinoOptions.base).toBeNull();
    expect(pinoOptions.timestamp).toBe(mockIsoTime);
  });

  it('UNIT_LOG_003 - Sets log level to debug when DEBUG=true and LOG_LEVEL is unset', async () => {
    process.env.DEBUG = 'true';
    const Logger = await importLogger();
    Logger.debug('Debug enabled check');

    const [pinoOptions] = mockPino.mock.calls[0] as unknown as [{ level: string }];
    expect(pinoOptions.level).toBe('debug');
    expect(mockPinoInstance.debug).toHaveBeenCalledWith('Debug enabled check');
  });

  it('UNIT_LOG_004 - Prioritizes valid trimmed/case-insensitive LOG_LEVEL over DEBUG and falls back on invalid values', async () => {
    process.env.DEBUG = 'true';
    process.env.LOG_LEVEL = '  WaRn ';
    const LoggerWarn = await importLogger();
    LoggerWarn.warn('Warn level check');

    const [warnOptions] = mockPino.mock.calls[0] as unknown as [{ level: string }];
    expect(warnOptions.level).toBe('warn');

    vi.resetModules();
    vi.clearAllMocks();
    process.env.DEBUG = 'false';
    process.env.LOG_LEVEL = 'verbose_invalid';
    const LoggerFallback = await importLogger();
    LoggerFallback.info('Fallback level check');

    const [fallbackOptions] = mockPino.mock.calls[0] as unknown as [{ level: string }];
    expect(fallbackOptions.level).toBe('info');
  });

  it('UNIT_LOG_005 - Resolves default and custom LOG_FILE_PATH relative to process.cwd()', async () => {
    const DefaultLogger = await importLogger();
    expect(DefaultLogger.getLogFilePath()).toBe(
      path.resolve(process.cwd(), 'logs', 'test-execution.log')
    );

    vi.resetModules();
    vi.clearAllMocks();
    process.env.LOG_FILE_PATH = '  logs/custom-databases.log  ';
    const CustomLogger = await importLogger();
    CustomLogger.info('Custom path check');

    const expectedCustomPath = path.resolve(process.cwd(), 'logs/custom-databases.log');
    expect(CustomLogger.getLogFilePath()).toBe(expectedCustomPath);
    expect(mockDestination).toHaveBeenCalledWith({
      dest: expectedCustomPath,
      sync: true,
      mkdir: true,
    });
  });

  it('UNIT_LOG_006 - Configures dual synchronous multistream and secret redaction paths', async () => {
    const Logger = await importLogger();
    Logger.info('Redaction config check');

    expect(mockPinoPretty).toHaveBeenCalledWith({
      colorize: true,
      translateTime: "UTC:yyyy-mm-dd'T'HH:MM:ss.l'Z'",
      ignore: 'pid,hostname',
      sync: true,
    });

    expect(mockMultistream).toHaveBeenCalledWith([
      { level: 'debug', stream: { type: 'file-stream' } },
      { level: 'debug', stream: { type: 'pretty-stream' } },
    ]);

    const [pinoOptions] = mockPino.mock.calls[0] as unknown as [
      { redact: { paths: string[]; censor: string } },
    ];
    expect(pinoOptions.redact.censor).toBe('[REDACTED]');
    expect(pinoOptions.redact.paths).toEqual(
      expect.arrayContaining([
        'Authorization',
        'authorization',
        'token',
        'bearerToken',
        'access_token',
        'refresh_token',
        'client_secret',
        'OAUTH_CLIENT_SECRET',
        'NOTION_TOKEN',
        '*.token',
        'meta.*.Authorization',
        'meta.*.NOTION_TOKEN',
      ])
    );
  });

  it('UNIT_LOG_007 - Dispatches info, warn, error and debug without metadata as single-argument calls', async () => {
    const Logger = await importLogger();

    Logger.info('info msg');
    Logger.warn('warn msg');
    Logger.error('error msg');
    Logger.debug('debug msg');

    expect(mockPinoInstance.info).toHaveBeenCalledWith('info msg');
    expect(mockPinoInstance.warn).toHaveBeenCalledWith('warn msg');
    expect(mockPinoInstance.error).toHaveBeenCalledWith('error msg');
    expect(mockPinoInstance.debug).toHaveBeenCalledWith('debug msg');
  });

  it('UNIT_LOG_008 - Wraps object metadata under { meta } and serializes Error instances safely', async () => {
    const Logger = await importLogger();
    const err = new Error('Notion API timeout');
    const contextMeta = { endpoint: '/databases', status: 200 };

    Logger.info('Request succeeded', contextMeta);
    Logger.warn('Warning detail', 'plain-string-meta');
    Logger.error('Request failed', err);
    Logger.debug('Debug detail', { retry: 1 });

    expect(mockPinoInstance.info).toHaveBeenCalledWith({ meta: contextMeta }, 'Request succeeded');
    expect(mockPinoInstance.warn).toHaveBeenCalledWith(
      { meta: 'plain-string-meta' },
      'Warning detail'
    );
    expect(mockPinoInstance.error).toHaveBeenCalledWith(
      {
        meta: {
          name: 'Error',
          message: 'Notion API timeout',
          stack: err.stack,
        },
      },
      'Request failed'
    );
    expect(mockPinoInstance.debug).toHaveBeenCalledWith({ meta: { retry: 1 } }, 'Debug detail');
  });
});
