<script setup lang="ts">
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import { computed, defineAsyncComponent, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { ApiError } from '@/api/api-error.class'
import PencilIcon from '@/components/icons/PencilIcon.vue'
import StarIcon from '@/components/icons/StarIcon.vue'
import TrashIcon from '@/components/icons/TrashIcon.vue'
import { useConfirmation } from '@/composables/confirmation.composable'
import { useNotification } from '@/composables/notification.composable'
import { useUnsavedChanges } from '@/composables/unsaved-changes.composable'
import type { BookWriteRequest } from '@/model/dto/book-write.request'
import { useAuthStore } from '@/stores/auth.store'
import { useBooksStore } from '@/stores/books.store'

const BookForm = defineAsyncComponent(() => import('@/components/BookForm.vue'))
const props = defineProps<{ id?: string }>()
const emit = defineEmits<{ close: []; closed: []; changed: []; deleted: [] }>()
const { t, n } = useI18n()
const auth = useAuthStore()
const books = useBooksStore()
const confirm = useConfirmation()
const notification = useNotification()
const form = useTemplateRef('form')
const header = useTemplateRef('header')
const focusEditButton = () => header.value?.querySelector<HTMLElement>('.edit-button')?.focus()
const editing = ref(false)
const deleting = ref(false)

const book = computed(() => (books.detail?.status === 'ready' ? books.detail.book : null))
const canManage = computed(() => Boolean(auth.verifiedUser && book.value))

useUnsavedChanges(() => editing.value && Boolean(form.value?.dirty))

function loadDetail() {
  editing.value = false
  if (props.id) void books.loadDetailAsync(props.id)
  else books.cancelDetailRequest()
}

watch(() => props.id, loadDetail, { immediate: true })

// Logout drops the admin form; the public detail stays visible.
watch(
  () => auth.verifiedUser,
  (user) => {
    if (!user) editing.value = false
  },
)

const confirmDiscard = () =>
  confirm({
    header: t('bookForm.discardTitle'),
    message: t('bookForm.discardMessage'),
    acceptLabel: t('bookForm.discard'),
    rejectLabel: t('bookForm.keepEditing'),
    danger: true,
  })

async function leaveEditingAsync() {
  if (form.value?.submitting) return false
  if (form.value?.dirty && !(await confirmDiscard())) return false
  editing.value = false
  await nextTick()
  focusEditButton()
  return true
}

async function requestCloseAsync() {
  if (editing.value && !(await leaveEditingAsync())) return
  emit('close')
}

const saveAsync = async (changes: BookWriteRequest) => {
  if (!book.value) return
  await books.updateBookAsync(book.value.id, changes)
}

async function finishSavingAsync() {
  editing.value = false
  notification.showSuccess(t('bookForm.updated'))
  emit('changed')
  await nextTick()
  focusEditButton()
}

async function deleteAsync() {
  const current = book.value
  if (!current || deleting.value) return
  const accepted = await confirm({
    header: t('bookDelete.title'),
    message: t('bookDelete.message', { title: current.title }),
    acceptLabel: t('bookDelete.confirm'),
    rejectLabel: t('common.cancel'),
    danger: true,
  })
  if (!accepted) return

  deleting.value = true
  try {
    await books.deleteBookAsync(current.id)
    notification.showSuccess(t('bookDelete.done', { title: current.title }))
    emit('deleted')
  } catch (error) {
    // 404 means the book is already gone, which is the requested outcome.
    if (error instanceof ApiError && error.status === 404 && error.code === 'NOT_FOUND') {
      notification.showSuccess(t('bookDelete.alreadyGone'))
      emit('deleted')
    } else if (
      error instanceof ApiError &&
      (error.kind === 'timeout' || error.kind === 'network')
    ) {
      notification.showError(t('bookDelete.outcomeUnknown'))
    } else {
      notification.showError(t('bookDelete.failed'))
    }
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <Drawer
    :visible="Boolean(id)"
    style="width: min(980px, 100%)"
    position="right"
    :aria-label="t('books.detail')"
    :close-button-props="{ title: t('common.close') }"
    :dismissable="!editing"
    :close-on-escape="!editing"
    @after-hide="$emit('closed')"
    @update:visible="requestCloseAsync"
  >
    <template #header>
      <div
        ref="header"
        class="drawer-header"
      >
        <span class="drawer-title">
          {{ t(editing ? 'bookForm.editTitle' : 'books.detail') }}
        </span>
        <template v-if="canManage && !editing">
          <Button
            class="edit-button"
            variant="text"
            rounded
            :aria-label="t('bookForm.edit')"
            :title="t('bookForm.edit')"
            :disabled="deleting"
            @click="editing = true"
          >
            <PencilIcon />
          </Button>
          <Button
            variant="text"
            rounded
            severity="danger"
            :aria-label="t('bookDelete.action')"
            :title="t('bookDelete.action')"
            :loading="deleting"
            :disabled="deleting"
            @click="deleteAsync"
          >
            <TrashIcon />
          </Button>
        </template>
      </div>
    </template>
    <BookForm
      v-if="editing && book && auth.verifiedUser"
      ref="form"
      :key="book.id"
      :book="book"
      :submit-label="t('common.save')"
      :save="saveAsync"
      @cancel="leaveEditingAsync"
      @saved="finishSavingAsync"
    />
    <p
      v-else-if="books.detail?.status === 'missing'"
      role="status"
    >
      {{ t('books.notFound') }}
    </p>
    <template v-else-if="books.detail?.status === 'error'">
      <p role="alert">{{ t('books.loadError') }}</p>
      <button
        type="button"
        @click="loadDetail"
      >
        {{ t('common.retry') }}
      </button>
    </template>
    <article
      v-else-if="book"
      class="book-detail"
    >
      <h2>{{ book.title }}</h2>
      <p class="author">
        {{ book.author.givenNames }} {{ book.author.familyName }} · {{ book.publicationYear }}
      </p>
      <h3>{{ t('books.rating') }}</h3>
      <p v-if="book.rating === null">{{ t('books.unrated') }}</p>
      <p
        v-else
        class="rating"
      >
        <span aria-hidden="true">
          <StarIcon
            v-for="star in 5"
            :key="star"
            :value="book.rating - (star - 1)"
          />
        </span>
        {{ t('books.ratingValue', { value: n(book.rating) }) }}
      </p>
      <h3>{{ t('books.annotation') }}</h3>
      <p class="annotation">{{ book.annotation || t('books.noAnnotation') }}</p>
    </article>
    <p
      v-else
      role="status"
    >
      {{ t('common.loading') }}
    </p>
  </Drawer>
</template>

<style scoped lang="scss">
.drawer-header {
  display: flex;
  align-items: center;
  gap: var(--library-space-1);
  min-width: 0;
}

.drawer-title {
  margin-right: var(--library-space-2);
  font-size: var(--library-font-size-lg);
  font-weight: var(--library-weight-semibold);
}

.book-detail {
  overflow-wrap: anywhere;

  h2 {
    margin-bottom: var(--library-space-2);
    font-size: var(--library-font-size-h1);
  }

  h3 {
    margin: var(--library-space-8) 0 var(--library-space-2);
  }

  p {
    margin: 0;
  }
}

.author {
  font-size: var(--library-font-size-lg);
}

.rating {
  display: flex;
  align-items: center;
  gap: var(--library-space-3);
  font-weight: var(--library-weight-medium);

  span {
    display: flex;
    gap: var(--library-space-1);
    color: var(--library-primary);
  }
}

.annotation {
  max-width: 72ch;
  white-space: pre-wrap;
  line-height: 1.65;
}
</style>
