import { defineStore } from 'pinia'
import { inject, ref } from 'vue'

import { anonymousApiKey } from '@/api/api'
import { createBooksAdminService, createBooksService } from '@/api/services/books.service'
import { createCapabilitiesService } from '@/api/services/capabilities.service'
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
  const booksService = createBooksService(api)
  const capabilitiesService = createCapabilitiesService(api)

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
      const result = await capabilitiesService.getCapabilitiesAsync({ signal })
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
      const result = await booksService.getBooksAsync(query, { signal })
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
    booksService.getBooksForPrintAsync(query, { signal })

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
      const book = await booksService.getBookAsync(id, { signal })
      if (signal.aborted) return
      detail.value = book ? { status: 'ready', book } : { status: 'missing' }
    } catch {
      if (!signal.aborted) detail.value = { status: 'error' }
    } finally {
      if (!signal.aborted) detailRequest = undefined
    }
  }

  // Writes go through the auth store so a rejected token gets one safe refresh and repeat.
  const runAdminAsync = <Result>(
    operation: (adminService: ReturnType<typeof createBooksAdminService>) => Promise<Result>,
  ) =>
    auth.runAuthenticatedAsync((authenticatedApi) =>
      operation(createBooksAdminService(authenticatedApi)),
    )

  const createBookAsync = (book: BookWriteRequest) =>
    runAdminAsync((adminService) => adminService.createBookAsync(book))

  const updateBookAsync = async (id: string, book: BookWriteRequest) => {
    const updated = await runAdminAsync((adminService) => adminService.updateBookAsync(id, book))
    if (detail.value?.status === 'ready' && detail.value.book.id === id) {
      detail.value = { status: 'ready', book: updated }
    }
    return updated
  }

  const deleteBookAsync = (id: string) =>
    runAdminAsync((adminService) => adminService.deleteBookAsync(id))

  const importBooksAsync = (file: Blob) =>
    runAdminAsync((adminService) => adminService.importBooksAsync(file))

  const exportBooksAsync = (query: BooksQuery) =>
    runAdminAsync((adminService) => adminService.exportBooksAsync(query))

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
