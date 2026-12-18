import { defineStore } from 'pinia'
import { inject, ref } from 'vue'

import { anonymousApiKey } from '@/api/api'
import { getBookAsync } from '@/api/services/books.service'
import { getCapabilitiesAsync } from '@/api/services/capabilities.service'
import type { Capabilities } from '@/model/dto/capabilities.response'

type BookDetail = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; title: string }

export const useBooksStore = defineStore('books', () => {
  const api = inject(anonymousApiKey)
  if (!api) throw new Error('Missing anonymous API')

  const capabilities = ref<Capabilities | null>(null)
  const capabilitiesFailed = ref(false)
  const totalItems = ref<number | null>(null)
  const detail = ref<BookDetail | null>(null)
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

  function clearDetail() {
    detailRequest?.abort()
    detailRequest = undefined
    detail.value = null
  }

  const loadDetailAsync = async (id: string) => {
    clearDetail()
    detailRequest = new AbortController()
    const { signal } = detailRequest
    detail.value = { status: 'loading' }
    try {
      const book = await getBookAsync(api, id, { signal })
      if (signal.aborted) return
      detail.value = book ? { status: 'ready', title: book.title } : { status: 'missing' }
    } catch {
      if (!signal.aborted) detail.value = { status: 'error' }
    }
  }

  return {
    capabilities,
    capabilitiesFailed,
    loadCapabilitiesAsync,
    totalItems,
    detail,
    loadDetailAsync,
    clearDetail,
  }
})
