<script setup lang="ts">
import Drawer from 'primevue/drawer'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import StarIcon from '@/components/icons/StarIcon.vue'
import { useBooksStore } from '@/stores/books.store'

const props = defineProps<{ id?: string }>()
defineEmits<{ close: []; closed: [] }>()
const { t, n } = useI18n()
const books = useBooksStore()

const book = computed(() => (books.detail?.status === 'ready' ? books.detail.book : null))

function loadDetail() {
  if (props.id) void books.loadDetailAsync(props.id)
  else books.cancelDetailRequest()
}

watch(() => props.id, loadDetail, { immediate: true })
</script>

<template>
  <Drawer
    :visible="Boolean(id)"
    style="width: min(980px, 100%)"
    position="right"
    :header="t('books.detail')"
    :aria-label="t('books.detail')"
    :close-button-props="{ title: t('common.close') }"
    @after-hide="$emit('closed')"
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
