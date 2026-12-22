import axios, { type AxiosInstance } from 'axios';
import * as v from 'valibot';
import type { InjectionKey } from 'vue';

import { apiOriginSchema } from '@/externalconfig';
import { accessTokenSchema } from '@/model/dto/token.response';
import { ApiError } from './api-error.class';
import { parseDto } from '@/helpers/result.helper';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Options every request accepts. */
export type RequestOptions = {
  signal?: AbortSignal;
  timeout?: number;
};

type GetOptions = RequestOptions & {
  params?: Record<string, string | number>;
  // File downloads arrive as a Blob; Problem Details errors are decoded from it.
  responseType?: 'blob';
};

type WriteOptions = RequestOptions & { body?: unknown };

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

type AuthPostPath = (typeof authPostPaths)[number];

type ProtectedWritePath = '/api/books' | '/api/books/import' | `/api/books/${string}`;

/** What a single request is allowed to send, derived from its method and path. */
type RequestPolicy = {
  isAuthPost: boolean;
  sendsBearer: boolean;
  sendsBody: boolean;
};

// ---------------------------------------------------------------------------
// Endpoint rules
// ---------------------------------------------------------------------------

const DEFAULT_TIMEOUT_MS = 30000;

const authPostPaths = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'] as const;

const bookIdPath =
  /^\/api\/books\/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isAuthPostPath(path: string): path is AuthPostPath {
  return authPostPaths.some((allowed) => allowed === path);
}

/** Protected endpoints per API_DESIGN.md; public reads never carry the access token. */
export function acceptsBearer(method: HttpMethod, path: string): boolean {
  switch (method) {
    case 'GET':
      return path === '/api/auth/me' || path === '/api/books/export';
    case 'POST':
      return ['/api/auth/logout', '/api/books', '/api/books/import'].includes(path);
    case 'PUT':
    case 'DELETE':
      return bookIdPath.test(path);
  }
}

function defaultExpectedStatus(path: string) {
  return path === '/api/auth/logout' ? 204 : 200;
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

function toTransportError(error: unknown): unknown {
  if (axios.isCancel(error)) {
    return new ApiError('cancelled');
  }

  if (!axios.isAxiosError(error)) {
    return error;
  }

  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new ApiError('timeout');
  }

  return new ApiError('network');
}

async function decodeErrorBody(data: unknown) {
  if (!(data instanceof Blob)) {
    return data;
  }

  try {
    const parsed: unknown = JSON.parse(await data.text());

    return parsed;
  } catch {
    return undefined;
  }
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------

/** Base HTTP client for `/api/` on the configured origin; validates every response with a schema. */
export class Api {
  readonly apiOrigin: string;
  private readonly client: AxiosInstance;

  protected get authorization(): string | undefined {
    return undefined;
  }

  constructor(apiOrigin: string) {
    const origin = parseDto(apiOriginSchema, apiOrigin);

    if (!origin.success) {
      throw new Error('Invalid API origin');
    }

    this.apiOrigin = origin.data;
    this.client = axios.create({
      baseURL: this.apiOrigin,
      allowAbsoluteUrls: false,
      timeout: DEFAULT_TIMEOUT_MS,
      validateStatus: () => true,
    });
  }

  getAsync<Output>(
    path: `/api/${string}`,
    schema: v.GenericSchema<unknown, Output>,
    options: GetOptions = {},
  ) {
    return this.requestAsync('GET', path, schema, options);
  }

  async postAuthAsync<Output>(
    path: AuthPostPath,
    schema: v.GenericSchema<unknown, Output>,
    options: WriteOptions = {},
  ) {
    if (!isAuthPostPath(path)) {
      throw new Error('Invalid authentication endpoint');
    }

    return this.requestAsync('POST', path, schema, options);
  }

  protected async requestAsync<Output>(
    method: HttpMethod,
    path: string,
    schema: v.GenericSchema<unknown, Output>,
    options: GetOptions & WriteOptions,
    expectedStatus = defaultExpectedStatus(path),
  ): Promise<Output> {
    this.assertSameOriginApiPath(path);
    const policy = this.resolvePolicy(method, path);

    const response = await this.client
      .request<unknown>({
        method,
        url: path,
        headers: this.buildHeaders(policy),
        withCredentials: policy.isAuthPost,
        params: options.params,
        data: policy.sendsBody ? options.body : undefined,
        signal: options.signal,
        timeout: options.timeout,
        responseType: options.responseType ?? 'json',
      })
      .catch((error: unknown) => {
        throw toTransportError(error);
      });

    const { status, data } = response;
    if (status !== expectedStatus) {
      throw ApiError.fromResponse(status, await decodeErrorBody(data));
    }

    const result = parseDto(schema, status === 204 ? undefined : data);

    if (!result.success) {
      throw new ApiError('invalidResponse', status);
    }

    return result.data;
  }

  /** Rejects anything that would leave `/api/` on our own origin (e.g. `..` or `//host`). */
  private assertSameOriginApiPath(path: string) {
    const target = new URL(path, this.apiOrigin);
    const isSafe =
      path.startsWith('/api/') && target.origin === this.apiOrigin && target.pathname === path;
    if (!isSafe) {
      throw new Error('Invalid API path');
    }
  }

  /**
   * Book writes exist only as Bearer requests; anonymous clients cannot reach them at all.
   * The only other non-GET requests allowed are the auth endpoints.
   */
  private resolvePolicy(method: HttpMethod, path: string): RequestPolicy {
    const isAuthPost = method === 'POST' && isAuthPostPath(path);
    const isBookWrite = method !== 'GET' && !isAuthPost;
    const isBearerEndpoint = acceptsBearer(method, path);
    const hasToken = Boolean(this.authorization);

    if (isBookWrite && !(isBearerEndpoint && hasToken)) {
      throw new Error('Invalid write endpoint');
    }

    return {
      isAuthPost,
      sendsBearer: isBearerEndpoint && hasToken,
      sendsBody: isBookWrite || path === '/api/auth/login',
    };
  }

  private buildHeaders(policy: RequestPolicy) {
    const headers: Record<string, string> = {};
    if (policy.isAuthPost) {
      headers['X-CSRF-Protection'] = '1';
    }

    if (policy.sendsBearer && this.authorization) {
      headers.Authorization = this.authorization;
    }

    return headers;
  }
}

/** Client without credentials, for public reads and cookie-based session endpoints. */
export class AnonymousApi extends Api {}

/** Client that sends the Bearer token to protected endpoints and may write books. */
export class AuthenticatedApi extends Api {
  readonly #accessToken: string;

  protected override get authorization() {
    return `Bearer ${this.#accessToken}`;
  }

  constructor(apiOrigin: string, accessToken: string) {
    super(apiOrigin);
    if (!v.is(accessTokenSchema, accessToken)) {
      throw new Error('Invalid access token');
    }

    this.#accessToken = accessToken;
  }

  postAsync<Output>(
    path: ProtectedWritePath,
    schema: v.GenericSchema<unknown, Output>,
    options: WriteOptions & { expectedStatus: 200 | 201 },
  ) {
    return this.requestAsync('POST', path, schema, options, options.expectedStatus);
  }

  putAsync<Output>(
    path: ProtectedWritePath,
    schema: v.GenericSchema<unknown, Output>,
    options: WriteOptions,
  ) {
    return this.requestAsync('PUT', path, schema, options, 200);
  }

  downloadAsync(path: '/api/books/export', options: GetOptions = {}): Promise<Blob> {
    return this.requestAsync('GET', path, v.instance(Blob), { ...options, responseType: 'blob' });
  }

  deleteAsync(path: ProtectedWritePath, options: RequestOptions = {}) {
    return this.requestAsync('DELETE', path, v.void(), options, 204);
  }
}

/** Injection key of the app-wide anonymous API client. */
export const anonymousApiKey: InjectionKey<AnonymousApi> = Symbol('anonymousApi');
