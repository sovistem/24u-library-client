import axios, { type AxiosInstance } from 'axios'
import * as v from 'valibot'
import type { InjectionKey } from 'vue'

import { ApiError } from './api-error.class'

export type RequestOptions = {
  signal?: AbortSignal
  timeout?: number
}

export class Api {
  private readonly client: AxiosInstance

  constructor(apiOrigin: string) {
    this.client = axios.create({
      baseURL: apiOrigin,
      timeout: 30000,
      // Parse HTTP errors separately from transport failures.
      validateStatus: () => true,
    })
  }

  async getAsync<Output>(
    path: `/api/${string}`,
    schema: v.GenericSchema<unknown, Output>,
    options: RequestOptions & { params?: Record<string, string | number> } = {},
  ): Promise<Output> {
    const response = await this.client.get<unknown>(path, options).catch((error: unknown) => {
      if (axios.isCancel(error)) throw new ApiError('cancelled')
      if (!axios.isAxiosError(error)) throw error
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        throw new ApiError('timeout')
      }
      throw new ApiError('network')
    })

    const { status, data } = response
    if (status !== 200) throw ApiError.fromResponse(status, data)

    const result = v.safeParse(schema, data)
    if (!result.success) throw new ApiError('invalidResponse', status)
    return result.output
  }
}

export class AnonymousApi extends Api {}
export class AuthenticatedApi extends Api {}

export const anonymousApiKey: InjectionKey<AnonymousApi> = Symbol('anonymousApi')
