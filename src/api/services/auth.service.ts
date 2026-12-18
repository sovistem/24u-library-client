import * as v from 'valibot'

import type { AnonymousApi, AuthenticatedApi, RequestOptions } from '@/api/api'
import { currentUserSchema, type CurrentUser } from '@/model/dto/current-user.response'
import { loginSchema, type LoginRequest } from '@/model/dto/login.request'
import { tokenResponseSchema, type TokenResponse } from '@/model/dto/token.response'

export async function loginAsync(
  api: AnonymousApi,
  credentials: LoginRequest,
  options?: RequestOptions,
): Promise<TokenResponse> {
  const result = v.safeParse(loginSchema, credentials)
  if (!result.success) throw new Error('Invalid login input')
  return api.postAuthAsync('/api/auth/login', tokenResponseSchema, {
    ...options,
    body: result.output,
  })
}

export function getCurrentUserAsync(
  api: AuthenticatedApi,
  options?: RequestOptions,
): Promise<CurrentUser> {
  return api.getAsync('/api/auth/me', currentUserSchema, options)
}

export function refreshAsync(api: AnonymousApi, options?: RequestOptions): Promise<TokenResponse> {
  return api.postAuthAsync('/api/auth/refresh', tokenResponseSchema, options)
}

export function logoutAsync(
  api: AnonymousApi | AuthenticatedApi,
  options?: RequestOptions,
): Promise<void> {
  return api.postAuthAsync('/api/auth/logout', v.void(), options)
}
