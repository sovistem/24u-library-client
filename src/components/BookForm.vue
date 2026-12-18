<script setup lang="ts">
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'

import { ApiError } from '@/api/api-error.class'
import FormField from '@/components/FormField.vue'
import type { BookDetail } from '@/model/dto/book-detail.response'
import { currentUtcYear, type BookWriteRequest } from '@/model/dto/book-write.request'
import {
  BookFormLocalData,
  bookFormErrorKey,
  isBookFormField,
  type BookFormErrors,
} from '@/model/localData/book-form.data'

const props = defineProps<{
  book?: BookDetail
  submitLabel: string
  save: (book: BookWriteRequest) => Promise<unknown>
}>()
const emit = defineEmits<{ cancel: []; saved: [] }>()
const { t, n } = useI18n()

const form = useTemplateRef('form')
const data = ref(new BookFormLocalData(props.book))
const submitted = ref(false)
const submitting = ref(false)
const serverErrors = ref<BookFormErrors>({})
const formError = ref<string | null>(null)
const validation = computed(() => data.value.parse())
const errors = computed<BookFormErrors>(() => ({
  ...serverErrors.value,
  ...(submitted.value ? validation.value.errors : {}),
}))
const maxYear = currentUtcYear()
const ratingOptions = computed(() => [
  { label: t('books.unrated'), value: null },
  ...Array.from({ length: 10 }, (_, index) => {
    const value = (index + 1) / 2
    return { label: t('books.ratingValue', { value: n(value) }), value }
  }),
])

const error = (field: keyof BookFormErrors) => {
  const key = errors.value[field]
  return key ? t(key) : undefined
}

async function focusFirstErrorAsync() {
  await nextTick()
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus()
}

function applyServerError(failure: unknown) {
  if (!(failure instanceof ApiError)) {
    formError.value = 'bookForm.saveFailed'
    return
  }
  if (failure.kind === 'timeout' || failure.kind === 'network') {
    // The write may have been committed; never repeat it automatically.
    formError.value = 'bookForm.outcomeUnknown'
  } else if (failure.status === 409 && failure.code === 'DUPLICATE_BOOK') {
    serverErrors.value = { title: 'bookForm.errors.duplicate' }
    formError.value = 'bookForm.duplicate'
  } else if (failure.status === 422 && failure.fieldErrors) {
    const mapped: BookFormErrors = {}
    for (const path of Object.keys(failure.fieldErrors)) {
      if (isBookFormField(path)) mapped[path] = bookFormErrorKey(path)
    }
    serverErrors.value = mapped
    formError.value = Object.keys(mapped).length ? null : 'bookForm.saveFailed'
  } else if (failure.status === 404) {
    formError.value = 'bookForm.notFound'
  } else if (failure.status === 401) {
    formError.value = 'bookForm.sessionExpired'
  } else {
    formError.value = 'bookForm.saveFailed'
  }
}

async function submitAsync() {
  if (submitting.value) return
  submitted.value = true
  serverErrors.value = {}
  formError.value = null
  const { book } = validation.value
  if (!book) {
    await focusFirstErrorAsync()
    return
  }

  submitting.value = true
  try {
    await props.save(book)
    emit('saved')
  } catch (failure) {
    applyServerError(failure)
    await focusFirstErrorAsync()
  } finally {
    submitting.value = false
  }
}

function clearServerError(field: keyof BookFormErrors) {
  if (!serverErrors.value[field]) return
  serverErrors.value = { ...serverErrors.value, [field]: undefined }
}

defineExpose({
  get dirty() {
    return data.value.dirty
  },
  get submitting() {
    return submitting.value
  },
})
</script>

<template>
  <form
    ref="form"
    class="book-form"
    novalidate
    :aria-busy="submitting"
    @submit.prevent="submitAsync"
  >
    <FormField
      v-slot="field"
      :label="t('books.title') + ' *'"
      :error="error('title')"
    >
      <InputText
        v-bind="field"
        v-model="data.values.title"
        maxlength="255"
        autofocus
        :disabled="submitting"
        :invalid="!!errors.title"
        @update:model-value="clearServerError('title')"
      />
    </FormField>
    <div class="author">
      <FormField
        v-slot="field"
        :label="t('bookForm.givenNames')"
        :error="error('author.givenNames')"
      >
        <InputText
          v-bind="field"
          v-model="data.values.author.givenNames"
          maxlength="255"
          :disabled="submitting"
          :invalid="!!errors['author.givenNames']"
          @update:model-value="clearServerError('author.givenNames')"
        />
      </FormField>
      <FormField
        v-slot="field"
        :label="t('bookForm.familyName') + ' *'"
        :error="error('author.familyName')"
      >
        <InputText
          v-bind="field"
          v-model="data.values.author.familyName"
          maxlength="255"
          :disabled="submitting"
          :invalid="!!errors['author.familyName']"
          @update:model-value="clearServerError('author.familyName')"
        />
      </FormField>
    </div>
    <div class="numbers">
      <FormField
        v-slot="field"
        :label="t('books.publicationYear') + ' *'"
        :error="error('publicationYear')"
      >
        <InputNumber
          v-model="data.values.publicationYear"
          :input-id="field.id"
          :aria-invalid="field['aria-invalid']"
          :aria-describedby="field['aria-describedby']"
          :use-grouping="false"
          :min="1"
          :max="maxYear"
          :disabled="submitting"
          :invalid="!!errors.publicationYear"
          @update:model-value="clearServerError('publicationYear')"
        />
      </FormField>
      <FormField
        v-slot="field"
        :label="t('books.rating')"
        :error="error('rating')"
      >
        <Select
          v-model="data.values.rating"
          :label-id="field.id"
          :aria-invalid="field['aria-invalid']"
          :aria-describedby="field['aria-describedby']"
          :options="ratingOptions"
          option-label="label"
          option-value="value"
          :disabled="submitting"
          :invalid="!!errors.rating"
          @update:model-value="clearServerError('rating')"
        />
      </FormField>
    </div>
    <FormField
      v-slot="field"
      :label="t('books.annotation')"
      :error="error('annotation')"
    >
      <Textarea
        v-bind="field"
        v-model="data.values.annotation"
        rows="6"
        maxlength="10000"
        auto-resize
        :disabled="submitting"
        :invalid="!!errors.annotation"
        @update:model-value="clearServerError('annotation')"
      />
    </FormField>
    <p
      v-if="formError"
      class="form-error"
      role="alert"
      tabindex="-1"
    >
      {{ t(formError) }}
    </p>
    <div class="actions">
      <Button
        type="button"
        severity="secondary"
        variant="outlined"
        :label="t('common.cancel')"
        :disabled="submitting"
        @click="emit('cancel')"
      />
      <Button
        type="submit"
        :label="submitLabel"
        :loading="submitting"
        :disabled="submitting"
      />
    </div>
  </form>
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/breakpoints' as bp;

.book-form {
  display: grid;
  gap: var(--library-space-4);
}

.author,
.numbers {
  display: grid;
  gap: var(--library-space-4);

  @include bp.breakpoint-up(sm) {
    grid-template-columns: 1fr 1fr;
  }
}

:deep(input),
:deep(textarea),
:deep(.p-select),
:deep(.p-inputnumber) {
  width: 100%;
  min-width: 0;
}

.form-error {
  margin: 0;
  color: var(--p-red-700);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--library-space-3);
}
</style>
