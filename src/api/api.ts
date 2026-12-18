import axios, { type AxiosInstance } from 'axios'
import * as v from 'valibot'
import type { InjectionKey } from 'vue'

import { apiOriginSchema } from '@/externalconfig'
import { accessTokenSchema } from '@/model/dto/token.response'
import { ApiError } from './api-error.class'

export type RequestOptions = {
  signal?: AbortSignal
  timeout?: number
}

type GetOptions = RequestOptions & {
  params?: Record<string, string | number>
  // File downloads arrive as a Blob; Problem Details errors are decoded from it.
  responseType?: 'blob'
}
type AuthPostOptions = RequestOptions & { body?: unknown }
type WriteOptions = RequestOptions & { body?: unknown }
type ProtectedWritePath = '/api/books' | '/api/books/import' | `/api/books/${string}`
const authPostPaths = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'] as const
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

const bookIdPath =
  /^\/api\/books\/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Protected endpoints per API_DESIGN.md; public reads never carry the access token.
export function acceptsBearer(method: HttpMethod, path: string): boolean {
  switch (method) {
    case 'GET':
      return path === '/api/auth/me' || path === '/api/books/export'
    case 'POST':
      return ['/api/auth/logout', '/api/books', '/api/books/import'].includes(path)
    case 'PUT':
    case 'DELETE':
      return bookIdPath.test(path)
  }
}

export class Api {
  readonly apiOrigin: string
  private readonly client: AxiosInstance

  protected get authorization(): string | undefined {
    return undefined
  }

  constructor(apiOrigin: string) {
    const origin = v.safeParse(apiOriginSchema, apiOrigin)
    if (!origin.success) throw new Error('Invalid API origin')
    this.apiOrigin = origin.output
    this.client = axios.create({
      baseURL: this.apiOrigin,
      allowAbsoluteUrls: false,
      timeout: 30000,
      validateStatus: () => true,
    })
  }

  getAsync<Output>(
    path: `/api/${string}`,
    schema: v.GenericSchema<unknown, Output>,
    options: GetOptions = {},
  ) {
    return this.requestAsync('GET', path, schema, options)
  }

  async postAuthAsync<Output>(
    path: (typeof authPostPaths)[number],
    schema: v.GenericSchema<unknown, Output>,
    options: AuthPostOptions = {},
  ) {
    if (!authPostPaths.some((allowed) => allowed === path)) {
      throw new Error('Invalid authentication endpoint')
    }
    return this.requestAsync('POST', path, schema, options)
  }

  protected async requestAsync<Output>(
    method: HttpMethod,
    path: string,
    schema: v.GenericSchema<unknown, Output>,
    options: GetOptions & WriteOptions,
    expectedStatus?: number,
  ): Promise<Output> {
    const target = new URL(path, this.apiOrigin)
    if (!path.startsWith('/api/') || target.origin !== this.apiOrigin || target.pathname !== path) {
      throw new Error('Invalid API path')
    }

    const isAuthPost = method === 'POST' && authPostPaths.some((allowed) => allowed === path)
    const authorization = this.authorization
    // Book writes exist only as Bearer requests; anonymous clients cannot reach them at all.
    const isProtectedWrite = method !== 'GET' && !isAuthPost && acceptsBearer(method, path)
    if (method !== 'GET' && !isAuthPost && !(isProtectedWrite && authorization)) {
      throw new Error('Invalid write endpoint')
    }
    const headers: Record<string, string> = {}
    if (isAuthPost) headers['X-CSRF-Protection'] = '1'
    if (authorization && acceptsBearer(method, path)) headers.Authorization = authorization

    const response = await this.client
      .request<unknown>({
        method,
        url: path,
        headers,
        withCredentials: isAuthPost,
        params: options.params,
        data: path === '/api/auth/login' || isProtectedWrite ? options.body : undefined,
        signal: options.signal,
        timeout: options.timeout,
        responseType: options.responseType ?? 'json',
      })
      .catch((error: unknown) => {
        if (axios.isCancel(error)) throw new ApiError('cancelled')
        if (!axios.isAxiosError(error)) throw error
        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
          throw new ApiError('timeout')
        }
        throw new ApiError('network')
      })

    const { status, data } = response
    expectedStatus ??= path === '/api/auth/logout' ? 204 : 200
    if (status !== expectedStatus) throw ApiError.fromResponse(status, await decodeErrorBody(data))

    const result = v.safeParse(schema, status === 204 ? undefined : data)
    if (!result.success) throw new ApiError('invalidResponse', status)
    return result.output
  }
}

async function decodeErrorBody(data: unknown) {
  if (!(data instanceof Blob)) return data
  try {
    return JSON.parse(await data.text()) as unknown
  } catch {
    return undefined
  }
}

export class AnonymousApi extends Api {}

export class AuthenticatedApi extends Api {
  readonly #accessToken: string

  protected override get authorization() {
    return `Bearer ${this.#accessToken}`
  }

  constructor(apiOrigin: string, accessToken: string) {
    super(apiOrigin)
    if (!v.is(accessTokenSchema, accessToken)) throw new Error('Invalid access token')
    this.#accessToken = accessToken
  }

  postAsync<Output>(
    path: ProtectedWritePath,
    schema: v.GenericSchema<unknown, Output>,
    options: WriteOptions & { expectedStatus: 200 | 201 },
  ) {
    return this.requestAsync('POST', path, schema, options, options.expectedStatus)
  }

  putAsync<Output>(
    path: ProtectedWritePath,
    schema: v.GenericSchema<unknown, Output>,
    options: WriteOptions,
  ) {
    return this.requestAsync('PUT', path, schema, options, 200)
  }

  downloadAsync(path: '/api/books/export', options: GetOptions = {}): Promise<Blob> {
    return this.requestAsync('GET', path, v.instance(Blob), { ...options, responseType: 'blob' })
  }

  deleteAsync(path: ProtectedWritePath, options: RequestOptions = {}) {
    return this.requestAsync('DELETE', path, v.void(), options, 204)
  }
}

export const anonymousApiKey: InjectionKey<AnonymousApi> = Symbol('anonymousApi')
