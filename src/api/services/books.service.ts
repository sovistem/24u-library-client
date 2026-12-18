import * as v from 'valibot'

import type { AnonymousApi, RequestOptions } from '@/api/api'
import { ApiError } from '@/api/api-error.class'
import { bookIdSchema, bookDetailSchema, type BookDetail } from '@/model/dto/book-detail.response'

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
    if (error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND') {
      return null
    }
    throw error
  }
}
