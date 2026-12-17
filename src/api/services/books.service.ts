import axios from 'axios'
import * as v from 'valibot'

import { bookIdSchema, bookDetailSchema, type BookDetail } from '@/api/dto/book-detail.response'

const missingBook = v.object({ code: v.literal('NOT_FOUND') })

export async function getBookAsync(
  apiOrigin: string,
  id: string,
  signal: AbortSignal,
): Promise<BookDetail | null> {
  // Reject invalid IDs locally, including reserved paths such as /api/books/print.
  if (!v.is(bookIdSchema, id)) return null

  const { status, data } = await axios.get<unknown>(`/api/books/${id}`, {
    baseURL: apiOrigin,
    signal,
    timeout: 30000,
    validateStatus: (status) => status === 200 || status === 404,
  })

  if (status === 404) {
    v.parse(missingBook, data)
    return null
  }

  return v.parse(bookDetailSchema, data)
}
