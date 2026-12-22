import * as v from 'valibot';

import type { AnonymousApi, AuthenticatedApi, RequestOptions } from '@/api/api';
import { ApiError } from '@/api/api-error.class';
import { bookDetailSchema, type BookDetail } from '@/model/dto/book-detail.response';
import { bookIdSchema } from '@/model/dto/book-id.schema';
import { bookImportResultSchema, type BookImportResult } from '@/model/dto/book-import.response';
import { bookListQuerySchema, type BooksQuery } from '@/model/dto/book-list.request';
import { bookListSchema, bookPrintSchema, type BookList } from '@/model/dto/book-list.response';
import type { BookWriteRequest } from '@/model/dto/book-write.request';

const printQuerySchema = v.pick(bookListQuerySchema, ['search', 'sortBy', 'sortDirection']);

function assertBookId(id: string) {
  if (!v.is(bookIdSchema, id)) {
    throw new Error('Invalid book ID');
  }
}

/** Public reads. */
export function createBooksService(api: AnonymousApi) {
  return {
    async getBooksAsync(query: BooksQuery = {}, options?: RequestOptions): Promise<BookList> {
      const params = v.parse(bookListQuerySchema, query);

      return api.getAsync('/api/books', bookListSchema, { ...options, params });
    },

    async getBooksForPrintAsync(query: BooksQuery, options?: RequestOptions) {
      const params = v.parse(printQuerySchema, query);
      const response = await api.getAsync('/api/books/print', bookPrintSchema, {
        ...options,
        params,
      });

      return response.items;
    },

    async getBookAsync(id: string, options?: RequestOptions): Promise<BookDetail | null> {
      // Reject invalid IDs locally, including reserved paths such as /api/books/print.
      if (!v.is(bookIdSchema, id)) {
        return null;
      }

      try {
        return await api.getAsync(`/api/books/${id}`, bookDetailSchema, options);
      } catch (error) {
        if (ApiError.matches(error, 404, 'NOT_FOUND')) {
          return null;
        }

        throw error;
      }
    },
  };
}

/** Writes, import and export; these need a signed-in admin. */
export function createBooksAdminService(api: AuthenticatedApi) {
  return {
    createBookAsync(book: BookWriteRequest, options?: RequestOptions): Promise<BookDetail> {
      return api.postAsync('/api/books', bookDetailSchema, {
        ...options,
        body: book,
        expectedStatus: 201,
      });
    },

    updateBookAsync(
      id: string,
      book: BookWriteRequest,
      options?: RequestOptions,
    ): Promise<BookDetail> {
      assertBookId(id);

      return api.putAsync(`/api/books/${id}`, bookDetailSchema, { ...options, body: book });
    },

    deleteBookAsync(id: string, options?: RequestOptions): Promise<void> {
      assertBookId(id);

      return api.deleteAsync(`/api/books/${id}`, options);
    },

    // Same filter and order as print; the server refuses results above the import limits (D-37).
    exportBooksAsync(query: BooksQuery, options?: RequestOptions): Promise<Blob> {
      const params = v.parse(printQuerySchema, query);

      return api.downloadAsync('/api/books/export', { ...options, params });
    },

    importBooksAsync(file: Blob, options?: RequestOptions): Promise<BookImportResult> {
      const body = new FormData();
      body.append('file', file);

      return api.postAsync('/api/books/import', bookImportResultSchema, {
        ...options,
        body,
        expectedStatus: 200,
      });
    },
  };
}
