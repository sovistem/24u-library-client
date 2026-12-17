<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { Route } from '@/router/route.enum'
import { routeTo } from '@/router/route-target.helper'
import { useBooksStore } from '@/stores/books.store'

const { t } = useI18n()
const books = useBooksStore()
const route = useRoute()
const router = useRouter()
const BookDetailDrawer = defineAsyncComponent(() => import('@/components/BookDetailDrawer.vue'))

function closeDetail() {
  void router.replace({ ...routeTo.books(), query: route.query })
}
</script>

<template>
  <h1>{{ t('navigation.books') }}</h1>
  <p v-if="books.totalItems !== null">{{ t('books.results', { count: books.totalItems }) }}</p>
  <RouterLink :to="routeTo.dashboard()">{{ t('navigation.home') }}</RouterLink>
  <BookDetailDrawer
    v-if="route.name === Route.BookDetail"
    :id="route.params.id"
    @close="closeDetail"
  />
</template>
