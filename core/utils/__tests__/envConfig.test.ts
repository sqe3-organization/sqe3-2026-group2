// core/utils/__tests__/envConfig.test.ts
// Unit tests of EnvConfig (Singleton that loads the environment of the framework).
// They never call Notion and never read the real .env file: dotenv is mocked and every
// variable is set with vi.stubEnv, so the result does not depend on the machine.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const dotenvConfig = vi.hoisted(() => vi.fn());
vi.mock('dotenv', () => ({ default: { config: dotenvConfig } }));

const VARS = ['NOTION_BASE_URL', 'NOTION_VERSION', 'NOTION_TOKEN', 'TIMEOUT_MS'] as const;

// The Singleton keeps its instance in a static field, so each test imports a fresh copy of the module
async function loadModule() {
  vi.resetModules();
  return import('../envConfig.js');
}

function setEnv(values: Partial<Record<(typeof VARS)[number], string>>) {
  for (const name of VARS) vi.stubEnv(name, values[name] ?? undefined);
}

describe('EnvConfig (core/utils/envConfig.ts)', { tags: ['unit'] }, () => {
  beforeEach(() => {
    dotenvConfig.mockClear();
    setEnv({ NOTION_TOKEN: 'ntn_unit_test_token' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('Loading of the .env file', () => {
    it('UT_ENV_001 - calls dotenv.config() once when the module is imported', async () => {
      await loadModule();

      expect(dotenvConfig).toHaveBeenCalledTimes(1);
    });

    it('UT_ENV_002 - does not call dotenv.config() again on later load() calls', async () => {
      const { EnvConfig } = await loadModule();
      EnvConfig.load();
      EnvConfig.load();

      expect(dotenvConfig).toHaveBeenCalledTimes(1);
    });
  });

  describe('Default values', () => {
    it('UT_ENV_003 - uses the public Notion base URL when NOTION_BASE_URL is not set', async () => {
      const { EnvConfig } = await loadModule();

      expect(EnvConfig.load().baseUrl).toBe('https://api.notion.com/v1');
    });

    it('UT_ENV_004 - uses Notion-Version 2025-09-03 when NOTION_VERSION is not set', async () => {
      const { EnvConfig } = await loadModule();

      expect(EnvConfig.load().notionVersion).toBe('2025-09-03');
    });

    it('UT_ENV_005 - uses a timeout of 15000 ms when TIMEOUT_MS is not set', async () => {
      const { EnvConfig } = await loadModule();

      expect(EnvConfig.load().timeoutMs).toBe(15000);
    });

    it.each(['NOTION_BASE_URL', 'NOTION_VERSION', 'TIMEOUT_MS'] as const)(
      'UT_ENV_006 - treats an empty %s as not set and applies the default',
      async (name) => {
        setEnv({ NOTION_TOKEN: 'ntn_unit_test_token', [name]: '' });
        const { EnvConfig } = await loadModule();
        const env = EnvConfig.load();

        expect({
          baseUrl: env.baseUrl,
          notionVersion: env.notionVersion,
          timeoutMs: env.timeoutMs,
        }).toEqual({
          baseUrl: 'https://api.notion.com/v1',
          notionVersion: '2025-09-03',
          timeoutMs: 15000,
        });
      }
    );
  });

  describe('Values from the environment', () => {
    it('UT_ENV_007 - reads every variable when all of them are set', async () => {
      setEnv({
        NOTION_BASE_URL: 'https://mock.notion.local/v1',
        NOTION_VERSION: '2026-03-11',
        NOTION_TOKEN: 'ntn_from_env',
        TIMEOUT_MS: '30000',
      });
      const { EnvConfig } = await loadModule();
      const env = EnvConfig.load();

      expect(env.baseUrl).toBe('https://mock.notion.local/v1');
      expect(env.notionVersion).toBe('2026-03-11');
      expect(env.token).toBe('ntn_from_env');
      expect(env.timeoutMs).toBe(30000);
    });

    it('UT_ENV_008 - converts TIMEOUT_MS to an integer number', async () => {
      setEnv({ NOTION_TOKEN: 'ntn_unit_test_token', TIMEOUT_MS: '2500.9' });
      const { EnvConfig } = await loadModule();
      const { timeoutMs } = EnvConfig.load();

      expect(typeof timeoutMs).toBe('number');
      expect(timeoutMs).toBe(2500);
    });

    it.each(['abc', '-1', '0'])(
      'UT_ENV_009 - rejects an invalid TIMEOUT_MS value %j',
      async (value) => {
        setEnv({ NOTION_TOKEN: 'ntn_unit_test_token', TIMEOUT_MS: value });
        const { EnvConfig } = await loadModule();

        expect(() => EnvConfig.load()).toThrow('TIMEOUT_MS must be a positive integer');
      }
    );
  });

  describe('Required NOTION_TOKEN', () => {
    it('UT_ENV_010 - throws when NOTION_TOKEN is not defined', async () => {
      setEnv({});
      const { EnvConfig } = await loadModule();

      expect(() => EnvConfig.load()).toThrow('NOTION_TOKEN is not defined in .env');
    });

    it('UT_ENV_011 - throws when NOTION_TOKEN is an empty string', async () => {
      setEnv({ NOTION_TOKEN: '' });
      const { EnvConfig } = await loadModule();

      expect(() => EnvConfig.load()).toThrow('NOTION_TOKEN is not defined in .env');
    });

    it('UT_ENV_012 - does not cache a failed instance, so a later load() works once the token exists', async () => {
      setEnv({});
      const { EnvConfig } = await loadModule();
      expect(() => EnvConfig.load()).toThrow();

      vi.stubEnv('NOTION_TOKEN', 'ntn_added_later');

      expect(EnvConfig.load().token).toBe('ntn_added_later');
    });
  });

  describe('Singleton behavior', () => {
    it('UT_ENV_013 - returns the same instance on every call', async () => {
      const { EnvConfig } = await loadModule();

      expect(EnvConfig.load()).toBe(EnvConfig.load());
    });

    it('UT_ENV_014 - keeps the first values even if the environment changes afterwards', async () => {
      setEnv({ NOTION_TOKEN: 'ntn_first', TIMEOUT_MS: '1000' });
      const { EnvConfig } = await loadModule();
      const first = EnvConfig.load();

      vi.stubEnv('NOTION_TOKEN', 'ntn_second');
      vi.stubEnv('TIMEOUT_MS', '9999');
      const second = EnvConfig.load();

      expect(second.token).toBe('ntn_first');
      expect(second.timeoutMs).toBe(1000);
      expect(second).toBe(first);
    });
  });
});
