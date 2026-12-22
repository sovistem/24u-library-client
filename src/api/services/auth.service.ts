import * as v from 'valibot'

import type { AnonymousApi, AuthenticatedApi, RequestOptions } from '@/api/api'
import { currentUserSchema, type CurrentUser } from '@/model/dto/current-user.response'
import { loginSchema, type LoginRequest } from '@/model/dto/login.request'
import { tokenResponseSchema, type TokenResponse } from '@/model/dto/token.response'

// Cookie-based session endpoints. Logout also works anonymously; with a token it sends the Bearer.
export function createAuthService(api: AnonymousApi | AuthenticatedApi) {
  return {
    async loginAsync(credentials: LoginRequest, options?: RequestOptions): Promise<TokenResponse> {
      const result = v.safeParse(loginSchema, credentials)
      if (!result.success) throw new Error('Invalid login input')
      return api.postAuthAsync('/api/auth/login', tokenResponseSchema, {
        ...options,
        body: result.output,
      })
    },

    refreshAsync(options?: RequestOptions): Promise<TokenResponse> {
      return api.postAuthAsync('/api/auth/refresh', tokenResponseSchema, options)
    },

    logoutAsync(options?: RequestOptions): Promise<void> {
      return api.postAuthAsync('/api/auth/logout', v.void(), options)
    },
  }
}

export function createAccountService(api: AuthenticatedApi) {
  return {
    getCurrentUserAsync(options?: RequestOptions): Promise<CurrentUser> {
      return api.getAsync('/api/auth/me', currentUserSchema, options)
    },
  }
}
