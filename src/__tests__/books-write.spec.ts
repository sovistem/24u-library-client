import { AxiosError } from 'axios';
import * as v from 'valibot';
import { assert, describe, expect, it } from 'vitest';

import { AnonymousApi, AuthenticatedApi } from '@/api/api';
import { createBooksAdminService } from '@/api/services/books.service';
import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();
const origin = 'http://localhost:8080';
const accessToken = 'a'.repeat(64);
const id = '01936abc-7def-7000-8000-123456789abc';
const book = {
  title: 'Duna',
  author: { givenNames: 'Frank', familyName: 'Herbert' },
  publicationYear: 1965,
  annotation: null,
  rating: 4.5,
};
const detail = {
  ...book,
  id,
  createdAt: '2026-01-02T12:34:56.123456Z',
  updatedAt: '2026-01-02T12:34:56.123456Z',
};
const api = () => new AuthenticatedApi(origin, accessToken);

describe('book write services', () => {
  it('creates a book with Bearer, JSON body and 201 without cookies or CSRF', async () => {
    request.mockResolvedValueOnce({ status: 201, data: detail });
    await expect(createBooksAdminService(api()).createBookAsync(book)).resolves.toEqual(detail);
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({ method: 'post', url: '/api/books', withCredentials: false });
    expect(JSON.parse(String(config?.data))).toEqual(book);
    expect(config?.headers.Authorization).toBe('Bearer ' + accessToken);
    expect(config?.headers['X-CSRF-Protection']).toBeUndefined();
  });

  it('treats 200 instead of 201 and a timeout as failures without a retry', async () => {
    request.mockResolvedValueOnce({ status: 200, data: detail });
    await expect(createBooksAdminService(api()).createBookAsync(book)).rejects.toMatchObject({
      kind: 'invalidResponse',
    });
    request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'));
    await expect(createBooksAdminService(api()).createBookAsync(book)).rejects.toMatchObject({
      kind: 'timeout',
    });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('maps duplicates and field errors from Problem Details', async () => {
    request.mockResolvedValueOnce({
      status: 422,
      data: {
        type: 'about:blank',
        title: 'Invalid',
        status: 422,
        code: 'VALIDATION_FAILED',
        errors: { 'author.familyName': ['REQUIRED'] },
      },
    });
    await expect(createBooksAdminService(api()).createBookAsync(book)).rejects.toMatchObject({
      status: 422,
      fieldErrors: { 'author.familyName': ['REQUIRED'] },
    });
  });

  it('updates and deletes only valid book IDs', async () => {
    request.mockResolvedValueOnce({ status: 200, data: detail });
    await createBooksAdminService(api()).updateBookAsync(id, book);
    expect(request.mock.lastCall?.[0]).toMatchObject({ method: 'put', url: `/api/books/${id}` });
    request.mockResolvedValueOnce({ status: 204, data: '' });
    await expect(createBooksAdminService(api()).deleteBookAsync(id)).resolves.toBeUndefined();
    expect(request.mock.lastCall?.[0]).toMatchObject({ method: 'delete', url: `/api/books/${id}` });
    expect(() => createBooksAdminService(api()).deleteBookAsync('print')).toThrow(
      'Invalid book ID',
    );
    expect(() => createBooksAdminService(api()).updateBookAsync('../auth/logout', book)).toThrow(
      'Invalid book ID',
    );
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('uploads the file as multipart field "file" and validates the summary', async () => {
    const result = {
      totalItems: 3,
      importedItems: 1,
      duplicateItems: 1,
      invalidItems: 1,
      errors: [{ index: 2, code: 'VALIDATION_FAILED', errors: { title: ['REQUIRED'] } }],
    };
    request.mockResolvedValueOnce({ status: 200, data: result });
    const file = new File(['{}'], 'books.json', { type: 'application/json' });
    await expect(createBooksAdminService(api()).importBooksAsync(file)).resolves.toEqual(result);
    const data = request.mock.lastCall?.[0].data;
    expect(data).toBeInstanceOf(FormData);
    assert(data instanceof FormData);
    expect(data.get('file')).toBeInstanceOf(File);

    request.mockResolvedValueOnce({ status: 200, data: { ...result, totalItems: 4 } });
    await expect(createBooksAdminService(api()).importBooksAsync(file)).rejects.toMatchObject({
      kind: 'invalidResponse',
    });
  });

  it('downloads the export as a Blob with Bearer and the print filter', async () => {
    const file = new Blob(['{"schemaVersion":1,"books":[]}'], { type: 'application/octet-stream' });
    request.mockResolvedValueOnce({ status: 200, data: file });
    await expect(
      createBooksAdminService(api()).exportBooksAsync({
        search: 'Čapek',
        sortBy: 'title',
        sortDirection: 'desc',
        page: 3,
      }),
    ).resolves.toBe(file);
    const config = request.mock.lastCall?.[0];
    expect(config).toMatchObject({ method: 'get', url: '/api/books/export', responseType: 'blob' });
    expect(config?.params).toEqual({ search: 'Čapek', sortBy: 'title', sortDirection: 'desc' });
    expect(config?.headers.Authorization).toBe('Bearer ' + accessToken);
  });

  it('decodes Problem Details from a Blob error body', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Too large',
      status: 422,
      code: 'EXPORT_LIMIT_EXCEEDED',
    };
    request.mockResolvedValueOnce({ status: 422, data: new Blob([JSON.stringify(problem)]) });
    await expect(createBooksAdminService(api()).exportBooksAsync({})).rejects.toMatchObject({
      status: 422,
      code: 'EXPORT_LIMIT_EXCEEDED',
    });
  });

  it('never lets an anonymous client send a write', async () => {
    // Calls a write method on an anonymous client on purpose to prove the runtime guard.
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- wrong client on purpose
    const anonymous = new AnonymousApi(origin) as unknown as AuthenticatedApi;
    await expect(
      AuthenticatedApi.prototype.postAsync.call(anonymous, '/api/books', v.unknown(), {
        body: book,
        expectedStatus: 201,
      }),
    ).rejects.toThrow('Invalid write endpoint');
    expect(request).not.toHaveBeenCalled();
  });
});
