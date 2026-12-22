import * as v from 'valibot';

import type { AnonymousApi, AuthenticatedApi, RequestOptions } from '@/api/api';
import { currentUserSchema, type CurrentUser } from '@/model/dto/current-user.response';
import { loginSchema, type LoginRequest } from '@/model/dto/login.request';
import { tokenResponseSchema, type TokenResponse } from '@/model/dto/token.response';
import { parseDto } from '@/helpers/result.helper';

/**
 * Cookie-based session endpoints that need no access token: login, refresh, and a cookie-only
 * logout for when this tab no longer holds a token.
 */
export function createSessionService(api: AnonymousApi) {
  return {
    /** Exchanges credentials for an access token; the refresh cookie is set by the server. */
    async loginAsync(credentials: LoginRequest, options?: RequestOptions): Promise<TokenResponse> {
      const result = parseDto(loginSchema, credentials);

      if (!result.success) {
        throw new Error('Invalid login input');
      }

      return api.postAuthAsync('/api/auth/login', tokenResponseSchema, {
        ...options,
        body: result.data,
      });
    },

    /** Rotates the session through the HttpOnly cookie. Never retry: a lost response may have rotated it. */
    refreshAsync(options?: RequestOptions): Promise<TokenResponse> {
      return api.postAuthAsync('/api/auth/refresh', tokenResponseSchema, options);
    },

    /** Ends the cookie session without a Bearer token. */
    logoutAsync(options?: RequestOptions): Promise<void> {
      return api.postAuthAsync('/api/auth/logout', v.void(), options);
    },
  };
}

/** Endpoints of the signed-in account; every call carries the Bearer token. */
export function createAccountService(api: AuthenticatedApi) {
  return {
    /** Resolves the identity behind the current access token. */
    getCurrentUserAsync(options?: RequestOptions): Promise<CurrentUser> {
      return api.getAsync('/api/auth/me', currentUserSchema, options);
    },

    /** Ends the session on the server for this token and its cookie. */
    logoutAsync(options?: RequestOptions): Promise<void> {
      return api.postAuthAsync('/api/auth/logout', v.void(), options);
    },
  };
}
