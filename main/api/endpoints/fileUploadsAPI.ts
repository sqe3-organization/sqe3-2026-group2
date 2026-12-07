import { RequestManager, TimedAxiosResponse } from '../../../core/api/RequestManager';

export interface FileUploadRequestOptions {
  token?: string;
  noAuth?: boolean;
  omitNotionVersion?: boolean;
  notionVersion?: string;
  headers?: Record<string, string>;
}

/**
 *  POST /v1/file_uploads                    -> createFileUpload
 *  GET  /v1/file_uploads/{id}               -> retrieveFileUpload
 *  POST /v1/file_uploads/{id}/send          -> sendFile (multipart/form-data)
 *  POST /v1/file_uploads/{id}/complete      -> completeFileUpload (multi_part only)
 *
 * File uploads have no delete endpoint; they expire if never attached.
 */
export class FileUploadsAPI {
  private readonly manager = RequestManager.getInstance();

  /** POST /v1/file_uploads — initiates an upload (status: pending). */
  async createFileUpload(
    body: Record<string, unknown>,
    options?: FileUploadRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('POST', '/file_uploads', body, options);
  }

  /** GET /v1/file_uploads/{id} — retrieves the current state of an upload. */
  async retrieveFileUpload(
    fileUploadId: string,
    options?: FileUploadRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('GET', `/file_uploads/${fileUploadId}`, undefined, options);
  }

  /**
   * POST /v1/file_uploads/{id}/send — uploads the binary contents.
   * Uses the multipart client: no fixed Content-Type, so axios sets the
   * boundary automatically when it detects FormData.
   */
  async sendFile(
    fileUploadId: string,
    formData: unknown,
    options?: FileUploadRequestOptions
  ): Promise<TimedAxiosResponse> {
    const client = options ? this.clientFor(options) : this.manager.getMultipartClient();
    // form-data package exposes getHeaders() with the boundary.
    const headers =
      typeof (formData as { getHeaders?: () => Record<string, string> }).getHeaders === 'function'
        ? (formData as { getHeaders: () => Record<string, string> }).getHeaders()
        : {};
    return (await client.post(`/file_uploads/${fileUploadId}/send`, formData, {
      headers,
    })) as TimedAxiosResponse;
  }

  /** POST /v1/file_uploads/{id}/complete — closes a multi_part upload. */
  async completeFileUpload(
    fileUploadId: string,
    body?: Record<string, unknown>,
    options?: FileUploadRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('POST', `/file_uploads/${fileUploadId}/complete`, body ?? {}, options);
  }

  private clientFor(options: FileUploadRequestOptions) {
    return this.manager.getClient({
      authType: options.noAuth ? 'none' : 'bearer',
      bearerToken: options.noAuth ? undefined : (options.token ?? process.env.NOTION_TOKEN ?? ''),
      omitNotionVersion: options.omitNotionVersion,
      notionVersion: options.notionVersion,
      extraHeaders: options.headers,
    });
  }

  private async request(
    method: string,
    url: string,
    body: unknown,
    options?: FileUploadRequestOptions
  ): Promise<TimedAxiosResponse> {
    const config: Record<string, unknown> = { method, url };
    if (method !== 'GET' && body !== undefined && body !== null) {
      config.data = body;
    }
    const client = options ? this.clientFor(options) : this.manager.getDefaultClient();
    return (await client.request(config)) as TimedAxiosResponse;
  }
}
