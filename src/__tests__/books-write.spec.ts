import { AxiosError } from 'axios'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

import { AnonymousApi, AuthenticatedApi } from '@/api/api'
import {
  createBookAsync,
  deleteBookAsync,
  importBooksAsync,
  updateBookAsync,
} from '@/api/services/books.service'
import { mockAxiosAdapter } from './axios-adapter.helper'

const request = mockAxiosAdapter()
const origin = 'http://localhost:8080'
const accessToken = 'a'.repeat(64)
const id = '01936abc-7def-7000-8000-123456789abc'
const book = {
  title: 'Duna',
  author: { givenNames: 'Frank', familyName: 'Herbert' },
  publicationYear: 1965,
  annotation: null,
  rating: 4.5,
}
const detail = {
  ...book,
  id,
  createdAt: '2026-01-02T12:34:56.123456Z',
  updatedAt: '2026-01-02T12:34:56.123456Z',
}
const api = () => new AuthenticatedApi(origin, accessToken)

describe('book write services', () => {
  it('creates a book with Bearer, JSON body and 201 without cookies or CSRF', async () => {
    request.mockResolvedValueOnce({ status: 201, data: detail })
    await expect(createBookAsync(api(), book)).resolves.toEqual(detail)
    const config = request.mock.lastCall?.[0]
    expect(config).toMatchObject({ method: 'post', url: '/api/books', withCredentials: false })
    expect(JSON.parse(String(config?.data))).toEqual(book)
    expect(config?.headers.Authorization).toBe('Bearer ' + accessToken)
    expect(config?.headers['X-CSRF-Protection']).toBeUndefined()
  })

  it('treats 200 instead of 201 and a timeout as failures without a retry', async () => {
    request.mockResolvedValueOnce({ status: 200, data: detail })
    await expect(createBookAsync(api(), book)).rejects.toMatchObject({ kind: 'invalidResponse' })
    request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'))
    await expect(createBookAsync(api(), book)).rejects.toMatchObject({ kind: 'timeout' })
    expect(request).toHaveBeenCalledTimes(2)
  })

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
    })
    await expect(createBookAsync(api(), book)).rejects.toMatchObject({
      status: 422,
      fieldErrors: { 'author.familyName': ['REQUIRED'] },
    })
  })

  it('updates and deletes only valid book IDs', async () => {
    request.mockResolvedValueOnce({ status: 200, data: detail })
    await updateBookAsync(api(), id, book)
    expect(request.mock.lastCall?.[0]).toMatchObject({ method: 'put', url: `/api/books/${id}` })
    request.mockResolvedValueOnce({ status: 204, data: '' })
    await expect(deleteBookAsync(api(), id)).resolves.toBeUndefined()
    expect(request.mock.lastCall?.[0]).toMatchObject({ method: 'delete', url: `/api/books/${id}` })
    expect(() => deleteBookAsync(api(), 'print')).toThrow('Invalid book ID')
    expect(() => updateBookAsync(api(), '../auth/logout', book)).toThrow('Invalid book ID')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('uploads the file as multipart field "file" and validates the summary', async () => {
    const result = {
      totalItems: 3,
      importedItems: 1,
      duplicateItems: 1,
      invalidItems: 1,
      errors: [{ index: 2, code: 'VALIDATION_FAILED', errors: { title: ['REQUIRED'] } }],
    }
    request.mockResolvedValueOnce({ status: 200, data: result })
    const file = new File(['{}'], 'books.json', { type: 'application/json' })
    await expect(importBooksAsync(api(), file)).resolves.toEqual(result)
    const data = request.mock.lastCall?.[0].data
    expect(data).toBeInstanceOf(FormData)
    expect((data as FormData).get('file')).toBeInstanceOf(File)

    request.mockResolvedValueOnce({ status: 200, data: { ...result, totalItems: 4 } })
    await expect(importBooksAsync(api(), file)).rejects.toMatchObject({ kind: 'invalidResponse' })
  })

  it('never lets an anonymous client send a write', async () => {
    const anonymous = new AnonymousApi(origin) as unknown as AuthenticatedApi
    await expect(
      AuthenticatedApi.prototype.postAsync.call(anonymous, '/api/books', v.unknown(), {
        body: book,
        expectedStatus: 201,
      }),
    ).rejects.toThrow('Invalid write endpoint')
    expect(request).not.toHaveBeenCalled()
  })
})
