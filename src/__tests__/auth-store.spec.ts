import { AxiosError } from 'axios';
import { createPinia } from 'pinia';
import { flushPromises } from '@vue/test-utils';
import { createApp } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AnonymousApi, anonymousApiKey, type AuthenticatedApi } from '@/api/api';
import {
  accessTokenStorageKey,
  clearAccessToken,
  readAccessToken,
  saveAccessToken,
} from '@/helpers/access-token.helper';
import { ApiError } from '@/api/api-error.class';
import { createAccountService } from '@/api/services/auth.service';
import { AuthStatus } from '@/enums/auth-status.enum';
import { LogoutResult } from '@/enums/logout-result.enum';
import { RefreshResult } from '@/enums/refresh-result.enum';
import { useAuthStore } from '@/stores/auth.store';
import { mockAxiosAdapter } from './axios-adapter.helper';

const getCurrentUserAsync = (api: AuthenticatedApi) =>
  createAccountService(api).getCurrentUserAsync();

const request = mockAxiosAdapter();
const user = {
  id: '01936abc-7def-7000-8000-123456789abc',
  username: 'admin',
  givenNames: 'Jan',
  familyName: 'Novák',
};
const unauthorized = {
  status: 401,
  data: { type: 'about:blank', title: 'Unauthorized', status: 401, code: 'UNAUTHORIZED' },
};
const token = { accessToken: 'b'.repeat(64), expiresIn: 900 };

const stores: ReturnType<typeof useAuthStore>[] = [];

function createStore() {
  const app = createApp({});
  const pinia = createPinia();
  app.provide(anonymousApiKey, new AnonymousApi('http://localhost:8080'));
  app.use(pinia);
  const store = useAuthStore(pinia);
  stores.push(store);

  return store;
}

// Serialises tasks like an exclusive Web Lock shared by every tab.
function stubLocks() {
  const names: string[] = [];
  let tail: Promise<unknown> = Promise.resolve();
  vi.stubGlobal('navigator', {
    locks: {
      request: (name: string, task: () => Promise<unknown>) => {
        names.push(name);
        const run = tail.then(task);
        tail = run.catch(() => undefined);

        return run;
      },
    },
  });

  return names;
}

function publishFromOtherTab(value: string | null) {
  if (value === null) {
    localStorage.removeItem(accessTokenStorageKey);
  } else {
    localStorage.setItem(accessTokenStorageKey, value);
  }

  window.dispatchEvent(
    new StorageEvent('storage', { key: accessTokenStorageKey, storageArea: localStorage }),
  );
}

afterEach(() => {
  stores.splice(0).forEach((store) => store.$dispose());
  clearAccessToken();
  vi.unstubAllGlobals();
});

describe('authentication startup', () => {
  it('verifies a saved token once without rotating it', async () => {
    const access = saveAccessToken(token.accessToken, 900);
    const store = createStore();
    request.mockResolvedValue({ status: 200, data: user });
    expect(store.state.status).toBe(AuthStatus.Initializing);
    await Promise.all([store.initializeAsync(), store.initializeAsync()]);
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.lastCall?.[0].url).toBe('/api/auth/me');
    expect(store.state).toEqual({ status: AuthStatus.Authenticated, user, access });
  });

  it('reads the token published by another tab while waiting for the lock', async () => {
    vi.stubGlobal('navigator', {
      locks: {
        request: async (name: string, restore: () => Promise<void>) => {
          saveAccessToken(token.accessToken, 900);
          await restore();
        },
      },
    });
    request.mockResolvedValue({ status: 200, data: user });
    await createStore().initializeAsync();
    expect(request.mock.calls.map(([config]) => config.url)).toEqual(['/api/auth/me']);
  });

  it('verifies the replacement after a rejected token', async () => {
    saveAccessToken('a'.repeat(64), 900);
    request
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();
    expect(request.mock.calls.map(([config]) => config.url)).toEqual([
      '/api/auth/me',
      '/api/auth/refresh',
      '/api/auth/me',
    ]);
    expect(request.mock.lastCall?.[0].headers.Authorization).toBe('Bearer ' + token.accessToken);
    expect(store.state.status).toBe(AuthStatus.Authenticated);
    expect(readAccessToken()?.accessToken).toBe(token.accessToken);
  });

  it.each([
    ['damaged JSON', () => localStorage.setItem(accessTokenStorageKey, '{broken')],
    [
      'unexpected fields',
      () =>
        localStorage.setItem(
          accessTokenStorageKey,
          JSON.stringify({
            accessToken: token.accessToken,
            expiresAt: Date.now() + 1000,
            extra: 1,
          }),
        ),
    ],
    [
      'expired record',
      () =>
        localStorage.setItem(
          accessTokenStorageKey,
          JSON.stringify({ accessToken: token.accessToken, expiresAt: Date.now() - 1 }),
        ),
    ],
  ])('drops a %s and restores through the cookie without /me first', async (_, arrange) => {
    arrange();
    request
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();
    expect(request.mock.calls.map(([config]) => config.url)).toEqual([
      '/api/auth/refresh',
      '/api/auth/me',
    ]);
    expect(store.state.status).toBe(AuthStatus.Authenticated);
    expect(readAccessToken()?.accessToken).toBe(token.accessToken);
  });

  it('keeps the restored session in memory when storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    request
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();
    expect(request.mock.calls.map(([config]) => config.url)).toEqual([
      '/api/auth/refresh',
      '/api/auth/me',
    ]);
    expect(store.verifiedUser).toEqual(user);
    vi.restoreAllMocks();
    expect(localStorage.getItem(accessTokenStorageKey)).toBeNull();
  });

  it('does not accept a token that expired while /me was pending', async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] });
    try {
      saveAccessToken(token.accessToken, 1);
      request
        .mockImplementationOnce(async () => {
          vi.setSystemTime(Date.now() + 2000);

          return { status: 200, data: user };
        })
        .mockResolvedValueOnce(unauthorized);
      const store = createStore();
      await store.initializeAsync();
      expect(request.mock.calls.map(([config]) => config.url)).toEqual([
        '/api/auth/me',
        '/api/auth/refresh',
      ]);
      expect(store.state).toEqual({ status: AuthStatus.Anonymous });
    } finally {
      vi.useRealTimers();
    }
  });

  it('stays anonymous when the cookie is missing', async () => {
    request.mockResolvedValue(unauthorized);
    const store = createStore();
    await store.initializeAsync();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.lastCall?.[0].url).toBe('/api/auth/refresh');
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
  });

  it.each(['timeout', 'forbidden', 'invalid response'])(
    'preserves the token on %s without refresh',
    async (failure) => {
      const access = saveAccessToken(token.accessToken, 900);
      if (failure === 'timeout') {
        request.mockRejectedValue(new AxiosError('Timeout', 'ETIMEDOUT'));
      } else if (failure === 'forbidden') {
        request.mockResolvedValue({
          status: 403,
          data: { ...unauthorized.data, status: 403, code: 'FORBIDDEN' },
        });
      } else {
        request.mockResolvedValue({ status: 401, data: {} });
      }

      const store = createStore();
      await store.initializeAsync();
      expect(request).toHaveBeenCalledOnce();
      expect(store.state).toEqual({ status: AuthStatus.Unavailable });
      expect(readAccessToken()).toEqual(access);
    },
  );
});

describe('identity verification after login', () => {
  it.each([
    { response: unauthorized, status: AuthStatus.Anonymous },
    { response: { status: 200, data: { username: 'admin' } }, status: AuthStatus.Unavailable },
  ])('keeps admin UI hidden when verification ends in $status', async ({ response, status }) => {
    const store = createStore();
    request.mockResolvedValueOnce({ status: 200, data: token }).mockResolvedValueOnce(response);
    expect(await store.loginAsync(() => ({ username: 'admin', password: 'example' }))).toBe(false);
    expect(store.verifiedUser).toBeNull();
    expect(store.state.status).toBe(status);
    expect(request.mock.calls.map(([config]) => config.url)).toEqual([
      '/api/auth/login',
      '/api/auth/me',
    ]);
  });
});

describe('logout', () => {
  async function authenticatedStore() {
    const access = saveAccessToken(token.accessToken, 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();

    return { store, access };
  }

  it('clears the token and identity after a confirmed logout', async () => {
    const { store } = await authenticatedStore();
    request.mockResolvedValueOnce({ status: 204, data: '' });
    expect(await store.logoutAsync()).toBe(LogoutResult.SignedOut);
    expect(request.mock.lastCall?.[0]).toMatchObject({
      method: 'post',
      url: '/api/auth/logout',
    });
    expect(request.mock.lastCall?.[0].headers.Authorization).toBe('Bearer ' + token.accessToken);
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
    expect(readAccessToken()).toBeNull();
  });

  it('keeps the session when the server reports a conflict', async () => {
    const { store, access } = await authenticatedStore();
    request.mockResolvedValueOnce({
      status: 409,
      data: {
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        code: 'AUTH_SESSION_CONFLICT',
      },
    });
    expect(await store.logoutAsync()).toBe(LogoutResult.Conflict);
    expect(store.verifiedUser).toEqual(user);
    expect(readAccessToken()).toEqual(access);
  });

  it.each(['network', 'timeout'])(
    'clears local state after an unconfirmed %s logout',
    async (failure) => {
      const { store } = await authenticatedStore();
      if (failure === 'network') {
        request.mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
      } else {
        request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'));
      }

      expect(await store.logoutAsync()).toBe(LogoutResult.Unconfirmed);
      expect(store.state).toEqual({ status: AuthStatus.Anonymous });
      expect(readAccessToken()).toBeNull();
    },
  );

  it('shares one logout request for concurrent callers', async () => {
    const { store } = await authenticatedStore();
    request.mockResolvedValueOnce({ status: 204, data: '' });
    await expect(Promise.all([store.logoutAsync(), store.logoutAsync()])).resolves.toEqual([
      LogoutResult.SignedOut,
      LogoutResult.SignedOut,
    ]);
    expect(request.mock.calls.filter(([config]) => config.url === '/api/auth/logout')).toHaveLength(
      1,
    );
  });
});

describe('session refresh', () => {
  const rotated = { accessToken: 'c'.repeat(64), expiresIn: 600 };

  async function signedInStore() {
    saveAccessToken(token.accessToken, 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();

    return store;
  }

  it('replaces the whole record through the cookie and keeps the identity', async () => {
    const store = await signedInStore();
    request.mockResolvedValueOnce({ status: 200, data: rotated });
    const before = Date.now();
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.Refreshed);
    const config = request.mock.lastCall?.[0];
    if (!config) {
      throw new Error('Missing request');
    }

    expect(config.url).toBe('/api/auth/refresh');
    expect(config.withCredentials).toBe(true);
    expect(config.headers.Authorization).toBeUndefined();
    const stored = readAccessToken();
    expect(stored?.accessToken).toBe(rotated.accessToken);
    expect(stored?.expiresAt).toBeGreaterThanOrEqual(before + 600_000);
    expect(stored?.expiresAt).toBeLessThanOrEqual(Date.now() + 600_000);
    expect(store.state).toEqual({ status: AuthStatus.Authenticated, user, access: stored });
  });

  it('signs out locally after a rejected refresh', async () => {
    const store = await signedInStore();
    request.mockResolvedValueOnce(unauthorized);
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.SignedOut);
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
    expect(readAccessToken()).toBeNull();
  });

  it('signs out when the server returns an unusable lifetime', async () => {
    const store = await signedInStore();
    request.mockResolvedValueOnce({ status: 200, data: { ...rotated, expiresIn: 0 } });
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.SignedOut);
    expect(store.state.status).toBe(AuthStatus.Anonymous);
  });

  it('keeps the state and does not retry when the response is lost', async () => {
    const store = await signedInStore();
    const before = store.state;
    request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'));
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.Unavailable);
    expect(request).toHaveBeenCalledTimes(2);
    expect(store.state).toEqual(before);
  });

  it('shares one refresh request between concurrent callers', async () => {
    const store = await signedInStore();
    request.mockResolvedValueOnce({ status: 200, data: rotated });
    await expect(
      Promise.all([store.refreshSessionAsync(), store.refreshSessionAsync()]),
    ).resolves.toEqual([RefreshResult.Refreshed, RefreshResult.Refreshed]);
    expect(
      request.mock.calls.filter(([config]) => config.url === '/api/auth/refresh'),
    ).toHaveLength(1);
  });

  it('starts a new refresh after the previous one settled', async () => {
    const store = await signedInStore();
    request
      .mockResolvedValueOnce({ status: 200, data: rotated })
      .mockResolvedValueOnce({ status: 200, data: { ...rotated, accessToken: 'd'.repeat(64) } });
    await store.refreshSessionAsync();
    await store.refreshSessionAsync();
    expect(
      request.mock.calls.filter(([config]) => config.url === '/api/auth/refresh'),
    ).toHaveLength(2);
    expect(readAccessToken()?.accessToken).toBe('d'.repeat(64));
  });

  it('drops a late refresh that finishes after logout', async () => {
    const store = await signedInStore();
    let finish: (value: { status: number; data: unknown }) => void = () => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const pending = store.refreshSessionAsync();
    request.mockResolvedValueOnce({ status: 204, data: '' });
    await store.logoutAsync();
    finish({ status: 200, data: rotated });
    expect(await pending).toBe(RefreshResult.SignedOut);
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
    expect(readAccessToken()).toBeNull();
  });
});

describe('protected requests', () => {
  const rotated = { accessToken: 'c'.repeat(64), expiresIn: 600 };
  const forbidden = {
    status: 403,
    data: { type: 'about:blank', title: 'Forbidden', status: 403, code: 'FORBIDDEN' },
  };
  const urls = () => request.mock.calls.map(([config]) => config.url);
  const bearers = () =>
    request.mock.calls
      .filter(([config]) => config.url === '/api/auth/me')
      .map(([config]) => config.headers.Authorization);

  async function signedInStore() {
    saveAccessToken(token.accessToken, 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();
    request.mockClear();

    return store;
  }

  it('refreshes once after 401 and repeats with the new token', async () => {
    const store = await signedInStore();
    request
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce({ status: 200, data: rotated })
      .mockResolvedValueOnce({ status: 200, data: user });
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).resolves.toEqual(user);
    expect(urls()).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
    expect(bearers()).toEqual(['Bearer ' + token.accessToken, 'Bearer ' + rotated.accessToken]);
  });

  it('does not loop when the repeated request is rejected again', async () => {
    const store = await signedInStore();
    request
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce({ status: 200, data: rotated })
      .mockResolvedValueOnce(unauthorized);
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).rejects.toMatchObject({
      status: 401,
    });
    expect(urls()).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
  });

  it.each([
    ['403', () => request.mockResolvedValueOnce(forbidden)],
    ['timeout', () => request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'))],
  ])('passes %s through without refreshing', async (_, arrange) => {
    const store = await signedInStore();
    arrange();
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).rejects.toBeInstanceOf(ApiError);
    expect(urls()).toEqual(['/api/auth/me']);
    expect(store.state.status).toBe(AuthStatus.Authenticated);
  });

  it('signs out without repeating when the refresh is rejected', async () => {
    const store = await signedInStore();
    request.mockResolvedValueOnce(unauthorized).mockResolvedValueOnce(unauthorized);
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).rejects.toMatchObject({
      status: 401,
    });
    expect(urls()).toEqual(['/api/auth/me', '/api/auth/refresh']);
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
  });

  it('does not repeat after a lost refresh response', async () => {
    const store = await signedInStore();
    request
      .mockResolvedValueOnce(unauthorized)
      .mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'));
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).rejects.toMatchObject({
      status: 401,
    });
    expect(urls()).toEqual(['/api/auth/me', '/api/auth/refresh']);
  });

  it('shares one refresh between concurrent 401 responses', async () => {
    const store = await signedInStore();
    request.mockImplementation(async (config) => {
      if (config.url === '/api/auth/refresh') {
        return { status: 200, data: rotated };
      }

      return config.headers.Authorization === 'Bearer ' + rotated.accessToken
        ? { status: 200, data: user }
        : unauthorized;
    });
    await expect(
      Promise.all([
        store.runAuthenticatedAsync(getCurrentUserAsync),
        store.runAuthenticatedAsync(getCurrentUserAsync),
      ]),
    ).resolves.toEqual([user, user]);
    expect(urls().filter((url) => url === '/api/auth/refresh')).toHaveLength(1);
  });

  it('does not repeat when logout happens during the request', async () => {
    const store = await signedInStore();
    let finish: (value: { status: number; data: unknown }) => void = () => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const pending = store.runAuthenticatedAsync(getCurrentUserAsync);
    request.mockResolvedValueOnce({ status: 204, data: '' });
    await store.logoutAsync();
    finish(unauthorized);
    await expect(pending).rejects.toMatchObject({ status: 401 });
    expect(urls()).toEqual(['/api/auth/me', '/api/auth/logout']);
  });

  it('rejects without a request when nobody is signed in', async () => {
    request.mockResolvedValueOnce(unauthorized);
    const store = createStore();
    await store.initializeAsync();
    request.mockClear();
    await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).rejects.toMatchObject({
      status: 401,
    });
    expect(request).not.toHaveBeenCalled();
  });
});

describe('cross-tab coordination', () => {
  const rotated = { accessToken: 'c'.repeat(64), expiresIn: 600 };
  const otherUser = { ...user, id: '01936abc-7def-7000-8000-000000000002', username: 'second' };
  const urls = () => request.mock.calls.map(([config]) => config.url);
  const record = (accessToken: string) =>
    JSON.stringify({ accessToken, expiresAt: Date.now() + 600_000 });

  async function signedInStore() {
    saveAccessToken(token.accessToken, 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    const store = createStore();
    await store.initializeAsync();
    request.mockClear();

    return store;
  }

  it('holds library-auth for startup, login, refresh and logout', async () => {
    const names = stubLocks();
    request.mockResolvedValueOnce(unauthorized);
    const store = createStore();
    await store.initializeAsync();
    request
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user })
      .mockResolvedValueOnce({ status: 200, data: rotated })
      .mockResolvedValueOnce({ status: 204, data: '' });
    expect(await store.loginAsync(() => ({ username: 'admin', password: 'example' }))).toBe(true);
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.Refreshed);
    expect(await store.logoutAsync()).toBe(LogoutResult.SignedOut);
    expect(names).toEqual(['library-auth', 'library-auth', 'library-auth', 'library-auth']);
  });

  it('reuses a token another tab rotated while this tab waited for the lock', async () => {
    const store = await signedInStore();
    vi.stubGlobal('navigator', {
      locks: {
        request: async (_: string, task: () => Promise<unknown>) => {
          localStorage.setItem(accessTokenStorageKey, record(rotated.accessToken));

          return task();
        },
      },
    });
    expect(await store.refreshSessionAsync()).toBe(RefreshResult.Refreshed);
    expect(request).not.toHaveBeenCalled();
    expect(store.state.status === AuthStatus.Authenticated && store.state.access.accessToken).toBe(
      rotated.accessToken,
    );
  });

  it('lets logout wait for a running refresh and then use the rotated token', async () => {
    const store = await signedInStore();
    stubLocks();
    let finish: (value: { status: number; data: unknown }) => void = () => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const refreshing = store.refreshSessionAsync();
    request.mockResolvedValueOnce({ status: 204, data: '' });
    const loggingOut = store.logoutAsync();
    await Promise.resolve();
    expect(urls()).toEqual(['/api/auth/refresh']);
    finish({ status: 200, data: rotated });
    expect(await refreshing).toBe(RefreshResult.Refreshed);
    expect(await loggingOut).toBe(LogoutResult.SignedOut);
    expect(request.mock.lastCall?.[0].headers.Authorization).toBe('Bearer ' + rotated.accessToken);
    expect(readAccessToken()).toBeNull();
  });

  it('follows a logout in another tab without a request', async () => {
    const store = await signedInStore();
    publishFromOtherTab(null);
    await flushPromises();
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
    expect(request).not.toHaveBeenCalled();
  });

  it('verifies a login from another tab before showing the identity', async () => {
    request.mockResolvedValueOnce(unauthorized);
    const store = createStore();
    await store.initializeAsync();
    request.mockClear();
    request.mockResolvedValueOnce({ status: 200, data: otherUser });
    publishFromOtherTab(record(rotated.accessToken));
    expect(store.verifiedUser).toBeNull();
    await flushPromises();
    expect(urls()).toEqual(['/api/auth/me']);
    expect(request.mock.lastCall?.[0].headers.Authorization).toBe('Bearer ' + rotated.accessToken);
    expect(store.verifiedUser).toEqual(otherUser);
  });

  it('ignores a verification that a newer change already replaced', async () => {
    const store = await signedInStore();
    let finish: (value: { status: number; data: unknown }) => void = () => undefined;
    request.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    publishFromOtherTab(record(rotated.accessToken));
    publishFromOtherTab(null);
    finish({ status: 200, data: otherUser });
    await flushPromises();
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
  });

  it('ignores unrelated keys and its own unchanged token', async () => {
    const store = await signedInStore();
    localStorage.setItem('unrelated', '1');
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'unrelated', storageArea: localStorage }),
    );
    window.dispatchEvent(
      new StorageEvent('storage', { key: accessTokenStorageKey, storageArea: localStorage }),
    );
    await flushPromises();
    expect(request).not.toHaveBeenCalled();
    expect(store.verifiedUser).toEqual(user);
    localStorage.removeItem('unrelated');
  });
});

describe('session edge cases', () => {
  it('refreshes a locally expired token before sending a protected request', async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ['Date'] });
    try {
      saveAccessToken(token.accessToken, 900);
      request.mockResolvedValueOnce({ status: 200, data: user });
      const store = createStore();
      await store.initializeAsync();
      vi.setSystemTime(Date.now() + 901_000);
      request.mockClear();
      const rotated = { accessToken: 'c'.repeat(64), expiresIn: 600 };
      request
        .mockResolvedValueOnce({ status: 200, data: rotated })
        .mockResolvedValueOnce({ status: 200, data: user });
      await expect(store.runAuthenticatedAsync(getCurrentUserAsync)).resolves.toEqual(user);
      expect(request.mock.calls.map(([config]) => config.url)).toEqual([
        '/api/auth/refresh',
        '/api/auth/me',
      ]);
      expect(request.mock.lastCall?.[0].headers.Authorization).toBe(
        'Bearer ' + rotated.accessToken,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows a fresh login after an outage at startup', async () => {
    request.mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
    const store = createStore();
    await store.initializeAsync();
    expect(store.state).toEqual({ status: AuthStatus.Unavailable });
    request
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user });
    expect(await store.loginAsync(() => ({ username: 'admin', password: 'example' }))).toBe(true);
    expect(store.verifiedUser).toEqual(user);
  });

  it('works without Web Locks', async () => {
    expect(navigator.locks).toBeUndefined();
    request
      .mockResolvedValueOnce(unauthorized)
      .mockResolvedValueOnce({ status: 200, data: token })
      .mockResolvedValueOnce({ status: 200, data: user })
      .mockResolvedValueOnce({ status: 204, data: '' });
    const store = createStore();
    await store.initializeAsync();
    expect(await store.loginAsync(() => ({ username: 'admin', password: 'example' }))).toBe(true);
    expect(await store.logoutAsync()).toBe(LogoutResult.SignedOut);
    expect(store.state).toEqual({ status: AuthStatus.Anonymous });
  });
});
