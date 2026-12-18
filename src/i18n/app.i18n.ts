import { createI18n } from 'vue-i18n'

import cs from '@/i18n/locales/cs.json'

export const i18n = createI18n({
  legacy: false,
  locale: 'cs',
  fallbackLocale: false,
  messages: { cs },
})

export const primeVueLocale = {
  aria: {
    close: i18n.global.t('common.close'),
  },
}
