<script setup lang="ts">
import Drawer from 'primevue/drawer'
import { ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import BookForm from '@/components/BookForm.vue'
import { useConfirmation } from '@/composables/confirmation.composable'
import { useUnsavedChanges } from '@/composables/unsaved-changes.composable'
import type { BookDetail } from '@/model/dto/book-detail.response'
import type { BookWriteRequest } from '@/model/dto/book-write.request'
import { useAuthStore } from '@/stores/auth.store'
import { useBooksStore } from '@/stores/books.store'

const emit = defineEmits<{ created: [book: BookDetail]; closed: [] }>()
const { t } = useI18n()
const auth = useAuthStore()
const books = useBooksStore()
const confirmDiscard = useDiscardConfirmation()
const form = useTemplateRef('form')
const visible = ref(true)
let created: BookDetail | null = null

useUnsavedChanges(() => visible.value && Boolean(form.value?.dirty))

function useDiscardConfirmation() {
  const confirm = useConfirmation()
  return () =>
    confirm({
      header: t('bookForm.discardTitle'),
      message: t('bookForm.discardMessage'),
      acceptLabel: t('bookForm.discard'),
      rejectLabel: t('bookForm.keepEditing'),
      danger: true,
    })
}

async function requestCloseAsync() {
  if (form.value?.submitting) return
  if (form.value?.dirty && !(await confirmDiscard())) return
  visible.value = false
}

const saveAsync = async (book: BookWriteRequest) => {
  created = await books.createBookAsync(book)
}

function finishSaving() {
  visible.value = false
}

function afterHide() {
  if (created) emit('created', created)
  emit('closed')
}

// Logout wins over the dirty guard: sensitive admin input is dropped without asking.
watch(
  () => auth.verifiedUser,
  (user) => {
    if (!user) visible.value = false
  },
)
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
    <BookForm
      ref="form"
      :submit-label="t('bookForm.create')"
      :save="saveAsync"
      @cancel="requestCloseAsync"
      @saved="finishSaving"
    />
  </Drawer>
</template>
