<script setup lang="ts">
import Drawer from 'primevue/drawer'
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useBooksStore } from '@/stores/books.store'

const props = defineProps<{ id: string }>()
defineEmits<{ close: [] }>()
const { t } = useI18n()
const books = useBooksStore()

watch(
  () => props.id,
  (id, _, onCleanup) => {
    onCleanup(books.clearDetail)
    void books.loadDetailAsync(id)
  },
  { immediate: true },
)
</script>

<template>
  <Drawer
    visible
    position="right"
    :header="t('books.detail')"
    :aria-label="t('books.detail')"
    :close-button-props="{ title: t('common.close') }"
    @update:visible="$emit('close')"
  >
    <p
      v-if="books.detail?.status === 'missing'"
      role="status"
    >
      {{ t('books.notFound') }}
    </p>
    <template v-else-if="books.detail?.status === 'error'">
      <p role="alert">{{ t('books.loadError') }}</p>
      <button
        type="button"
        @click="books.loadDetailAsync(id)"
      >
        {{ t('common.retry') }}
      </button>
    </template>
    <h2 v-else-if="books.detail?.status === 'ready'">{{ books.detail.title }}</h2>
    <p
      v-else
      role="status"
    >
      {{ t('common.loading') }}
    </p>
  </Drawer>
</template>
