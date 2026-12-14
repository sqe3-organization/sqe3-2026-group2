// main/api/endpoints/databasesAPI.ts
import { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  CustomClientOptions,
  RequestManager,
  TimedAxiosResponse,
} from '../../../core/api/RequestManager';
import { EnvConfig } from '../../../core/utils/envConfig';

/**
 * DatabasesAPI — Business Layer endpoint class for the Notion Databases module.
 * Encapsulates /v1/databases operations using the RequestManager Singleton.
 */
export class DatabasesAPI {
  private readonly requestManager: RequestManager;

  constructor() {
    this.requestManager = RequestManager.getInstance();
  }

  private resolveClient(options?: CustomClientOptions): AxiosInstance {
    if (!options) {
      return this.requestManager.getDefaultClient();
    }

    const effectiveOptions: CustomClientOptions =
      options.authType === undefined
        ? {
            authType: 'bearer',
            bearerToken: EnvConfig.load().token,
            ...options,
          }
        : options;

    return this.requestManager.getClient(effectiveOptions);
  }

  private async send(
    method: 'POST' | 'GET' | 'PATCH',
    url: string,
    body?: Record<string, unknown> | string,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const config: AxiosRequestConfig = { method, url };
    if (method !== 'GET' && body !== undefined) {
      config.data = body;
      if (typeof body === 'string') {
        // Preserve malformed raw JSON payloads verbatim for invalid_json negative tests.
        config.transformRequest = [(data: unknown) => data];
      }
    }
    return (await this.resolveClient(options).request(config)) as TimedAxiosResponse;
  }

  /**
   * POST /v1/databases
   * Creates a new database container under a parent page.
   */
  async createDatabase(
    body: Record<string, unknown> | string,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    return this.send('POST', '/databases', body, options);
  }

  /**
   * GET /v1/databases/:database_id
   * Retrieves a database container object using its ID.
   */
  async getDatabase(
    databaseId: string,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const encodedId = databaseId ? encodeURIComponent(databaseId) : '';
    return this.send('GET', `/databases/${encodedId}`, undefined, options);
  }

  /**
   * PATCH /v1/databases/:database_id
   * Updates an existing database's title, description, icon, cover, or in_trash status.
   */
  async updateDatabase(
    databaseId: string,
    body: Record<string, unknown> | string,
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const encodedId = databaseId ? encodeURIComponent(databaseId) : '';
    return this.send('PATCH', `/databases/${encodedId}`, body, options);
  }

  /**
   * POST /v1/data_sources/:data_source_id/query
   * Calls the data source query endpoint directly without an intermediate GET /v1/databases/:id.
   */
  async queryDataSource(
    dataSourceId: string,
    body: Record<string, unknown> | string = {},
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const encodedId = dataSourceId ? encodeURIComponent(dataSourceId) : '';
    return this.send('POST', `/data_sources/${encodedId}/query`, body, options);
  }

  /**
   * Queries the rows of a database.
   *
   * Since Notion-Version 2025-09-03 rows belong to the data sources of a database, and the old
   * POST /v1/databases/:database_id/query returns 400. This wrapper keeps the same signature for the
   * suites: it retrieves the database, takes its first data source and calls
   * POST /v1/data_sources/:data_source_id/query. When the database cannot be retrieved (404 for a
   * database that does not exist, 400 for a malformed ID) that response is returned unchanged.
   */
  async queryDatabase(
    databaseId: string,
    body: Record<string, unknown> | string = {},
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const database = await this.getDatabase(databaseId, options);
    if (database.status !== 200) {
      return database;
    }
    const dataSources = (database.data as { data_sources?: Array<{ id?: string }> }).data_sources;
    const dataSourceId = dataSources?.[0]?.id;
    if (!dataSourceId) {
      return database;
    }
    return this.send(
      'POST',
      `/data_sources/${encodeURIComponent(dataSourceId)}/query`,
      body,
      options
    );
  }
}
