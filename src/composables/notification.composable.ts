import { useToast } from 'primevue/usetoast'

export function useNotification() {
  const toast = useToast()

  function showSuccess(message: string) {
    toast.add({ severity: 'success', summary: message, life: 4000 })
  }

  function showWarning(message: string) {
    toast.add({ severity: 'warn', summary: message })
  }

  function showError(message: string) {
    toast.add({ severity: 'error', summary: message })
  }

  return { showSuccess, showWarning, showError }
}
