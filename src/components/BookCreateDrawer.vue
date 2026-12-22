<script setup lang="ts">
import Drawer from 'primevue/drawer';
import { ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import BookForm from '@/components/BookForm.vue';
import { useDiscardConfirmation } from '@/composables/confirmation.composable';
import { useUnsavedChanges } from '@/composables/unsaved-changes.composable';
import type { BookDetail } from '@/model/dto/book-detail.response';
import type { BookWriteRequest } from '@/model/dto/book-write.request';
import { useAuthStore } from '@/stores/auth.store';
import { useBooksStore } from '@/stores/books.store';

const emit = defineEmits<{
  /** Sent after the drawer has hidden, with the book the server stored. */
  created: [book: BookDetail];
  /** The leave animation finished, so the parent may unmount the drawer. */
  closed: [];
}>();

const form = useTemplateRef('form');
const visible = ref(true);
let created: BookDetail | null = null;

const { t } = useI18n();
const authStore = useAuthStore();
const booksStore = useBooksStore();
const confirmDiscard = useDiscardConfirmation();

useUnsavedChanges(() => visible.value && Boolean(form.value?.dirty));

async function requestCloseAsync() {
  if (form.value?.submitting) {
    return;
  }

  if (form.value?.dirty && !(await confirmDiscard())) {
    return;
  }

  visible.value = false;
}

async function saveAsync(book: BookWriteRequest) {
  created = await booksStore.createBookAsync(book);
}

function finishSaving() {
  visible.value = false;
}

function afterHide() {
  if (created) {
    emit('created', created);
  }

  emit('closed');
}

// Logout wins over the dirty guard: sensitive admin input is dropped without asking.
watch(
  () => authStore.verifiedUser,
  (user) => {
    if (!user) {
      visible.value = false;
    }
  },
);
</script>

<template>
  <Drawer
    :visible="visible"
    position="right"
    style="width: min(720px, 100%)"
    :header="t('bookForm.createTitle')"
    :close-button-props="{ title: t('common.close') }"
    :dismissable="false"
    @update:visible="requestCloseAsync"
    @after-hide="afterHide"
  >
    <book-form
      ref="form"
      :submit-label="t('bookForm.create')"
      :save="saveAsync"
      @cancel="requestCloseAsync"
      @saved="finishSaving"
    />
  </Drawer>
</template>
