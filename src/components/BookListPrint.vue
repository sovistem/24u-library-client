<script setup lang="ts">
import Button from 'primevue/button'
import { nextTick, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { BooksQuery } from '@/model/dto/book-list.request'
import type { BookListItem } from '@/model/dto/book-list.response'
import { useBooksStore } from '@/stores/books.store'

const props = defineProps<{ query: BooksQuery; disabled: boolean }>()
const { t } = useI18n()
const books = useBooksStore()
const items = shallowRef<BookListItem[]>([])
const loading = ref(false)
const message = ref('')
let request: AbortController | undefined

function resetPrint() {
  window.removeEventListener('afterprint', resetPrint)
  request?.abort()
  request = undefined
  loading.value = false
  items.value = []
  message.value = ''
}

watch(() => [props.query, props.disabled], resetPrint)
onUnmounted(resetPrint)

async function printAsync() {
  if (loading.value || props.disabled) return
  request = new AbortController()
  const { signal } = request
  loading.value = true
  message.value = ''
  try {
    const result = await books.loadPrintBooksAsync(props.query, signal)
    if (signal.aborted) return
    if (!result.length) {
      resetPrint()
      message.value = t('books.printEmpty')
      return
    }
    items.value = result
    await nextTick()
    if (signal.aborted) return
    window.addEventListener('afterprint', resetPrint, { once: true })
    window.print()
  } catch {
    if (!signal.aborted) {
      resetPrint()
      message.value = t('books.printError')
    }
  }
}
</script>

<template>
  <Button
    class="print-button"
    :label="t('books.print')"
    :disabled="disabled || loading"
    :loading="loading"
    @click="printAsync"
  />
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
