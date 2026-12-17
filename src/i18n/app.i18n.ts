import { createI18n } from 'vue-i18n'

import cs from './cs.json'

export const i18n = createI18n({
  legacy: false,
  locale: 'cs',
  fallbackLocale: false,
  messages: { cs },
})
