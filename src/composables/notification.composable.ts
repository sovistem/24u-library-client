import { useToast } from 'primevue/usetoast'

export function useNotification() {
  const toast = useToast()

  function showSuccess(message: string) {
    toast.add({ severity: 'success', summary: message, life: 4000 })
  }

  function showError(message: string) {
    toast.add({ severity: 'error', summary: message })
  }

  return { showSuccess, showError }
}
