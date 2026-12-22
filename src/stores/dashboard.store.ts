import { defineStore } from 'pinia'
import { inject, ref } from 'vue'

import { anonymousApiKey } from '@/api/api'
import { createStatisticsService } from '@/api/services/statistics.service'

export const useDashboardStore = defineStore('dashboard', () => {
  const api = inject(anonymousApiKey)
  if (!api) throw new Error('Missing anonymous API')
  const statisticsService = createStatisticsService(api)

  const totalBooks = ref<number | null>(null)
  const isLoading = ref(false)
  let request: AbortController | undefined

  function cancelLoading() {
    request?.abort()
    request = undefined
    isLoading.value = false
  }

  const loadStatisticsAsync = async () => {
    cancelLoading()
    request = new AbortController()
    const { signal } = request
    isLoading.value = true
    try {
      const statistics = await statisticsService.getStatisticsAsync({ signal })
      if (!signal.aborted) totalBooks.value = statistics.totalBooks
    } catch {
      if (!signal.aborted) totalBooks.value = null
    } finally {
      if (!signal.aborted) {
        request = undefined
        isLoading.value = false
      }
    }
  }

  return { totalBooks, isLoading, loadStatisticsAsync, cancelLoading }
})
