import { defineStore } from 'pinia'
import { ref } from 'vue'

import { getBookAsync } from '@/api/services/books.service'

type BookDetail = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; title: string }

export const useBooksStore = defineStore('books', () => {
  const totalItems = ref<number | null>(null)
  const detail = ref<BookDetail | null>(null)
  let request: AbortController | undefined

  function clearDetail() {
    request?.abort()
    request = undefined
    detail.value = null
  }

  async function loadDetailAsync(apiOrigin: string, id: string) {
    clearDetail()
    request = new AbortController()
    const { signal } = request
    detail.value = { status: 'loading' }
    try {
      const book = await getBookAsync(apiOrigin, id, signal)
      if (signal.aborted) return
      detail.value = book ? { status: 'ready', title: book.title } : { status: 'missing' }
    } catch {
      if (!signal.aborted) detail.value = { status: 'error' }
    }
  }

  return { totalItems, detail, loadDetailAsync, clearDetail }
})
