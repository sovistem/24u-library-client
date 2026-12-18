import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import Tooltip from 'primevue/tooltip'
import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { AnonymousApi, anonymousApiKey } from '@/api/api'
import { externalConfigKey, readExternalConfig } from './externalconfig'
import { breakpointDirective } from '@/directives/breakpoint.directive'
import { i18n, primeVueLocale } from '@/i18n/app.i18n'
import { useAuthStore } from '@/stores/auth.store'
import router from '@/router'
import { libraryPreset } from '@/assets/styles/library.preset'
import '@/assets/styles/main.scss'

const config = readExternalConfig()

if (config.valid) {
  const app = createApp(App)
  app.provide(externalConfigKey, config.config)
  app.provide(anonymousApiKey, new AnonymousApi(config.config.apiOrigin))
  app.use(PrimeVue, {
    locale: primeVueLocale,
    theme: { preset: libraryPreset, options: { darkModeSelector: false } },
  })
  app.use(ToastService)
  app.use(ConfirmationService)
  const pinia = createPinia()
  app.use(pinia)
  void useAuthStore(pinia).initializeAsync()
  app.directive('breakpoint', breakpointDirective)
  app.directive('tooltip', Tooltip)
  app.use(i18n)
  app.use(router)
  app.mount('#app')
} else {
  const root = document.getElementById('app')
  if (root) {
    root.setAttribute('role', 'alert')
    root.textContent = i18n.global.t(config.error)
  }
}
