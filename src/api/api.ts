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

type GetOptions = RequestOptions & { params?: Record<string, string | number> }
type AuthPostOptions = RequestOptions & { body?: unknown }
const authPostPaths = ['/api/auth/login', '/api/auth/refresh', '/api/auth/logout'] as const
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

const bookIdPath = /^\/api\/books\/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Protected endpoints per API_DESIGN.md; public reads never carry the access token.
export function acceptsBearer(method: HttpMethod, path: string): boolean {
  switch (method) {
    case 'GET':
      return path === '/api/auth/me'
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

  postAuthAsync<Output>(
    path: (typeof authPostPaths)[number],
    schema: v.GenericSchema<unknown, Output>,
    options: AuthPostOptions = {},
  ) {
    return this.requestAsync('POST', path, schema, options)
  }

  private async requestAsync<Output>(
    method: 'GET' | 'POST',
    path: string,
    schema: v.GenericSchema<unknown, Output>,
    options: GetOptions & AuthPostOptions,
  ): Promise<Output> {
    const target = new URL(path, this.apiOrigin)
    if (!path.startsWith('/api/') || target.origin !== this.apiOrigin || target.pathname !== path) {
      throw new Error('Invalid API path')
    }

    const isAuthPost = method === 'POST' && authPostPaths.some((allowed) => allowed === path)
    if (method === 'POST' && !isAuthPost) throw new Error('Invalid authentication endpoint')
    const headers: Record<string, string> = {}
    if (isAuthPost) headers['X-CSRF-Protection'] = '1'
    const authorization = this.authorization
    if (authorization && acceptsBearer(method, path)) headers.Authorization = authorization

    const response = await this.client
      .request<unknown>({
        method,
        url: path,
        headers,
        withCredentials: isAuthPost,
        params: options.params,
        data: path === '/api/auth/login' ? options.body : undefined,
        signal: options.signal,
        timeout: options.timeout,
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
    const expectedStatus = path === '/api/auth/logout' ? 204 : 200
    if (status !== expectedStatus) throw ApiError.fromResponse(status, data)

    const result = v.safeParse(schema, status === 204 ? undefined : data)
    if (!result.success) throw new ApiError('invalidResponse', status)
    return result.output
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
}

export const anonymousApiKey: InjectionKey<AnonymousApi> = Symbol('anonymousApi')
