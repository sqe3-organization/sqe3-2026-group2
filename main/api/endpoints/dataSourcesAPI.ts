import {
  RequestManager,
  TimedAxiosResponse,
  CustomClientOptions,
} from '../../../core/api/RequestManager';

export interface DataSourceRequestOptions {
  token?: string;
  noAuth?: boolean;
  omitNotionVersion?: boolean;
  notionVersion?: string;
  headers?: Record<string, string>;
}

/**
 *  POST   /v1/data_sources                    -> createDataSource
 *  GET    /v1/data_sources/{id}               -> getDataSource
 *  PATCH  /v1/data_sources/{id}               -> updateDataSource
 *  POST   /v1/data_sources/{id}/query         -> queryDataSource
 */
export class DataSourcesAPI {
  private readonly manager = RequestManager.getInstance();

  async createDataSource(
    body: Record<string, unknown>,
    options?: DataSourceRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('POST', '/data_sources', body, options);
  }

  async getDataSource(
    dataSourceId: string,
    options?: DataSourceRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('GET', `/data_sources/${dataSourceId}`, undefined, options);
  }

  async updateDataSource(
    dataSourceId: string,
    body: Record<string, unknown>,
    options?: DataSourceRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('PATCH', `/data_sources/${dataSourceId}`, body, options);
  }

  async queryDataSource(
    dataSourceId: string,
    body: Record<string, unknown> = {},
    options?: DataSourceRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('POST', `/data_sources/${dataSourceId}/query`, body, options);
  }

  private clientFor(options?: DataSourceRequestOptions) {
    if (!options) return this.manager.getDefaultClient();
    const custom: CustomClientOptions = {
      authType: options.noAuth ? 'none' : 'bearer',
      bearerToken: options.noAuth ? undefined : (options.token ?? process.env.NOTION_TOKEN ?? ''),
      omitNotionVersion: options.omitNotionVersion,
      notionVersion: options.notionVersion,
      extraHeaders: options.headers,
    };
    return this.manager.getClient(custom);
  }

  private async request(
    method: string,
    url: string,
    body: unknown,
    options?: DataSourceRequestOptions
  ): Promise<TimedAxiosResponse> {
    const config: Record<string, unknown> = { method, url };
    if (method !== 'GET' && body !== undefined && body !== null) {
      config.data = body;
    }
    return (await this.clientFor(options).request(config)) as TimedAxiosResponse;
  }
}
