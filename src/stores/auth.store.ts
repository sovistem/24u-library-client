import { defineStore } from 'pinia'
import { computed, inject, onScopeDispose, ref } from 'vue'

import { anonymousApiKey, AuthenticatedApi } from '@/api/api'
import { ApiError } from '@/api/api-error.class'
import {
  getCurrentUserAsync,
  loginAsync as requestLoginAsync,
  logoutAsync as requestLogoutAsync,
  refreshAsync,
} from '@/api/services/auth.service'
import {
  type AccessTokenRecord,
  accessTokenStorageKey,
  clearAccessToken,
  readAccessToken,
  saveAccessToken,
} from '@/helpers/access-token.helper'
import type { LoginRequest } from '@/model/dto/login.request'
import type { CurrentUser } from '@/model/dto/current-user.response'

type AuthState =
  | { status: 'initializing' | 'anonymous' | 'unavailable' }
  | { status: 'authenticated'; user: CurrentUser; access: AccessTokenRecord }

function isUnauthorized(error: unknown) {
  return (
    error instanceof ApiError &&
    error.kind === 'http' &&
    error.status === 401 &&
    error.code === 'UNAUTHORIZED'
  )
}

function isSessionConflict(error: unknown) {
  return (
    error instanceof ApiError &&
    error.kind === 'http' &&
    error.status === 409 &&
    error.code === 'AUTH_SESSION_CONFLICT'
  )
}

export type RefreshResult = 'refreshed' | 'signedOut' | 'unavailable'
export type LogoutResult = 'signedOut' | 'conflict' | 'unconfirmed'

export const useAuthStore = defineStore('auth', () => {
  const api = inject(anonymousApiKey)
  if (!api) throw new Error('Missing anonymous API')

  const state = ref<AuthState>({ status: 'initializing' })
  const verifiedUser = computed(() =>
    state.value.status === 'authenticated' ? state.value.user : null,
  )
  const loggingOut = ref(false)
  let initialization: Promise<void> | undefined
  let logoutRequest: Promise<LogoutResult> | undefined
  let refreshRequest: Promise<RefreshResult> | undefined

  // One exclusive lock across tabs for login, refresh, logout and startup, held until the new
  // state is stored. Without Web Locks only the in-tab single-flight coordination remains.
  const withAuthLock = <Result>(task: () => Promise<Result>): Promise<Result> =>
    navigator.locks ? navigator.locks.request('library-auth', task) : task()

  const verifyAsync = async (access: AccessTokenRecord) => {
    const authenticatedApi = new AuthenticatedApi(api.apiOrigin, access.accessToken)
    try {
      const user = await getCurrentUserAsync(authenticatedApi)
      if (access.expiresAt <= Date.now()) return false
      state.value = { status: 'authenticated', user, access }
      return true
    } catch (error) {
      if (!isUnauthorized(error)) throw error
      clearAccessToken()
      return false
    }
  }

  const restoreAsync = async () => {
    const stored = readAccessToken()
    if (stored && (await verifyAsync(stored))) return

    try {
      const issuedAt = Date.now()
      const token = await refreshAsync(api)
      const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt)
      if (access && (await verifyAsync(access))) return
    } catch (error) {
      if (!isUnauthorized(error)) throw error
    }
    state.value = { status: 'anonymous' }
  }

  function initializeAsync() {
    // Read storage inside the lock so another tab can publish its rotated token first.
    initialization ??= withAuthLock(restoreAsync).catch(() => {
      state.value = { status: 'unavailable' }
    })
    return initialization
  }

  // Keep the password out of Pinia action arguments in the devtools timeline.
  const loginAsync = (getCredentials: () => LoginRequest) =>
    withAuthLock(() => performLoginAsync(getCredentials))

  const performLoginAsync = async (getCredentials: () => LoginRequest) => {
    const issuedAt = Date.now()
    const token = await requestLoginAsync(api, getCredentials())
    const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt)
    state.value = { status: 'initializing' }
    try {
      if (access && (await verifyAsync(access))) return true
      state.value = { status: 'anonymous' }
    } catch {
      state.value = { status: 'unavailable' }
    }
    return false
  }

  // Rotates both tokens through the HttpOnly cookie and replaces the whole stored record.
  // Never retried: a lost response may already have rotated the session on the server.
  const performRefreshAsync = async (): Promise<RefreshResult> => {
    const current = state.value
    if (current.status !== 'authenticated') return 'signedOut'

    // Another tab may have rotated the shared cookie session while this tab waited for the lock.
    const stored = readAccessToken()
    if (stored && stored.accessToken !== current.access.accessToken) {
      state.value = { status: 'authenticated', user: current.user, access: stored }
      return 'refreshed'
    }

    try {
      const issuedAt = Date.now()
      const token = await refreshAsync(api)
      // Logout or another identity may have replaced the session while waiting.
      if (state.value !== current)
        return state.value.status === 'authenticated' ? 'refreshed' : 'signedOut'
      const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt)
      if (access) {
        state.value = { status: 'authenticated', user: current.user, access }
        return 'refreshed'
      }
    } catch (error) {
      if (!isUnauthorized(error)) return 'unavailable'
    }
    if (state.value === current) {
      clearAccessToken()
      state.value = { status: 'anonymous' }
    }
    return 'signedOut'
  }

  // One refresh per tab: concurrent callers share the request because each call rotates the session.
  const refreshSessionAsync = () => {
    refreshRequest ??= withAuthLock(performRefreshAsync).finally(() => {
      refreshRequest = undefined
    })
    return refreshRequest
  }

  const sessionApi = (session: Extract<AuthState, { status: 'authenticated' }>) =>
    new AuthenticatedApi(api.apiOrigin, session.access.accessToken)

  // Runs a protected request with the current token. Only a 401 from authentication, which the
  // server returns before any business work, is repeated once after a refresh in the same session.
  // 403, timeouts, lost refreshes and every other error are passed to the caller unchanged.
  const runAuthenticatedAsync = async <Result>(
    operation: (authenticatedApi: AuthenticatedApi) => Promise<Result>,
  ): Promise<Result> => {
    let session = state.value
    if (session.status !== 'authenticated') throw new ApiError('http', 401)

    // A locally expired token would only earn a 401, so refresh before sending.
    if (session.access.expiresAt <= Date.now()) {
      if ((await refreshSessionAsync()) !== 'refreshed') throw new ApiError('http', 401)
      const refreshed = state.value
      if (refreshed.status !== 'authenticated' || refreshed.user.id !== session.user.id) {
        throw new ApiError('http', 401)
      }
      session = refreshed
    }

    try {
      return await operation(sessionApi(session))
    } catch (error) {
      if (!isUnauthorized(error)) throw error
      // A concurrent caller may already have refreshed while this request was in flight.
      if (state.value === session && (await refreshSessionAsync()) !== 'refreshed') throw error
      // Retry only with a newer token of the same identity; logout or a different login stops here.
      const current = state.value
      if (
        current.status !== 'authenticated' ||
        current.user.id !== session.user.id ||
        current.access.accessToken === session.access.accessToken
      ) {
        throw error
      }
      return operation(sessionApi(current))
    }
  }

  const performLogoutAsync = async (): Promise<LogoutResult> => {
    const current = state.value
    if (current.status !== 'authenticated') {
      clearAccessToken()
      state.value = { status: 'anonymous' }
      return 'signedOut'
    }

    try {
      await requestLogoutAsync(new AuthenticatedApi(api.apiOrigin, current.access.accessToken))
    } catch (error) {
      // A conflict leaves the server session untouched. A missing response is not proof of logout.
      if (isSessionConflict(error)) return 'conflict'
      clearAccessToken()
      state.value = { status: 'anonymous' }
      return 'unconfirmed'
    }

    clearAccessToken()
    state.value = { status: 'anonymous' }
    return 'signedOut'
  }

  const logoutAsync = () => {
    if (logoutRequest) return logoutRequest
    loggingOut.value = true
    logoutRequest = withAuthLock(performLogoutAsync).finally(() => {
      loggingOut.value = false
      logoutRequest = undefined
    })
    return logoutRequest
  }

  // Other tabs publish login, refresh and logout through localStorage (D-39). This tab's own
  // writes do not fire the event, so only foreign changes arrive here.
  const syncFromStorageAsync = async () => {
    const stored = readAccessToken()
    const current = state.value
    if (!stored) {
      if (current.status === 'authenticated') state.value = { status: 'anonymous' }
      return
    }
    if (current.status === 'authenticated' && current.access.accessToken === stored.accessToken) {
      return
    }
    // The record may belong to another identity, so verify it before showing anything new.
    try {
      const user = await getCurrentUserAsync(
        new AuthenticatedApi(api.apiOrigin, stored.accessToken),
      )
      const latest = readAccessToken()
      if (latest?.accessToken !== stored.accessToken || stored.expiresAt <= Date.now()) return
      state.value = { status: 'authenticated', user, access: stored }
    } catch (error) {
      // A rejected token means that session is over; an outage leaves the state for the next check.
      if (isUnauthorized(error) && readAccessToken()?.accessToken === stored.accessToken) {
        clearAccessToken()
        state.value = { status: 'anonymous' }
      }
    }
  }

  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== localStorage) return
    if (event.key !== null && event.key !== accessTokenStorageKey) return
    void syncFromStorageAsync()
  }
  window.addEventListener('storage', onStorage)
  onScopeDispose(() => window.removeEventListener('storage', onStorage))

  return {
    state,
    verifiedUser,
    loggingOut,
    initializeAsync,
    loginAsync,
    refreshSessionAsync,
    runAuthenticatedAsync,
    logoutAsync,
  }
})
