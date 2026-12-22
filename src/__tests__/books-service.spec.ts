import { ValiError } from 'valibot';
import { describe, expect, it } from 'vitest';

import { AnonymousApi } from '@/api/api';
import { createBooksService } from '@/api/services/books.service';

import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();
const origin = 'http://localhost:8080';
const book = {
  id: '01936abc-7def-7000-8000-123456789abc',
  title: 'Duna',
  author: { givenNames: 'Frank', familyName: 'Herbert' },
  publicationYear: 1965,
  rating: 4.5,
};

describe('GET /api/books', () => {
  it('uses catalog defaults and accepts an empty page', async () => {
    const data = { items: [], pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 } };
    request.mockResolvedValue({ status: 200, data });
    await expect(createBooksService(new AnonymousApi(origin)).getBooksAsync()).resolves.toEqual(
      data,
    );
    expect(request).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        method: 'get',
        url: '/api/books',
        params: { page: 1, pageSize: 10, sortBy: 'title', sortDirection: 'asc' },
      }),
    );
  });

  it('passes validated filters, sorting and cancellation to Axios', async () => {
    const query = {
      search: '  Duna & Čapek  ',
      page: 2,
      pageSize: 100,
      sortBy: 'author',
      sortDirection: 'desc',
    } as const;
    const signal = new AbortController().signal;
    const data = {
      items: [book],
      pagination: { page: 2, pageSize: 100, totalItems: 101, totalPages: 2 },
    };
    request.mockResolvedValue({ status: 200, data });
    await expect(
      createBooksService(new AnonymousApi(origin)).getBooksAsync(query, { signal }),
    ).resolves.toEqual(data);
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        params: { ...query, search: 'Duna & Čapek' },
        signal,
      }),
    );
  });

  it.each([{ page: 0 }, { pageSize: 101 }, { search: '📖'.repeat(256) }])(
    'rejects invalid parameters before dispatch',
    async (query) => {
      await expect(
        createBooksService(new AnonymousApi(origin)).getBooksAsync(query),
      ).rejects.toBeInstanceOf(ValiError);
      expect(request).not.toHaveBeenCalled();
    },
  );

  it('accepts unrated books and rejects invalid ratings', async () => {
    const api = new AnonymousApi(origin);
    const pagination = { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 };
    const data = { items: [{ ...book, rating: null }], pagination };
    request.mockResolvedValueOnce({ status: 200, data });
    await expect(createBooksService(api).getBooksAsync()).resolves.toEqual(data);
    request.mockResolvedValueOnce({
      status: 200,
      data: { items: [{ ...book, rating: 4.2 }], pagination },
    });
    await expect(createBooksService(api).getBooksAsync()).rejects.toMatchObject({
      kind: 'invalidResponse',
    });
  });
});
