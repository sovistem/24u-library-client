<script setup lang="ts">
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent, type DataTableSortEvent } from 'primevue/datatable'
import InputText from 'primevue/inputtext'
import * as v from 'valibot'
import { computed, defineAsyncComponent, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, stringifyQuery, useRoute, useRouter } from 'vue-router'

import { normalizeBooksQuery } from '@/helpers/books-query.helper'
import { bookListQuerySchema } from '@/model/dto/book-list.request'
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

const catalogQuery = computed(() => normalizeBooksQuery(route.query))
const parameters = computed(() => v.parse(bookListQuerySchema, catalogQuery.value))
const pageSizes = computed(() => {
  const sizes = [10, 20, 50, 100]
  if (!sizes.includes(parameters.value.pageSize)) sizes.push(parameters.value.pageSize)
  return sizes.sort((a, b) => a - b)
})

const searchText = ref('')
let searchTimer: number | undefined

function scheduleSearch(value = '') {
  searchText.value = value
  window.clearTimeout(searchTimer)
  const search = value.trim() || undefined
  if (search === catalogQuery.value.search) return

  searchTimer = window.setTimeout(() => {
    const { pageSize, sortBy, sortDirection } = catalogQuery.value
    void router.replace(routeTo.books({ search, pageSize, sortBy, sortDirection }))
  }, 300)
}

function changePage(event: DataTablePageEvent) {
  const page = event.rows === parameters.value.pageSize ? event.page + 1 : 1
  void router.push(routeTo.books({ ...catalogQuery.value, page, pageSize: event.rows }))
}

function changeSort(event: DataTableSortEvent) {
  const sortBy = event.sortField
  if (!v.is(bookListQuerySchema.entries.sortBy, sortBy)) return
  const sortDirection = event.sortOrder === -1 ? 'desc' : 'asc'
  void router.push(routeTo.books({ ...catalogQuery.value, page: 1, sortBy, sortDirection }))
}

watch(
  catalogQuery,
  (query, previous) => {
    window.clearTimeout(searchTimer)
    searchText.value = query.search ?? ''
    const key = stringifyQuery(query)
    if (stringifyQuery(route.query) !== key) {
      const target =
        route.name === Route.BookDetail
          ? routeTo.bookDetail(route.params.id, query)
          : routeTo.books(query)
      void router.replace({ ...target, hash: route.hash })
    }

    // Only the catalog parameters matter when opening or closing a detail.
    if (!previous || stringifyQuery(previous) !== key) {
      void books.loadCatalogAsync(query)
    }
  },
  { immediate: true },
)
onUnmounted(() => {
  window.clearTimeout(searchTimer)
  books.cancelCatalogRequest()
})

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
  void router.replace(routeTo.books(catalogQuery.value))
}
</script>

<template>
  <h1
    ref="catalogHeading"
    tabindex="-1"
  >
    {{ t('navigation.books') }}
  </h1>
  <label for="catalog-search">{{ t('books.search') }}</label>
  <InputText
    id="catalog-search"
    type="search"
    :model-value="searchText"
    :placeholder="t('books.searchPlaceholder')"
    maxlength="255"
    @update:model-value="scheduleSearch"
  />
  <p
    v-if="books.catalog"
    role="status"
  >
    {{ t('books.results', { count: books.catalog.pagination.totalItems }) }}
  </p>
  <DataTable
    lazy
    :paginator="Boolean(books.catalog?.items.length)"
    data-key="id"
    :value="books.catalog?.items"
    :loading="books.catalogLoading"
    :table-props="{ 'aria-label': t('navigation.books') }"
    :first="(parameters.page - 1) * parameters.pageSize"
    :rows="parameters.pageSize"
    :rows-per-page-options="pageSizes"
    :total-records="books.catalog?.pagination.totalItems ?? 0"
    :sort-field="parameters.sortBy"
    :sort-order="parameters.sortDirection === 'asc' ? 1 : -1"
    paginator-template="PrevPageLink CurrentPageReport NextPageLink RowsPerPageDropdown"
    current-page-report-template="{currentPage} / {totalPages}"
    @page="changePage"
    @sort="changeSort"
  >
    <template #loading>
      <span role="status">{{ t('common.loading') }}</span>
    </template>
    <template #empty>
      <div v-if="books.catalogFailed">
        <span role="alert">{{ t('books.catalogError') }}</span>
        <Button
          :label="t('common.retry')"
          variant="text"
          @click="books.loadCatalogAsync(catalogQuery)"
        />
      </div>
      <template v-else-if="books.catalog">
        <RouterLink
          v-if="books.catalog.pagination.totalItems > 0"
          :to="routeTo.books({ ...catalogQuery, page: undefined })"
        >
          {{ t('books.firstPage') }}
        </RouterLink>
        <span v-else>{{ t(catalogQuery.search ? 'books.noMatches' : 'books.empty') }}</span>
      </template>
    </template>
    <Column
      field="title"
      :header="t('books.title')"
      sortable
    >
      <template #body="{ data }">
        <RouterLink :to="routeTo.bookDetail(data.id, catalogQuery)">
          {{ data.title }}
        </RouterLink>
      </template>
    </Column>
    <Column
      field="author"
      :header="t('books.author')"
      sortable
    >
      <template #body="{ data }">
        {{ data.author.givenNames }} {{ data.author.familyName }}
      </template>
    </Column>
    <Column
      field="publicationYear"
      :header="t('books.publicationYear')"
      sortable
    />
  </DataTable>
  <BookDetailDrawer
    v-if="route.name === Route.BookDetail"
    :id="route.params.id"
    @close="closeDetail"
  />
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/breakpoints';

label {
  display: block;
  margin-bottom: var(--library-space-1);
  font-weight: var(--library-weight-medium);
}

#catalog-search {
  width: min(100%, 28rem);
  margin-bottom: var(--library-space-4);
}

@include breakpoints.breakpoint-down(sm) {
  :deep(th),
  :deep(td) {
    padding-inline: var(--library-space-2);
    font-size: var(--library-font-size-sm);
  }
}

:deep(td) {
  overflow-wrap: anywhere;
}

a {
  color: var(--library-primary);
  font-weight: var(--library-weight-semibold);

  &:hover {
    color: var(--library-secondary);
  }
}
</style>
