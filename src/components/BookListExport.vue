<script setup lang="ts">
import Button from 'primevue/button';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import { ApiError } from '@/api/api-error.class';
import { toApiResultAsync } from '@/helpers/result.helper';
import ExportIcon from '@/components/icons/ExportIcon.vue';
import { useNotification } from '@/composables/notification.composable';
import type { BooksQuery } from '@/model/dto/book-list.request';
import { useBooksStore } from '@/stores/books.store';

interface Props {
  query: BooksQuery;
  totalItems: number;
  disabled: boolean;
}

const props = defineProps<Props>();

const exporting = ref(false);

const { t, n } = useI18n();
const booksStore = useBooksStore();
const notification = useNotification();

function saveFile(file: Blob) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'books.json';
  link.click();
  URL.revokeObjectURL(url);
}

async function exportAsync() {
  if (exporting.value) {
    return;
  }

  if (maxItems.value !== null && props.totalItems > maxItems.value) {
    notification.showError(t('bookExport.tooMany', { count: n(maxItems.value) }));

    return;
  }

  exporting.value = true;
  const result = await toApiResultAsync(booksStore.exportBooksAsync(props.query)).finally(() => {
    exporting.value = false;
  });

  if (result.success) {
    saveFile(result.data);
  } else if (ApiError.matches(result.error, 422, 'EXPORT_LIMIT_EXCEEDED')) {
    notification.showError(t('bookExport.limitExceeded'));
  } else {
    notification.showError(t('bookExport.failed'));
  }
}

// Exports reuse the import limits, so the same file can be imported back (D-37).
const maxItems = computed(() => booksStore.capabilities?.import.maxItems ?? null);
</script>

<template>
  <Button
    v-tooltip.bottom="t('bookExport.action')"
    class="export-button"
    severity="secondary"
    :aria-label="t('bookExport.action')"
    :disabled="disabled || exporting"
    :loading="exporting"
    @click="exportAsync"
  >
    <template #icon>
      <export-icon />
    </template>
  </Button>
</template>
