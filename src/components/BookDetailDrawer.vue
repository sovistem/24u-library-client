<script setup lang="ts">
import Button from 'primevue/button';
import Drawer from 'primevue/drawer';
import Skeleton from 'primevue/skeleton';
import { computed, defineAsyncComponent, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { ApiError } from '@/api/api-error.class';
import { toApiResultAsync } from '@/helpers/result.helper';
import PencilIcon from '@/components/icons/PencilIcon.vue';
import StarIcon from '@/components/icons/StarIcon.vue';
import TrashIcon from '@/components/icons/TrashIcon.vue';
import { useConfirmation, useDiscardConfirmation } from '@/composables/confirmation.composable';
import { useNotification } from '@/composables/notification.composable';
import { useUnsavedChanges } from '@/composables/unsaved-changes.composable';
import type { BookWriteRequest } from '@/model/dto/book-write.request';
import { useAuthStore } from '@/stores/auth.store';
import { useBooksStore } from '@/stores/books.store';
import { BookDetailStatus } from '@/enums/book-detail-status.enum';

const BookForm = defineAsyncComponent(() => import('@/components/BookForm.vue'));

interface Props {
  id?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** The user asked to close (and confirmed leaving unsaved edits); the parent hides the drawer. */
  close: [];
  /** The leave animation finished, so the parent may unmount the drawer. */
  closed: [];
  /** The book was saved; the parent should reload anything that shows it. */
  changed: [];
  /** The book is gone, deleted now or already missing on the server. */
  deleted: [];
}>();

const form = useTemplateRef('form');
const header = useTemplateRef('header');
const editing = ref(false);
const deleting = ref(false);

const { t, n } = useI18n();
const authStore = useAuthStore();
const booksStore = useBooksStore();
const confirm = useConfirmation();
const confirmDiscard = useDiscardConfirmation();
const notification = useNotification();

useUnsavedChanges(() => editing.value && Boolean(form.value?.dirty));

function focusEditButton() {
  header.value?.querySelector<HTMLElement>('.edit-button')?.focus();
}

function loadDetail() {
  editing.value = false;
  if (props.id) {
    void booksStore.loadDetailAsync(props.id);
  } else {
    booksStore.cancelDetailRequest();
  }
}

async function leaveEditingAsync() {
  if (form.value?.submitting) {
    return false;
  }

  if (form.value?.dirty && !(await confirmDiscard())) {
    return false;
  }

  editing.value = false;
  await nextTick();
  focusEditButton();

  return true;
}

async function requestCloseAsync() {
  if (editing.value && !(await leaveEditingAsync())) {
    return;
  }

  emit('close');
}

async function saveAsync(changes: BookWriteRequest) {
  if (!book.value) {
    return;
  }

  await booksStore.updateBookAsync(book.value.id, changes);
}

async function finishSavingAsync() {
  editing.value = false;
  notification.showSuccess(t('bookForm.updated'));
  emit('changed');
  await nextTick();
  focusEditButton();
}

async function deleteAsync() {
  const current = book.value;
  if (!current || deleting.value) {
    return;
  }

  const accepted = await confirm({
    header: t('bookDelete.title'),
    message: t('bookDelete.message', { title: current.title }),
    acceptLabel: t('bookDelete.confirm'),
    rejectLabel: t('common.cancel'),
    danger: true,
  });
  if (!accepted) {
    return;
  }

  deleting.value = true;
  const result = await toApiResultAsync(booksStore.deleteBookAsync(current.id)).finally(() => {
    deleting.value = false;
  });

  if (result.success) {
    notification.showSuccess(t('bookDelete.done', { title: current.title }));
    emit('deleted');

    return;
  }

  // 404 means the book is already gone, which is the requested outcome.
  if (ApiError.matches(result.error, 404, 'NOT_FOUND')) {
    notification.showSuccess(t('bookDelete.alreadyGone'));
    emit('deleted');
  } else if (ApiError.isOutcomeUnknown(result.error)) {
    notification.showError(t('bookDelete.outcomeUnknown'));
  } else {
    notification.showError(t('bookDelete.failed'));
  }
}

const book = computed(() =>
  booksStore.detail?.status === BookDetailStatus.Ready ? booksStore.detail.book : null,
);
const canManage = computed(() => Boolean(authStore.verifiedUser && book.value));

watch(() => props.id, loadDetail, { immediate: true });

// Logout drops the admin form; the public detail stays visible.
watch(
  () => authStore.verifiedUser,
  (user) => {
    if (!user) {
      editing.value = false;
    }
  },
);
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
            <pencil-icon />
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
            <trash-icon />
          </Button>
        </template>
      </div>
    </template>
    <book-form
      v-if="editing && book && authStore.verifiedUser"
      ref="form"
      :key="book.id"
      :book="book"
      :submit-label="t('common.save')"
      :save="saveAsync"
      @cancel="leaveEditingAsync"
      @saved="finishSavingAsync"
    />
    <p
      v-else-if="booksStore.detail?.status === BookDetailStatus.Missing"
      role="status"
    >
      {{ t('books.notFound') }}
    </p>
    <template v-else-if="booksStore.detail?.status === BookDetailStatus.Error">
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
          <star-icon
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
    <div
      v-else
      class="detail-skeleton"
    >
      <span
        class="visually-hidden"
        role="status"
      >
        {{ t('common.loading') }}
      </span>
      <!-- Mirrors the detail layout: title, author line, rating, annotation. -->
      <div aria-hidden="true">
        <Skeleton
          width="60%"
          height="2.5rem"
        />
        <Skeleton
          width="40%"
          height="1.5rem"
        />
        <Skeleton
          width="10rem"
          height="1.5rem"
        />
        <Skeleton
          v-for="line in 4"
          :key="line"
          :width="line === 4 ? '55%' : '100%'"
        />
      </div>
    </div>
  </Drawer>
</template>

<style scoped lang="scss">
.detail-skeleton > div {
  display: grid;
  gap: var(--library-space-4);
  max-width: 72ch;
}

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
