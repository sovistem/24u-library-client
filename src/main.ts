import Aura from '@primeuix/themes/aura'
import PrimeVue from 'primevue/config'
import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { externalConfigKey, readExternalConfig } from './externalconfig'
import { i18n } from '@/i18n/app.i18n'
import router from '@/router'

const config = readExternalConfig()

if (config.valid) {
  const app = createApp(App)
  app.provide(externalConfigKey, config.config)
  app.use(PrimeVue, { theme: { preset: Aura, options: { darkModeSelector: false } } })
  app.use(createPinia())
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
