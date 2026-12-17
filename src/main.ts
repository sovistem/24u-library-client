import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { readExternalConfig } from './externalconfig'
import { i18n } from '@/i18n/app.i18n'
import router from '@/router'

const config = readExternalConfig()

if (config.valid) {
  const app = createApp(App)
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
