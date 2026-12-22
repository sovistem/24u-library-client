<script setup lang="ts">
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';

import { ApiError } from '@/api/api-error.class';
import type { BookImportResult } from '@/model/dto/book-import.response';
import { useAuthStore } from '@/stores/auth.store';
import { useBooksStore } from '@/stores/books.store';

const fieldLabels: Record<string, string> = {
  title: 'books.title',
  'author.givenNames': 'bookForm.givenNames',
  'author.familyName': 'bookForm.familyName',
  publicationYear: 'books.publicationYear',
  rating: 'books.rating',
  annotation: 'books.annotation',
  author: 'books.author',
  book: 'bookImport.item',
};

const emit = defineEmits<{
  /** At least one book was imported, so the list is stale. */
  imported: [];
  /** The leave animation finished, so the parent may unmount the dialog. */
  closed: [];
}>();

const visible = ref(true);
const file = ref<File | null>(null);
const fileError = ref<string | null>(null);
const checking = ref(false);
const importing = ref(false);
const failure = ref<string | null>(null);
const result = ref<BookImportResult | null>(null);

const { t, n, te } = useI18n();
const authStore = useAuthStore();
const booksStore = useBooksStore();
const inputId = useId();
const hintId = inputId + '-hint';

function fieldLabel(path: string) {
  return fieldLabels[path] ? t(fieldLabels[path]) : path;
}

function codeLabel(code: string) {
  return te(`bookImport.codes.${code}`)
    ? t(`bookImport.codes.${code}`)
    : t('bookImport.codes.other');
}

function formatSize(bytes: number) {
  return n(bytes / (1024 * 1024), { maximumFractionDigits: 1 }) + ' MB';
}

// A quick local check for obvious mistakes; the server validates the file independently.
async function checkFileAsync(selected: File): Promise<string | null> {
  if (selected.size === 0) {
    return 'bookImport.errors.empty';
  }

  if (limits.value && selected.size > limits.value.maxFileSizeBytes) {
    return 'bookImport.errors.tooLarge';
  }

  let content: unknown;
  try {
    content = JSON.parse(await selected.text());
  } catch {
    return 'bookImport.errors.invalidJson';
  }

  if (
    typeof content !== 'object' ||
    content === null ||
    !('schemaVersion' in content) ||
    !('books' in content) ||
    !Array.isArray(content.books)
  ) {
    return 'bookImport.errors.invalidEnvelope';
  }

  if (content.schemaVersion !== 1) {
    return 'bookImport.errors.unsupportedVersion';
  }

  if (limits.value && content.books.length > limits.value.maxItems) {
    return 'bookImport.errors.tooManyItems';
  }

  return null;
}

async function selectFileAsync(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) {
    return;
  }

  const selected = event.target.files?.[0] ?? null;
  file.value = null;
  failure.value = null;
  result.value = null;
  fileError.value = null;
  if (!selected) {
    return;
  }

  checking.value = true;
  try {
    fileError.value = await checkFileAsync(selected);
    if (!fileError.value) {
      file.value = selected;
    }
  } finally {
    checking.value = false;
  }
}

function describeFailure(error: unknown) {
  if (ApiError.isOutcomeUnknown(error)) {
    return 'bookImport.errors.outcomeUnknown';
  }

  if (!(error instanceof ApiError)) {
    return 'bookImport.errors.failed';
  }

  switch (error.status) {
    case 400:
      return 'bookImport.errors.invalidJson';
    case 401:
      return 'bookForm.sessionExpired';
    case 413:
      return 'bookImport.errors.tooLarge';
    case 422: {
      const codes = Object.values(error.fieldErrors ?? {}).flat();
      if (codes.includes('TOO_MANY_ITEMS')) {
        return 'bookImport.errors.tooManyItems';
      }

      if (codes.includes('UNSUPPORTED_VERSION')) {
        return 'bookImport.errors.unsupportedVersion';
      }

      return 'bookImport.errors.invalidEnvelope';
    }

    case 503:
      return 'bookImport.errors.busy';
    default:
      return 'bookImport.errors.failed';
  }
}

async function importAsync() {
  if (!file.value || importing.value) {
    return;
  }

  importing.value = true;
  failure.value = null;
  try {
    result.value = await booksStore.importBooksAsync(file.value);
    if (result.value.importedItems > 0) {
      emit('imported');
    }
  } catch (error) {
    failure.value = describeFailure(error);
  } finally {
    importing.value = false;
  }
}

const limits = computed(() => booksStore.capabilities?.import ?? null);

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
  <Dialog
    v-model:visible="visible"
    modal
    :header="t('bookImport.title')"
    :draggable="false"
    :closable="!importing"
    :close-on-escape="!importing"
    style="width: min(40rem, calc(100vw - 2rem))"
    @after-hide="emit('closed')"
  >
    <form
      class="import-form"
      :aria-busy="importing || checking"
      @submit.prevent="importAsync"
    >
      <label :for="inputId">{{ t('bookImport.file') }}</label>
      <input
        :id="inputId"
        type="file"
        accept=".json,application/json"
        autofocus
        :aria-describedby="hintId"
        :aria-invalid="fileError ? true : undefined"
        :disabled="importing"
        @change="selectFileAsync"
      />
      <p
        :id="hintId"
        class="hint"
      >
        <template v-if="limits">
          {{
            t('bookImport.limits', {
              size: formatSize(limits.maxFileSizeBytes),
              count: n(limits.maxItems),
            })
          }}
        </template>
        <template v-else>{{ t('bookImport.limitsUnavailable') }}</template>
      </p>
      <p
        v-if="fileError"
        class="error"
        role="alert"
      >
        {{ t(fileError) }}
      </p>
      <p
        v-if="failure"
        class="error"
        role="alert"
      >
        {{ t(failure) }}
      </p>

      <section
        v-if="result"
        class="result"
        role="status"
        :aria-label="t('bookImport.resultTitle')"
      >
        <h3>{{ t('bookImport.resultTitle') }}</h3>
        <dl>
          <dt>{{ t('bookImport.total') }}</dt>
          <dd>{{ n(result.totalItems) }}</dd>
          <dt>{{ t('bookImport.imported') }}</dt>
          <dd>{{ n(result.importedItems) }}</dd>
          <dt>{{ t('bookImport.duplicates') }}</dt>
          <dd>{{ n(result.duplicateItems) }}</dd>
          <dt>{{ t('bookImport.invalid') }}</dt>
          <dd>{{ n(result.invalidItems) }}</dd>
        </dl>
        <template v-if="result.errors.length">
          <h4>{{ t('bookImport.invalidDetails') }}</h4>
          <ul class="item-errors">
            <li
              v-for="item in result.errors"
              :key="item.index"
            >
              <strong>{{ t('bookImport.itemNumber', { number: item.index + 1 }) }}</strong>
              <ul>
                <li
                  v-for="(codes, path) in item.errors"
                  :key="path"
                >
                  {{ fieldLabel(String(path)) }}: {{ codes.map(codeLabel).join(', ') }}
                </li>
              </ul>
            </li>
          </ul>
        </template>
      </section>

      <div class="actions">
        <Button
          type="button"
          severity="secondary"
          :label="t(result ? 'common.close' : 'common.cancel')"
          :disabled="importing"
          @click="visible = false"
        />
        <Button
          type="submit"
          :label="t('bookImport.submit')"
          :loading="importing"
          :disabled="!file || importing || checking"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
.import-form {
  display: grid;
  gap: var(--library-space-3);
}

label {
  font-weight: var(--library-weight-medium);
}

input[type='file'] {
  max-width: 100%;
}

.hint,
.error {
  margin: 0;
}

.hint {
  font-size: var(--library-font-size-sm);
}

.error {
  color: var(--p-red-700);
}

.result {
  h3,
  h4 {
    margin: var(--library-space-2) 0;
  }

  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--library-space-1) var(--library-space-4);
    margin: 0;
  }

  dd {
    margin: 0;
    font-weight: var(--library-weight-semibold);
  }
}

.item-errors {
  max-height: 16rem;
  overflow-y: auto;
  padding-left: var(--library-space-4);
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--library-space-3);
}
</style>
