import * as v from 'valibot';
import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';

import { AnonymousApi, AuthenticatedApi } from '@/api/api';
import { createAccountService, createSessionService } from '@/api/services/auth.service';
import { createStatisticsService } from '@/api/services/statistics.service';

import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();
const origin = 'http://localhost:8080';
const token = { accessToken: 'a'.repeat(64), expiresIn: 900 };
let anonymous: AnonymousApi;
let authenticated: AuthenticatedApi;

beforeEach(() => {
  anonymous = new AnonymousApi(origin);
  authenticated = new AuthenticatedApi(origin, token.accessToken);
});

describe('authentication services', () => {
  it('sends only login fields as JSON and preserves password whitespace', async () => {
    const credentials = { username: 'admin', password: ' test ' };
    const input = { ...credentials, extra: true };
    request.mockResolvedValue({ status: 200, data: { ...token, extra: true } });
    await expect(createSessionService(anonymous).loginAsync(input)).resolves.toEqual(token);
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({
      baseURL: origin,
      method: 'post',
      url: '/api/auth/login',
      withCredentials: true,
      data: JSON.stringify(credentials),
    });
    expect(config?.headers['X-CSRF-Protection']).toBe('1');
    expect(config?.headers.Authorization).toBeUndefined();
  });

  it.each([
    { username: ' ', password: 'test' },
    { username: 'x'.repeat(101), password: 'test' },
    { username: 'admin', password: '' },
  ])('rejects invalid login input before dispatch', async (input) => {
    await expect(createSessionService(anonymous).loginAsync(input)).rejects.toThrow(
      'Invalid login input',
    );
    expect(request).not.toHaveBeenCalled();
  });

  it('rejects invalid origins and paths before dispatch', async () => {
    expect(() => new AnonymousApi(origin + '/api')).toThrow('Invalid API origin');
    for (const path of ['//example.org/api/auth/me', '/api/../auth/me', '/api/auth/me?x=1']) {
      // The test feeds paths the type forbids to prove the runtime guard.
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- invalid input on purpose
      await expect(authenticated.getAsync(path as `/api/${string}`, v.string())).rejects.toThrow(
        'Invalid API path',
      );
    }

    await expect(
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- invalid input on purpose
      authenticated.postAuthAsync('/api/books' as '/api/auth/login', v.string()),
    ).rejects.toThrow('Invalid authentication endpoint');
    expect(request).not.toHaveBeenCalled();
  });

  it('authorizes me and leaves public calls anonymous', async () => {
    const user = {
      id: '01936abc-7def-7000-8000-123456789abc',
      username: 'admin',
      givenNames: 'Jan',
      familyName: 'Novák',
    };
    request
      .mockResolvedValueOnce({ status: 200, data: user })
      .mockResolvedValueOnce({ status: 200, data: { totalBooks: 0 } });
    await expect(createAccountService(authenticated).getCurrentUserAsync()).resolves.toEqual(user);
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({
      method: 'get',
      url: '/api/auth/me',
      baseURL: origin,
      withCredentials: false,
    });
    expect(config?.headers['X-CSRF-Protection']).toBeUndefined();
    expect(config?.headers.Authorization).toBe('Bearer ' + token.accessToken);
    await createStatisticsService(authenticated).getStatisticsAsync();
    expect(request.mock.lastCall?.[0].headers.Authorization).toBeUndefined();
    expect(JSON.stringify(authenticated)).not.toContain(token.accessToken);
  });

  it('refreshes with a cookie and no request body or bearer', async () => {
    request.mockResolvedValue({ status: 200, data: { ...token, expiresIn: 0 } });
    await expect(createSessionService(anonymous).refreshAsync()).resolves.toEqual({
      ...token,
      expiresIn: 0,
    });
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({
      method: 'post',
      url: '/api/auth/refresh',
      withCredentials: true,
    });
    expect(config?.data).toBeUndefined();
    expect(config?.headers['X-CSRF-Protection']).toBe('1');
    expect(config?.headers.Authorization).toBeUndefined();
  });

  it.each([
    { ...token, expiresIn: 901 },
    { ...token, accessToken: 'invalid' },
  ])('rejects invalid token responses', async (data) => {
    request.mockResolvedValue({ status: 200, data });
    await expect(createSessionService(anonymous).refreshAsync()).rejects.toMatchObject({
      kind: 'invalidResponse',
    });
  });

  it('does not retry a refresh after a timeout', async () => {
    request.mockRejectedValue(new AxiosError('Timeout', 'ETIMEDOUT'));
    await expect(createSessionService(anonymous).refreshAsync()).rejects.toMatchObject({
      kind: 'timeout',
    });
    expect(request).toHaveBeenCalledOnce();
  });

  it('accepts 204 for cookie logout with or without an access token', async () => {
    request.mockResolvedValue({ status: 204, data: '' });
    await expect(createSessionService(anonymous).logoutAsync()).resolves.toBeUndefined();
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({
      method: 'post',
      url: '/api/auth/logout',
      withCredentials: true,
    });
    expect(config?.headers['X-CSRF-Protection']).toBe('1');
    expect(config?.headers.Authorization).toBeUndefined();
    await expect(createAccountService(authenticated).logoutAsync()).resolves.toBeUndefined();
    expect(request.mock.lastCall?.[0].headers.Authorization).toBe('Bearer ' + token.accessToken);
  });

  it('preserves session conflict errors for the caller', async () => {
    request.mockResolvedValue({
      status: 409,
      data: { type: 'about:blank', title: 'Conflict', status: 409, code: 'AUTH_SESSION_CONFLICT' },
    });
    await expect(createAccountService(authenticated).logoutAsync()).rejects.toMatchObject({
      status: 409,
      code: 'AUTH_SESSION_CONFLICT',
    });
    expect(request).toHaveBeenCalledOnce();
  });
});
