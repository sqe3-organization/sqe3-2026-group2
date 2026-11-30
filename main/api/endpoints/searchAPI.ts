// main/api/endpoints/searchAPI.ts
import { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  CustomClientOptions,
  RequestManager,
  TimedAxiosResponse,
} from '../../../core/api/RequestManager';
import { EnvConfig } from '../../../core/utils/envConfig';

export interface SearchBody {
  query?: string;
  sort?: {
    direction: 'ascending' | 'descending';
    timestamp: 'last_edited_time';
  };
  filter?: {
    value: 'page' | 'database' | 'data_source';
    property: 'object';
  };
  start_cursor?: string;
  page_size?: number;
}

/**
 * SearchAPI — Business Layer endpoint class for the Notion Search module.
 * Encapsulates POST /v1/search using the RequestManager Singleton.
 */
export class SearchAPI {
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

  /**
   * POST /v1/search
   * Searches all pages and data sources/databases the integration has access to.
   */
  async search(
    body: SearchBody | Record<string, unknown> | string = {},
    options?: CustomClientOptions
  ): Promise<TimedAxiosResponse> {
    const config: AxiosRequestConfig = {
      method: 'POST',
      url: '/search',
      data: body,
    };

    if (typeof body === 'string') {
      // Preserve malformed raw JSON payloads verbatim for invalid_json negative tests.
      config.transformRequest = [(data: unknown) => data];
    }

    return (await this.resolveClient(options).request(config)) as TimedAxiosResponse;
  }
}
