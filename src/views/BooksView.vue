<script setup lang="ts">
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable, { type DataTablePageEvent, type DataTableSortEvent } from 'primevue/datatable';
import InputText from 'primevue/inputtext';
import Skeleton from 'primevue/skeleton';
import * as v from 'valibot';
import { computed, defineAsyncComponent, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, stringifyQuery, useRoute, useRouter } from 'vue-router';

import BookListExport from '@/components/BookListExport.vue';
import BookListPrint from '@/components/BookListPrint.vue';
import ChevronRightIcon from '@/components/icons/ChevronRightIcon.vue';
import ImportIcon from '@/components/icons/ImportIcon.vue';
import PlusIcon from '@/components/icons/PlusIcon.vue';
import { useNotification } from '@/composables/notification.composable';
import { normalizeBooksQuery } from '@/helpers/books-query.helper';
import { routeTo } from '@/helpers/route-target.helper';
import type { BookDetail } from '@/model/dto/book-detail.response';
import { bookListQuerySchema } from '@/model/dto/book-list.request';
import { Route } from '@/enums/route.enum';
import { useAuthStore } from '@/stores/auth.store';
import { useBooksStore } from '@/stores/books.store';

const BookDetailDrawer = defineAsyncComponent(() => import('@/components/BookDetailDrawer.vue'));
const BookCreateDrawer = defineAsyncComponent(() => import('@/components/BookCreateDrawer.vue'));
const BookImportDialog = defineAsyncComponent(() => import('@/components/BookImportDialog.vue'));

const toolbar = useTemplateRef('toolbar');
const catalogHeading = useTemplateRef('catalogHeading');
const createOpen = ref(false);
const importOpen = ref(false);
const searchText = ref('');
let searchTimer: number | undefined;
let detailTrigger: HTMLElement | null = null;

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const booksStore = useBooksStore();
const notification = useNotification();

void booksStore.loadCapabilitiesAsync();

onUnmounted(() => {
  booksStore.cancelCapabilitiesRequest();
  window.clearTimeout(searchTimer);
  booksStore.cancelCatalogRequest();
  booksStore.clearDetail();
});

function reloadCatalog() {
  void booksStore.loadCatalogAsync(catalogQuery.value);
}

function bookCreated(book: BookDetail) {
  notification.showSuccess(t('bookForm.created', { title: book.title }));
  reloadCatalog();
}

// After a delete the current page may be empty; move to the last page that still has books.
async function reloadAfterDeleteAsync() {
  closeDetail();
  await booksStore.loadCatalogAsync(catalogQuery.value);
  const pagination = booksStore.catalog?.pagination;
  if (pagination && booksStore.catalog?.items.length === 0 && pagination.page > 1) {
    const page = Math.max(pagination.totalPages, 1);
    void router.replace(routeTo.books({ ...catalogQuery.value, page }));
  }
}

function focusAction(selector: string) {
  toolbar.value?.querySelector<HTMLElement>(selector)?.focus();
}

function closeCreate() {
  createOpen.value = false;
  focusAction('.add-button');
}

function closeImport() {
  importOpen.value = false;
  focusAction('.import-button');
}

function scheduleSearch(value = '') {
  searchText.value = value;
  window.clearTimeout(searchTimer);
  const search = value.trim() || undefined;
  if (search === catalogQuery.value.search) {
    return;
  }

  searchTimer = window.setTimeout(() => {
    const { pageSize, sortBy, sortDirection } = catalogQuery.value;
    void router.replace(routeTo.books({ search, pageSize, sortBy, sortDirection }));
  }, 300);
}

function changePage(event: DataTablePageEvent) {
  const page = event.rows === parameters.value.pageSize ? event.page + 1 : 1;
  void router.push(routeTo.books({ ...catalogQuery.value, page, pageSize: event.rows }));
}

function changeSort(event: DataTableSortEvent) {
  const sortBy = event.sortField;
  if (!v.is(bookListQuerySchema.entries.sortBy, sortBy)) {
    return;
  }

  const sortDirection = event.sortOrder === -1 ? 'desc' : 'asc';
  void router.push(routeTo.books({ ...catalogQuery.value, page: 1, sortBy, sortDirection }));
}

function finishClosingDetail() {
  if (bookId.value) {
    return;
  }

  booksStore.clearDetail();
  const target = detailTrigger?.isConnected ? detailTrigger : catalogHeading.value;
  target?.focus({ preventScroll: true });
}

function closeDetail() {
  if (!bookId.value) {
    return;
  }

  const catalog = routeTo.books(catalogQuery.value);
  if (router.options.history.state.back === router.resolve(catalog).fullPath) {
    router.back();
  } else {
    void router.replace(catalog);
  }
}

const catalogQuery = computed(() => normalizeBooksQuery(route.query));
const parameters = computed(() => v.parse(bookListQuerySchema, catalogQuery.value));
const bookId = computed(() => (route.name === Route.BookDetail ? route.params.id : undefined));
const pageSizes = computed(() => {
  const sizes = [10, 20, 50, 100];
  if (!sizes.includes(parameters.value.pageSize)) {
    sizes.push(parameters.value.pageSize);
  }

  return sizes.sort((a, b) => a - b);
});

// Print and export work on the whole result, so they wait for results and a settled search.
const listActionsDisabled = computed(
  () =>
    !booksStore.catalog?.pagination.totalItems ||
    searchText.value.trim() !== (catalogQuery.value.search ?? ''),
);

// While a page loads, placeholder rows keep the table height stable (capped to stay light).
const showSkeleton = computed(() => booksStore.catalogLoading && !booksStore.catalog);
const skeletonRows = computed(() =>
  Array.from({ length: Math.min(parameters.value.pageSize, 10) }, (_, index) => ({
    id: `skeleton-${index}`,
  })),
);

watch(
  catalogQuery,
  (query, previous) => {
    window.clearTimeout(searchTimer);
    searchText.value = query.search ?? '';
    const key = stringifyQuery(query);
    if (stringifyQuery(route.query) !== key) {
      const target =
        route.name === Route.BookDetail
          ? routeTo.bookDetail(route.params.id, query)
          : routeTo.books(query);
      void router.replace({ ...target, hash: route.hash });
    }

    // Only the catalog parameters matter when opening or closing a detail.
    if (!previous || stringifyQuery(previous) !== key) {
      detailTrigger = null;
      void booksStore.loadCatalogAsync(query);
    }
  },
  { immediate: true },
);
</script>

<template>
  <h1
    ref="catalogHeading"
    tabindex="-1"
  >
    {{ t('navigation.books') }}
  </h1>
  <label for="catalog-search">{{ t('books.search') }}</label>
  <div
    ref="toolbar"
    class="catalog-toolbar"
  >
    <input-text
      id="catalog-search"
      type="search"
      :model-value="searchText"
      :placeholder="t('books.searchPlaceholder')"
      maxlength="255"
      @update:model-value="scheduleSearch"
    />
    <span
      class="toolbar-divider"
      aria-hidden="true"
    />
    <div class="toolbar-actions">
      <book-list-print
        :query="catalogQuery"
        :disabled="listActionsDisabled"
      />
      <template v-if="authStore.verifiedUser">
        <Button
          v-tooltip.bottom="t('bookImport.open')"
          class="import-button"
          severity="secondary"
          :aria-label="t('bookImport.open')"
          aria-haspopup="dialog"
          @click="importOpen = true"
        >
          <template #icon>
            <import-icon />
          </template>
        </Button>
        <book-list-export
          v-if="booksStore.capabilities?.export.enabled"
          :query="catalogQuery"
          :total-items="booksStore.catalog?.pagination.totalItems ?? 0"
          :disabled="listActionsDisabled"
        />
      </template>
    </div>
    <Button
      v-if="authStore.verifiedUser"
      class="add-button"
      :label="t('bookForm.add')"
      aria-haspopup="dialog"
      @click="createOpen = true"
    >
      <template #icon>
        <plus-icon />
      </template>
    </Button>
  </div>
  <p
    v-if="booksStore.catalog"
    role="status"
  >
    {{ t('books.results', { count: booksStore.catalog.pagination.totalItems }) }}
  </p>
  <span
    v-if="booksStore.catalogLoading"
    class="visually-hidden"
    role="status"
  >
    {{ t('common.loading') }}
  </span>
  <data-table
    lazy
    :paginator="Boolean(booksStore.catalog?.items.length)"
    data-key="id"
    :value="showSkeleton ? skeletonRows : booksStore.catalog?.items"
    :aria-busy="booksStore.catalogLoading"
    :table-props="{ 'aria-label': t('navigation.books') }"
    :first="(parameters.page - 1) * parameters.pageSize"
    :rows="parameters.pageSize"
    :rows-per-page-options="pageSizes"
    :total-records="booksStore.catalog?.pagination.totalItems ?? 0"
    :sort-field="parameters.sortBy"
    :sort-order="parameters.sortDirection === 'asc' ? 1 : -1"
    paginator-template="PrevPageLink CurrentPageReport NextPageLink RowsPerPageDropdown"
    current-page-report-template="{currentPage} / {totalPages}"
    @page="changePage"
    @sort="changeSort"
  >
    <template #empty>
      <div v-if="booksStore.catalogFailed">
        <span role="alert">{{ t('books.catalogError') }}</span>
        <Button
          :label="t('common.retry')"
          variant="text"
          @click="booksStore.loadCatalogAsync(catalogQuery)"
        />
      </div>
      <template v-else-if="booksStore.catalog">
        <router-link
          v-if="booksStore.catalog.pagination.totalItems > 0"
          :to="routeTo.books({ ...catalogQuery, page: undefined })"
        >
          {{ t('books.firstPage') }}
        </router-link>
        <span v-else>{{ t(catalogQuery.search ? 'books.noMatches' : 'books.empty') }}</span>
      </template>
    </template>
    <Column
      field="title"
      :header="t('books.title')"
      sortable
    >
      <template #body="{ data }">
        <Skeleton
          v-if="showSkeleton"
          width="70%"
          aria-hidden="true"
        />
        <span v-else>
          {{ data.title }}
        </span>
      </template>
    </Column>
    <Column
      field="author"
      :header="t('books.author')"
      sortable
    >
      <template #body="{ data }">
        <Skeleton
          v-if="showSkeleton"
          width="60%"
          aria-hidden="true"
        />
        <template v-else>{{ data.author.givenNames }} {{ data.author.familyName }}</template>
      </template>
    </Column>
    <Column
      field="publicationYear"
      :header="t('books.publicationYear')"
      sortable
    >
      <template #body="{ data }">
        <Skeleton
          v-if="showSkeleton"
          width="3rem"
          aria-hidden="true"
        />
        <template v-else>{{ data.publicationYear }}</template>
      </template>
    </Column>
    <Column style="width: 1%">
      <template #body="{ data }">
        <Skeleton
          v-if="showSkeleton"
          width="5rem"
          height="2.75rem"
          aria-hidden="true"
        />
        <Button
          v-else
          as-child
          variant="text"
          v-slot="{ class: buttonClass }"
        >
          <router-link
            :class="buttonClass"
            class="detail-button"
            :to="routeTo.bookDetail(data.id, catalogQuery)"
            :aria-label="t('books.openDetail', { title: data.title })"
            @click="detailTrigger = $event.currentTarget"
          >
            {{ t('books.detailButton') }}
            <chevron-right-icon />
          </router-link>
        </Button>
      </template>
    </Column>
  </data-table>
  <book-create-drawer
    v-if="createOpen"
    @created="bookCreated"
    @closed="closeCreate"
  />
  <book-import-dialog
    v-if="importOpen"
    @imported="reloadCatalog"
    @closed="closeImport"
  />
  <book-detail-drawer
    v-if="bookId || booksStore.detail"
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
  align-items: center;
  gap: var(--library-space-3);
  margin-bottom: var(--library-space-4);
}

.toolbar-divider {
  align-self: stretch;
  width: 1px;
  margin-block: var(--library-space-1);
  background: var(--p-content-border-color, #d4d4d8);
}

.toolbar-actions {
  display: flex;
  gap: var(--library-space-2);

  // Every action keeps the 44px touch target.
  :deep(.p-button) {
    min-width: 44px;
    min-height: 44px;
  }
}

.add-button {
  flex: none;
  min-height: 44px;
  margin-left: auto;
}

// On phones the add action is icon-only too; its aria-label comes from the visible label above sm.
@include breakpoints.breakpoint-down(sm) {
  .add-button :deep(.p-button-label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}

// Paging centred, rows-per-page select at the right edge.
:deep(.p-paginator-content) {
  display: grid;
  grid-template-columns: 1fr auto auto auto 1fr;
  width: 100%;
}

:deep(.p-paginator-prev) {
  grid-column: 2;
}

:deep(.p-paginator-current) {
  grid-column: 3;
}

:deep(.p-paginator-next) {
  grid-column: 4;
}

:deep(.p-paginator-rpp-dropdown) {
  grid-column: 5;
  justify-self: end;
}

#catalog-search {
  flex: 0 1 28rem;
  min-width: 0;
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
