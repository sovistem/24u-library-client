import * as v from 'valibot'

import type { AnonymousApi, AuthenticatedApi, RequestOptions } from '@/api/api'
import { ApiError } from '@/api/api-error.class'
import { bookDetailSchema, type BookDetail } from '@/model/dto/book-detail.response'
import { bookIdSchema } from '@/model/dto/book-id.schema'
import { bookImportResultSchema, type BookImportResult } from '@/model/dto/book-import.response'
import { bookListQuerySchema, type BooksQuery } from '@/model/dto/book-list.request'
import { bookListSchema, bookPrintSchema, type BookList } from '@/model/dto/book-list.response'
import type { BookWriteRequest } from '@/model/dto/book-write.request'

export async function getBooksAsync(
  api: AnonymousApi,
  query: BooksQuery = {},
  options?: RequestOptions,
): Promise<BookList> {
  const params = v.parse(bookListQuerySchema, query)
  return api.getAsync('/api/books', bookListSchema, { ...options, params })
}

const printQuerySchema = v.pick(bookListQuerySchema, ['search', 'sortBy', 'sortDirection'])

export async function getBooksForPrintAsync(
  api: AnonymousApi,
  query: BooksQuery,
  options?: RequestOptions,
) {
  const params = v.parse(printQuerySchema, query)
  const response = await api.getAsync('/api/books/print', bookPrintSchema, { ...options, params })
  return response.items
}

export async function getBookAsync(
  api: AnonymousApi,
  id: string,
  options?: RequestOptions,
): Promise<BookDetail | null> {
  // Reject invalid IDs locally, including reserved paths such as /api/books/print.
  if (!v.is(bookIdSchema, id)) return null

  try {
    return await api.getAsync(`/api/books/${id}`, bookDetailSchema, options)
  } catch (error) {
    if (ApiError.matches(error, 404, 'NOT_FOUND')) return null
    throw error
  }
}

export function createBookAsync(
  api: AuthenticatedApi,
  book: BookWriteRequest,
  options?: RequestOptions,
): Promise<BookDetail> {
  return api.postAsync('/api/books', bookDetailSchema, {
    ...options,
    body: book,
    expectedStatus: 201,
  })
}

export function updateBookAsync(
  api: AuthenticatedApi,
  id: string,
  book: BookWriteRequest,
  options?: RequestOptions,
): Promise<BookDetail> {
  if (!v.is(bookIdSchema, id)) throw new Error('Invalid book ID')
  return api.putAsync(`/api/books/${id}`, bookDetailSchema, { ...options, body: book })
}

export function deleteBookAsync(
  api: AuthenticatedApi,
  id: string,
  options?: RequestOptions,
): Promise<void> {
  if (!v.is(bookIdSchema, id)) throw new Error('Invalid book ID')
  return api.deleteAsync(`/api/books/${id}`, options)
}

// Same filter and order as print; the server refuses results above the import limits (D-37).
export function exportBooksAsync(
  api: AuthenticatedApi,
  query: BooksQuery,
  options?: RequestOptions,
): Promise<Blob> {
  const params = v.parse(printQuerySchema, query)
  return api.downloadAsync('/api/books/export', { ...options, params })
}

export function importBooksAsync(
  api: AuthenticatedApi,
  file: Blob,
  options?: RequestOptions,
): Promise<BookImportResult> {
  const body = new FormData()
  body.append('file', file)
  return api.postAsync('/api/books/import', bookImportResultSchema, {
    ...options,
    body,
    expectedStatus: 200,
  })
}
