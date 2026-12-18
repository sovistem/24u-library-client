<script setup lang="ts">
import { defineAsyncComponent, onUnmounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { Route } from '@/router/route.enum'
import { routeTo } from '@/helpers/route-target.helper.ts'
import { useBooksStore } from '@/stores/books.store'

const { t } = useI18n()
const books = useBooksStore()
const route = useRoute()
const router = useRouter()
const BookDetailDrawer = defineAsyncComponent(() => import('@/components/BookDetailDrawer.vue'))

const capabilitiesRequest = new AbortController()
void books.loadCapabilitiesAsync(capabilitiesRequest.signal)
onUnmounted(() => capabilitiesRequest.abort())

const catalogHeading = useTemplateRef('catalogHeading')

watch(
  () => route.name,
  (current, previous) => {
    if (
      previous === Route.BookDetail &&
      current === Route.Books &&
      document.activeElement === document.body
    ) {
      catalogHeading.value?.focus({ preventScroll: true })
    }
  },
  { flush: 'post' },
)

function closeDetail() {
  void router.replace({ ...routeTo.books(), query: route.query })
}
</script>

<template>
  <h1
    ref="catalogHeading"
    tabindex="-1"
  >
    {{ t('navigation.books') }}
  </h1>
  <p v-if="books.totalItems !== null">{{ t('books.results', { count: books.totalItems }) }}</p>
  <RouterLink :to="routeTo.dashboard()">{{ t('navigation.home') }}</RouterLink>
  <BookDetailDrawer
    v-if="route.name === Route.BookDetail"
    :id="route.params.id"
    @close="closeDetail"
  />
</template>
