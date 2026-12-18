import { defineStore } from 'pinia'
import { inject, ref } from 'vue'

import { anonymousApiKey } from '@/api/api'
import {
  createBookAsync as requestCreateBookAsync,
  deleteBookAsync as requestDeleteBookAsync,
  getBookAsync,
  getBooksAsync,
  getBooksForPrintAsync,
  exportBooksAsync as requestExportBooksAsync,
  importBooksAsync as requestImportBooksAsync,
  updateBookAsync as requestUpdateBookAsync,
} from '@/api/services/books.service'
import { getCapabilitiesAsync } from '@/api/services/capabilities.service'
import type { BookDetail } from '@/model/dto/book-detail.response'
import type { BooksQuery } from '@/model/dto/book-list.request'
import type { BookList } from '@/model/dto/book-list.response'
import type { Capabilities } from '@/model/dto/capabilities.response'
import type { BookWriteRequest } from '@/model/dto/book-write.request'
import { useAuthStore } from '@/stores/auth.store'

type BookDetailState =
  { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; book: BookDetail }

export const useBooksStore = defineStore('books', () => {
  const api = inject(anonymousApiKey)
  if (!api) throw new Error('Missing anonymous API')

  const auth = useAuthStore()
  const capabilities = ref<Capabilities | null>(null)
  const capabilitiesFailed = ref(false)
  const catalog = ref<BookList | null>(null)
  const catalogLoading = ref(false)
  const catalogFailed = ref(false)
  const detail = ref<BookDetailState | null>(null)
  let catalogRequest: AbortController | undefined
  let detailRequest: AbortController | undefined

  const loadCapabilitiesAsync = async (signal: AbortSignal) => {
    capabilities.value = null
    capabilitiesFailed.value = false
    try {
      const result = await getCapabilitiesAsync(api, { signal })
      if (!signal.aborted) capabilities.value = result
    } catch {
      if (!signal.aborted) capabilitiesFailed.value = true
    }
  }

  function cancelCatalogRequest() {
    catalogRequest?.abort()
    catalogRequest = undefined
    catalogLoading.value = false
  }

  const loadCatalogAsync = async (query: BooksQuery) => {
    cancelCatalogRequest()
    catalogRequest = new AbortController()
    const { signal } = catalogRequest
    catalog.value = null
    catalogLoading.value = true
    catalogFailed.value = false
    try {
      const result = await getBooksAsync(api, query, { signal })
      if (!signal.aborted) catalog.value = result
    } catch {
      if (!signal.aborted) catalogFailed.value = true
    } finally {
      if (!signal.aborted) {
        catalogRequest = undefined
        catalogLoading.value = false
      }
    }
  }

  const loadPrintBooksAsync = (query: BooksQuery, signal: AbortSignal) =>
    getBooksForPrintAsync(api, query, { signal })

  function cancelDetailRequest() {
    detailRequest?.abort()
    detailRequest = undefined
  }

  function clearDetail() {
    cancelDetailRequest()
    detail.value = null
  }

  const loadDetailAsync = async (id: string) => {
    cancelDetailRequest()
    detailRequest = new AbortController()
    const { signal } = detailRequest
    detail.value = { status: 'loading' }
    try {
      const book = await getBookAsync(api, id, { signal })
      if (signal.aborted) return
      detail.value = book ? { status: 'ready', book } : { status: 'missing' }
    } catch {
      if (!signal.aborted) detail.value = { status: 'error' }
    } finally {
      if (!signal.aborted) detailRequest = undefined
    }
  }

  // Writes go through the auth store so a rejected token gets one safe refresh and repeat.
  const createBookAsync = (book: BookWriteRequest) =>
    auth.runAuthenticatedAsync((authenticatedApi) => requestCreateBookAsync(authenticatedApi, book))

  const updateBookAsync = async (id: string, book: BookWriteRequest) => {
    const updated = await auth.runAuthenticatedAsync((authenticatedApi) =>
      requestUpdateBookAsync(authenticatedApi, id, book),
    )
    if (detail.value?.status === 'ready' && detail.value.book.id === id) {
      detail.value = { status: 'ready', book: updated }
    }
    return updated
  }

  const deleteBookAsync = (id: string) =>
    auth.runAuthenticatedAsync((authenticatedApi) => requestDeleteBookAsync(authenticatedApi, id))

  const importBooksAsync = (file: Blob) =>
    auth.runAuthenticatedAsync((authenticatedApi) =>
      requestImportBooksAsync(authenticatedApi, file),
    )

  const exportBooksAsync = (query: BooksQuery) =>
    auth.runAuthenticatedAsync((authenticatedApi) =>
      requestExportBooksAsync(authenticatedApi, query),
    )

  return {
    exportBooksAsync,
    createBookAsync,
    updateBookAsync,
    deleteBookAsync,
    importBooksAsync,
    capabilities,
    capabilitiesFailed,
    loadCapabilitiesAsync,
    catalog,
    catalogLoading,
    catalogFailed,
    loadCatalogAsync,
    loadPrintBooksAsync,
    cancelCatalogRequest,
    detail,
    loadDetailAsync,
    cancelDetailRequest,
    clearDetail,
  }
})
