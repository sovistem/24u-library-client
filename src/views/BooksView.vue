<script setup lang="ts">
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent, type DataTableSortEvent } from 'primevue/datatable'
import InputText from 'primevue/inputtext'
import * as v from 'valibot'
import { computed, defineAsyncComponent, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, stringifyQuery, useRoute, useRouter } from 'vue-router'

import BookListPrint from '@/components/BookListPrint.vue'
import { useNotification } from '@/composables/notification.composable'
import type { BookDetail } from '@/model/dto/book-detail.response'
import { useAuthStore } from '@/stores/auth.store'
import ChevronRightIcon from '@/components/icons/ChevronRightIcon.vue'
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
const BookCreateDrawer = defineAsyncComponent(() => import('@/components/BookCreateDrawer.vue'))
const BookImportDialog = defineAsyncComponent(() => import('@/components/BookImportDialog.vue'))
const auth = useAuthStore()
const notification = useNotification()
const createOpen = ref(false)
const importOpen = ref(false)
const adminActions = useTemplateRef('adminActions')

function reloadCatalog() {
  void books.loadCatalogAsync(catalogQuery.value)
}

function bookCreated(book: BookDetail) {
  notification.showSuccess(t('bookForm.created', { title: book.title }))
  reloadCatalog()
}

// After a delete the current page may be empty; move to the last page that still has books.
async function reloadAfterDeleteAsync() {
  closeDetail()
  await books.loadCatalogAsync(catalogQuery.value)
  const pagination = books.catalog?.pagination
  if (pagination && books.catalog?.items.length === 0 && pagination.page > 1) {
    const page = Math.max(pagination.totalPages, 1)
    void router.replace(routeTo.books({ ...catalogQuery.value, page }))
  }
}

function returnFocusToActions() {
  adminActions.value?.querySelector<HTMLElement>('button')?.focus()
}

function closeCreate() {
  createOpen.value = false
  returnFocusToActions()
}

function closeImport() {
  importOpen.value = false
  returnFocusToActions()
}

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

let detailTrigger: HTMLElement | null = null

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
      detailTrigger = null
      void books.loadCatalogAsync(query)
    }
  },
  { immediate: true },
)
onUnmounted(() => {
  window.clearTimeout(searchTimer)
  books.cancelCatalogRequest()
  books.clearDetail()
})

const bookId = computed(() => (route.name === Route.BookDetail ? route.params.id : undefined))
const catalogHeading = useTemplateRef('catalogHeading')

function finishClosingDetail() {
  if (bookId.value) return
  books.clearDetail()
  const target = detailTrigger?.isConnected ? detailTrigger : catalogHeading.value
  target?.focus({ preventScroll: true })
}

function closeDetail() {
  if (!bookId.value) return
  const catalog = routeTo.books(catalogQuery.value)
  if (router.options.history.state.back === router.resolve(catalog).fullPath) {
    router.back()
  } else {
    void router.replace(catalog)
  }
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
  <div class="catalog-toolbar">
    <InputText
      id="catalog-search"
      type="search"
      :model-value="searchText"
      :placeholder="t('books.searchPlaceholder')"
      maxlength="255"
      @update:model-value="scheduleSearch"
    />
    <div
      v-if="auth.verifiedUser"
      ref="adminActions"
      class="admin-actions"
    >
      <Button
        :label="t('bookForm.add')"
        aria-haspopup="dialog"
        @click="createOpen = true"
      />
      <Button
        :label="t('bookImport.open')"
        severity="secondary"
        variant="outlined"
        aria-haspopup="dialog"
        @click="importOpen = true"
      />
    </div>
    <BookListPrint
      :query="catalogQuery"
      :disabled="
        !books.catalog?.pagination.totalItems || searchText.trim() !== (catalogQuery.search ?? '')
      "
    />
  </div>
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
        <RouterLink
          :to="routeTo.bookDetail(data.id, catalogQuery)"
          @click="detailTrigger = $event.currentTarget"
        >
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
    <Column style="width: 1%">
      <template #body="{ data }">
        <Button
          as-child
          variant="text"
          v-slot="{ class: buttonClass }"
        >
          <RouterLink
            :class="buttonClass"
            class="detail-button"
            :to="routeTo.bookDetail(data.id, catalogQuery)"
            :aria-label="t('books.openDetail', { title: data.title })"
            @click="detailTrigger = $event.currentTarget"
          >
            {{ t('books.detailButton') }}
            <ChevronRightIcon />
          </RouterLink>
        </Button>
      </template>
    </Column>
  </DataTable>
  <BookCreateDrawer
    v-if="createOpen"
    @created="bookCreated"
    @closed="closeCreate"
  />
  <BookImportDialog
    v-if="importOpen"
    @imported="reloadCatalog"
    @closed="closeImport"
  />
  <BookDetailDrawer
    v-if="bookId || books.detail"
    :id="bookId"
    @close="closeDetail"
    @changed="reloadCatalog"
    @deleted="reloadAfterDeleteAsync"
    @closed="finishClosingDetail"
  />
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/breakpoints';

label {
  display: block;
  margin-bottom: var(--library-space-1);
  font-weight: var(--library-weight-medium);
}

.catalog-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--library-space-3);
  justify-content: space-between;
  margin-bottom: var(--library-space-4);
}

.admin-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--library-space-2);
  margin-left: auto;
}

#catalog-search {
  width: min(100%, 28rem);
}

.detail-button {
  white-space: nowrap;
  min-height: 44px;
}

@include breakpoints.breakpoint-down(sm) {
  .detail-button {
    padding-inline: var(--library-space-1);
    gap: var(--library-space-1);
    font-size: var(--library-font-size-sm);
  }

  :deep(.p-datatable-column-header-content) {
    gap: 2px;
  }

  :deep(th),
  :deep(td) {
    padding-inline: 2px;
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
