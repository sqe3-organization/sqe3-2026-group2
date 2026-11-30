// core/utils/envConfig.ts
import dotenv from 'dotenv';

dotenv.config();

export class EnvConfig {
  private static instance: EnvConfig;

  public readonly baseUrl: string;
  public readonly notionVersion: string;
  public readonly token: string;
  public readonly timeoutMs: number;

  private constructor() {
    this.baseUrl = process.env.NOTION_BASE_URL || 'https://api.notion.com/v1';
    this.notionVersion = process.env.NOTION_VERSION || '2025-09-03';
    this.token = process.env.NOTION_TOKEN || '';
    this.timeoutMs = parseInt(process.env.TIMEOUT_MS || '15000', 10);

    if (!this.token) {
      throw new Error('NOTION_TOKEN is not defined in .env');
    }

    // Fail fast on a wrong timeout. parseInt('abc') is NaN, and 0 means "no timeout" for Axios,
    // so a hanging request would block the whole run instead of failing
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new Error(
        `TIMEOUT_MS must be a positive integer, received "${process.env.TIMEOUT_MS}"`
      );
    }
  }

  public static load(): EnvConfig {
    if (!EnvConfig.instance) {
      EnvConfig.instance = new EnvConfig();
    }
    return EnvConfig.instance;
  }
}
