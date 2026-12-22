import { createI18n } from 'vue-i18n';

import cs from '@/i18n/locales/cs.json';

/** Application i18n instance (Czech). */
export const i18n = createI18n({
  legacy: false,
  locale: 'cs',
  fallbackLocale: false,
  messages: { cs },
});

/** PrimeVue component texts for the application locale. */
export const primeVueLocale = {
  aria: {
    close: i18n.global.t('common.close'),
    prevPageLabel: i18n.global.t('books.previousPage'),
    nextPageLabel: i18n.global.t('books.nextPage'),
    rowsPerPageLabel: i18n.global.t('books.rowsPerPage'),
  },
};
