import { RequestManager, TimedAxiosResponse, CustomClientOptions } from '../../../core/api/RequestManager';

/** Options accepted by every Comments call, mirroring PageRequestOptions. */
export interface CommentRequestOptions {
  token?: string;
  noAuth?: boolean;
  omitNotionVersion?: boolean;
  notionVersion?: string;
  headers?: Record<string, string>;
}

/**
 *  POST /v1/comments                    -> createComment
 *  GET  /v1/comments?block_id={id}      -> listComments
 *  GET  /v1/comments/{comment_id}       -> retrieveComment
 *
 * Notion has no DELETE for comments; cleanup happens by trashing the parent page.
 */
export class CommentsAPI {
  private readonly manager = RequestManager.getInstance();

  /** POST /v1/comments — creates a comment on a page or on a block (reply). */
  async createComment(
    body: Record<string, unknown>,
    options?: CommentRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('POST', '/comments', body, options);
  }

  /** GET /v1/comments?block_id={block_id} — lists comments of a page or block. */
  async listComments(
    params?: { block_id?: string; start_cursor?: string; page_size?: number },
    options?: CommentRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('GET', '/comments', undefined, options, params);
  }

  /** GET /v1/comments/{comment_id} — retrieves one comment. */
  async retrieveComment(
    commentId: string,
    options?: CommentRequestOptions
  ): Promise<TimedAxiosResponse> {
    return this.request('GET', `/comments/${commentId}`, undefined, options);
  }

  /**
   * Backward-compatible helper kept for older suites.
   * Uses a client that omits the Notion-Version header on purpose.
   */
  async createCommentWithoutVersion(body: Record<string, unknown>): Promise<TimedAxiosResponse> {
    return this.createComment(body, { omitNotionVersion: true });
  }

  private clientFor(options?: CommentRequestOptions) {
    if (!options) return this.manager.getDefaultClient();
    const custom: CustomClientOptions = {
      authType: options.noAuth ? 'none' : 'bearer',
      bearerToken: options.noAuth
        ? undefined
        : (options.token ?? process.env.NOTION_TOKEN ?? ''),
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
    options?: CommentRequestOptions,
    params?: Record<string, unknown>
  ): Promise<TimedAxiosResponse> {
    const config: Record<string, unknown> = { method, url };
    if (method !== 'GET' && body !== undefined && body !== null) {
      config.data = body;
      if (typeof body === 'string') config.transformRequest = [(d: unknown) => d];
    }
    if (params) config.params = params;
    return (await this.clientFor(options).request(config)) as TimedAxiosResponse;
  }
}