import { defineStore } from 'pinia';
import { computed, inject, onScopeDispose, ref } from 'vue';

import { anonymousApiKey, AuthenticatedApi } from '@/api/api';
import { ApiError } from '@/api/api-error.class';
import { createAccountService, createSessionService } from '@/api/services/auth.service';
import {
  type AccessTokenRecord,
  accessTokenStorageKey,
  clearAccessToken,
  readAccessToken,
  saveAccessToken,
} from '@/helpers/access-token.helper';
import type { LoginRequest } from '@/model/dto/login.request';
import {
  createAuthenticatedState,
  createPendingAuthState,
  type AuthState,
} from '@/model/state/auth-state.type';
import { AuthStatus } from '@/enums/auth-status.enum';
import { LogoutResult } from '@/enums/logout-result.enum';
import { RefreshResult } from '@/enums/refresh-result.enum';

const isUnauthorized = (error: unknown) => ApiError.matches(error, 401, 'UNAUTHORIZED');

/** Session state: login, token refresh, logout, cross-tab sync and authenticated requests. */
export const useAuthStore = defineStore('auth', () => {
  const api = inject(anonymousApiKey);
  if (!api) {
    throw new Error('Missing anonymous API');
  }

  const sessionService = createSessionService(api);

  // Every change replaces the whole state object, so `state.value === snapshot` after an await
  // means nothing (login, refresh, logout or another tab) changed the session meanwhile.
  const state = ref<AuthState>(createPendingAuthState(AuthStatus.Initializing));
  const verifiedUser = computed(() =>
    state.value.status === AuthStatus.Authenticated ? state.value.user : null,
  );
  const loggingOut = ref(false);
  let initialization: Promise<void> | undefined;
  let logoutRequest: Promise<LogoutResult> | undefined;
  let refreshRequest: Promise<RefreshResult> | undefined;

  // One exclusive lock across tabs for login, refresh, logout and startup, held until the new
  // state is stored. Without Web Locks only the in-tab single-flight coordination remains.
  const withAuthLock = <Result>(task: () => Promise<Result>): Promise<Result> =>
    navigator.locks ? navigator.locks.request('library-auth', task) : task();

  const apiFor = (accessToken: string) => new AuthenticatedApi(api.apiOrigin, accessToken);

  // Drops the token and identity in this tab; the catalog lives in other stores and stays.
  const signOutLocally = () => {
    clearAccessToken();
    state.value = createPendingAuthState(AuthStatus.Anonymous);
  };

  const verifyAsync = async (access: AccessTokenRecord) => {
    try {
      const user = await createAccountService(apiFor(access.accessToken)).getCurrentUserAsync();
      if (access.expiresAt <= Date.now()) {
        return false;
      }

      state.value = createAuthenticatedState({ user, access });

      return true;
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }

      clearAccessToken();

      return false;
    }
  };

  const restoreAsync = async () => {
    const stored = readAccessToken();
    if (stored && (await verifyAsync(stored))) {
      return;
    }

    try {
      const issuedAt = Date.now();
      const token = await sessionService.refreshAsync();
      const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt);
      if (access && (await verifyAsync(access))) {
        return;
      }
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }
    }

    state.value = createPendingAuthState(AuthStatus.Anonymous);
  };

  function initializeAsync() {
    // Read storage inside the lock so another tab can publish its rotated token first.
    initialization ??= withAuthLock(restoreAsync).catch(() => {
      state.value = createPendingAuthState(AuthStatus.Unavailable);
    });

    return initialization;
  }

  const performLoginAsync = async (getCredentials: () => LoginRequest) => {
    const issuedAt = Date.now();
    const token = await sessionService.loginAsync(getCredentials());
    const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt);
    state.value = createPendingAuthState(AuthStatus.Initializing);
    try {
      if (access && (await verifyAsync(access))) {
        return true;
      }

      state.value = createPendingAuthState(AuthStatus.Anonymous);
    } catch {
      state.value = createPendingAuthState(AuthStatus.Unavailable);
    }

    return false;
  };

  // Keep the password out of Pinia action arguments in the devtools timeline.
  const loginAsync = (getCredentials: () => LoginRequest) =>
    withAuthLock(() => performLoginAsync(getCredentials));

  // Rotates both tokens through the HttpOnly cookie and replaces the whole stored record.
  // Never retried: a lost response may already have rotated the session on the server.
  const performRefreshAsync = async (): Promise<RefreshResult> => {
    const current = state.value;
    if (current.status !== AuthStatus.Authenticated) {
      return RefreshResult.SignedOut;
    }

    // Another tab may have rotated the shared cookie session while this tab waited for the lock.
    const stored = readAccessToken();
    if (stored && stored.accessToken !== current.access.accessToken) {
      state.value = createAuthenticatedState({ user: current.user, access: stored });

      return RefreshResult.Refreshed;
    }

    try {
      const issuedAt = Date.now();
      const token = await sessionService.refreshAsync();
      // Logout or another identity may have replaced the session while waiting.
      if (state.value !== current) {
        return state.value.status === AuthStatus.Authenticated
          ? RefreshResult.Refreshed
          : RefreshResult.SignedOut;
      }

      const access = saveAccessToken(token.accessToken, token.expiresIn, issuedAt);
      if (access) {
        state.value = createAuthenticatedState({ user: current.user, access });

        return RefreshResult.Refreshed;
      }
    } catch (error) {
      if (!isUnauthorized(error)) {
        return RefreshResult.Unavailable;
      }
    }

    if (state.value === current) {
      signOutLocally();
    }

    return RefreshResult.SignedOut;
  };

  // One refresh per tab: concurrent callers share the request because each call rotates the session.
  const refreshSessionAsync = () => {
    refreshRequest ??= withAuthLock(performRefreshAsync).finally(() => {
      refreshRequest = undefined;
    });

    return refreshRequest;
  };

  // Runs a protected request with the current token. Only a 401 from authentication, which the
  // server returns before any business work, is repeated once after a refresh in the same session.
  // 403, timeouts, lost refreshes and every other error are passed to the caller unchanged.
  const runAuthenticatedAsync = async <Result>(
    operation: (authenticatedApi: AuthenticatedApi) => Promise<Result>,
  ): Promise<Result> => {
    let session = state.value;
    if (session.status !== AuthStatus.Authenticated) {
      throw new ApiError('http', 401);
    }

    // A locally expired token would only earn a 401, so refresh before sending.
    if (session.access.expiresAt <= Date.now()) {
      if ((await refreshSessionAsync()) !== RefreshResult.Refreshed) {
        throw new ApiError('http', 401);
      }

      const refreshed = state.value;
      if (refreshed.status !== AuthStatus.Authenticated || refreshed.user.id !== session.user.id) {
        throw new ApiError('http', 401);
      }

      session = refreshed;
    }

    try {
      return await operation(apiFor(session.access.accessToken));
    } catch (error) {
      if (!isUnauthorized(error)) {
        throw error;
      }

      // A concurrent caller may already have refreshed while this request was in flight.
      if (state.value === session && (await refreshSessionAsync()) !== RefreshResult.Refreshed) {
        throw error;
      }

      // Retry only with a newer token of the same identity; logout or a different login stops here.
      const current = state.value;
      const sameUserNewerToken =
        current.status === AuthStatus.Authenticated &&
        current.user.id === session.user.id &&
        current.access.accessToken !== session.access.accessToken;
      if (!sameUserNewerToken) {
        throw error;
      }

      return operation(apiFor(current.access.accessToken));
    }
  };

  const performLogoutAsync = async (): Promise<LogoutResult> => {
    const current = state.value;
    if (current.status !== AuthStatus.Authenticated) {
      signOutLocally();

      return LogoutResult.SignedOut;
    }

    try {
      await createAccountService(apiFor(current.access.accessToken)).logoutAsync();
    } catch (error) {
      // A conflict leaves the server session untouched. A missing response is not proof of logout.
      if (ApiError.matches(error, 409, 'AUTH_SESSION_CONFLICT')) {
        return LogoutResult.Conflict;
      }

      signOutLocally();

      return LogoutResult.Unconfirmed;
    }

    signOutLocally();

    return LogoutResult.SignedOut;
  };

  const logoutAsync = () => {
    if (logoutRequest) {
      return logoutRequest;
    }

    loggingOut.value = true;
    logoutRequest = withAuthLock(performLogoutAsync).finally(() => {
      loggingOut.value = false;
      logoutRequest = undefined;
    });

    return logoutRequest;
  };

  // Other tabs publish login, refresh and logout through localStorage (D-39). This tab's own
  // writes do not fire the event, so only foreign changes arrive here.
  const syncFromStorageAsync = async () => {
    const stored = readAccessToken();
    const current = state.value;
    if (!stored) {
      if (current.status === AuthStatus.Authenticated) {
        state.value = createPendingAuthState(AuthStatus.Anonymous);
      }

      return;
    }

    if (
      current.status === AuthStatus.Authenticated &&
      current.access.accessToken === stored.accessToken
    ) {
      return;
    }

    // The record may belong to another identity, so verify it before showing anything new.
    try {
      const user = await createAccountService(apiFor(stored.accessToken)).getCurrentUserAsync();
      const latest = readAccessToken();
      if (latest?.accessToken !== stored.accessToken || stored.expiresAt <= Date.now()) {
        return;
      }

      state.value = createAuthenticatedState({ user, access: stored });
    } catch (error) {
      // A rejected token means that session is over; an outage leaves the state for the next check.
      if (isUnauthorized(error) && readAccessToken()?.accessToken === stored.accessToken) {
        signOutLocally();
      }
    }
  };

  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== localStorage) {
      return;
    }

    if (event.key !== null && event.key !== accessTokenStorageKey) {
      return;
    }

    void syncFromStorageAsync();
  };

  window.addEventListener('storage', onStorage);
  onScopeDispose(() => window.removeEventListener('storage', onStorage));

  return {
    state,
    verifiedUser,
    loggingOut,
    initializeAsync,
    loginAsync,
    refreshSessionAsync,
    runAuthenticatedAsync,
    logoutAsync,
  };
});
