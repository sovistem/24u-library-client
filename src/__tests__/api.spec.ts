import { AxiosError } from 'axios';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';

import { acceptsBearer, AnonymousApi } from '@/api/api';

import { mockAxiosAdapter } from './axios-adapter.helper';

const schema = v.object({ title: v.string() });
const request = mockAxiosAdapter();
let api: AnonymousApi;

beforeEach(() => {
  api = new AnonymousApi('http://localhost:8080');
});

describe('API responses', () => {
  it('returns only parsed fields and forwards a custom timeout', async () => {
    request.mockResolvedValue({ status: 200, data: { title: 'Duna', extra: true } });
    await expect(api.getAsync('/api/example', schema, { timeout: 500 })).resolves.toEqual({
      title: 'Duna',
    });
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ timeout: 500 }));
  });

  it.each([
    { status: 200, data: { title: 42 } },
    { status: 502, data: '<html>Bad gateway</html>' },
    { status: 404, data: { type: 'about:blank', title: 'Error', status: 500, code: 'NOT_FOUND' } },
  ])('rejects invalid HTTP $status payloads', async (response) => {
    request.mockResolvedValue(response);
    await expect(api.getAsync('/api/example', schema)).rejects.toMatchObject({
      kind: 'invalidResponse',
      status: response.status,
    });
  });

  it('keeps field paths and handles unknown problem codes without exposing server text', async () => {
    const errors = { 'author.familyName': ['REQUIRED'] };
    request.mockResolvedValue({
      status: 422,
      data: {
        type: 'about:blank',
        title: 'Server text',
        status: 422,
        code: 'NEW_CODE',
        errors,
      },
    });
    await expect(api.getAsync('/api/example', schema)).rejects.toMatchObject({
      kind: 'http',
      status: 422,
      code: 'NEW_CODE',
      fieldErrors: errors,
      message: 'http',
    });
  });

  it.each([
    ['ETIMEDOUT', 'timeout'],
    ['ECONNABORTED', 'timeout'],
    ['ERR_NETWORK', 'network'],
  ])('maps %s to %s', async (code, kind) => {
    request.mockRejectedValue(new AxiosError('Transport failure', code));
    await expect(api.getAsync('/api/example', schema)).rejects.toMatchObject({ kind });
  });

  it('discards a response when the caller aborts during the request', async () => {
    const controller = new AbortController();
    request.mockResolvedValue({ status: 200, data: { title: 'Duna' } });
    const pending = api.getAsync('/api/example', schema, { signal: controller.signal });
    expect(request).toHaveBeenCalledOnce();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ kind: 'cancelled' });
  });

  it('cancels a request before dispatch without reporting a network error', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      api.getAsync('/api/example', schema, { signal: controller.signal }),
    ).rejects.toMatchObject({ kind: 'cancelled' });
    expect(request).not.toHaveBeenCalled();
  });
});

describe('Bearer allowlist', () => {
  const bookId = '/api/books/01936abc-7def-7000-8000-123456789abc';

  it.each([
    ['GET', '/api/auth/me'],
    ['GET', '/api/books/export'],
    ['POST', '/api/auth/logout'],
    ['POST', '/api/books'],
    ['POST', '/api/books/import'],
    ['PUT', bookId],
    ['DELETE', bookId],
  ] as const)('sends the token for %s %s', (method, path) => {
    expect(acceptsBearer(method, path)).toBe(true);
  });

  it.each([
    ['GET', '/api/books'],
    ['GET', bookId],
    ['GET', '/api/books/print'],
    ['GET', '/api/statistics'],
    ['GET', '/api/capabilities'],
    ['POST', '/api/auth/login'],
    ['POST', '/api/auth/refresh'],
    ['PUT', '/api/books/import'],
    ['DELETE', '/api/books/not-a-uuid'],
    ['DELETE', bookId + '/x'],
  ] as const)('omits the token for %s %s', (method, path) => {
    expect(acceptsBearer(method, path)).toBe(false);
  });
});
