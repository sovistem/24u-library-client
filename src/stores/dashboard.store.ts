import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useDashboardStore = defineStore('dashboard', () => {
  const totalBooks = ref<number | null>(null)

  return { totalBooks }
})
