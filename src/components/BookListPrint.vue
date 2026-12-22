<script setup lang="ts">
import Button from 'primevue/button';
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import PrintIcon from '@/components/icons/PrintIcon.vue';
import type { BooksQuery } from '@/model/dto/book-list.request';
import type { BookListItem } from '@/model/dto/book-list.response';
import { useBooksStore } from '@/stores/books.store';

interface Props {
  query: BooksQuery;
  disabled: boolean;
}

const props = defineProps<Props>();

const items = shallowRef<BookListItem[]>([]);
const loading = ref(false);
const message = ref('');
let requestAbortController: AbortController | undefined;

const { t } = useI18n();
const booksStore = useBooksStore();

onBeforeUnmount(resetPrint);

function resetPrint() {
  window.removeEventListener('afterprint', resetPrint);
  requestAbortController?.abort();
  requestAbortController = undefined;
  loading.value = false;
  items.value = [];
  message.value = '';
}

async function printAsync() {
  if (loading.value || props.disabled) {
    return;
  }

  requestAbortController = new AbortController();
  const { signal } = requestAbortController;

  loading.value = true;
  message.value = '';

  try {
    const result = await booksStore.loadPrintBooksAsync(props.query, signal);
    if (signal.aborted) {
      return;
    }

    if (!result.length) {
      resetPrint();
      message.value = t('books.printEmpty');

      return;
    }

    items.value = result;
    await nextTick();
    if (signal.aborted) {
      return;
    }

    window.addEventListener('afterprint', resetPrint, { once: true });
    window.print();
  } catch {
    if (!signal.aborted) {
      resetPrint();
      message.value = t('books.printError');
    }
  }
}

watch(() => [props.query, props.disabled], resetPrint);
</script>

<template>
  <Button
    v-tooltip.bottom="t('books.print')"
    class="print-button"
    severity="secondary"
    :aria-label="t('books.print')"
    :disabled="disabled || loading"
    :loading="loading"
    @click="printAsync"
  >
    <template #icon>
      <print-icon />
    </template>
  </Button>
  <span
    v-if="message"
    role="status"
  >
    {{ message }}
  </span>
  <Teleport to="body">
    <section
      v-if="items.length"
      class="book-print"
    >
      <h1>{{ t('books.printTitle') }}</h1>
      <p v-if="query.search">{{ t('books.printSearch', { search: query.search }) }}</p>
      <table>
        <thead>
          <tr>
            <th>{{ t('books.title') }}</th>
            <th>{{ t('books.author') }}</th>
            <th>{{ t('books.publicationYear') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="book in items"
            :key="book.id"
          >
            <td>{{ book.title }}</td>
            <td>{{ book.author.givenNames }} {{ book.author.familyName }}</td>
            <td>{{ book.publicationYear }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </Teleport>
</template>

<style lang="scss">
.book-print {
  display: none;
}

@media print {
  body:has(> .book-print) > :not(.book-print) {
    display: none !important;
  }

  .book-print {
    display: block;
    color: #000;
    font-size: 10pt;
    overflow-wrap: anywhere;
    padding: 24px 32px;

    h1 {
      font-size: 18pt;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    thead {
      display: table-header-group;
    }

    tr {
      break-inside: avoid;
    }

    th,
    td {
      padding: 2mm;
      border-bottom: 1px solid #bbb;
      text-align: left;
      vertical-align: top;

      &:last-child {
        width: 30mm;
        text-align: right;
      }
    }
  }
}
</style>
