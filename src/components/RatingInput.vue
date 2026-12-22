<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

import CloseIcon from '@/components/icons/CloseIcon.vue';
import StarIcon from '@/components/icons/StarIcon.vue';

// Star rating from 0.5 to 5 in half steps; null means unrated. Works as one ARIA slider.
// Attributes such as id, aria-label and aria-describedby go to the slider itself.
defineOptions({ inheritAttrs: false });

const step = 0.5;
const max = 5;

interface Props {
  disabled?: boolean;
  invalid?: boolean;
}

const props = defineProps<Props>();

const model = defineModel<number | null>({ required: true });

const preview = ref<number | null>(null);

const { t, n } = useI18n();

function set(value: number | null) {
  if (props.disabled) {
    return;
  }

  model.value = value === null ? null : Math.min(max, Math.max(step, value));
}

// The left half of a star gives x.5, the right half a whole star.
function valueAt(event: MouseEvent, star: number) {
  if (!(event.currentTarget instanceof HTMLElement)) {
    return star;
  }

  const { left, width } = event.currentTarget.getBoundingClientRect();

  return event.clientX - left < width / 2 ? star - step : star;
}

function onKeydown(event: KeyboardEvent) {
  const current = model.value ?? 0;
  const keys: Record<string, () => number | null> = {
    ArrowRight: () => current + step,
    ArrowUp: () => current + step,
    ArrowLeft: () => (current - step < step ? null : current - step),
    ArrowDown: () => (current - step < step ? null : current - step),
    Home: () => step,
    End: () => max,
    Delete: () => null,
    Backspace: () => null,
  };
  const next = keys[event.key];
  if (!next) {
    return;
  }

  event.preventDefault();
  set(next());
}

const shown = computed(() => preview.value ?? model.value ?? 0);
const valueText = computed(() =>
  model.value === null ? t('books.unrated') : t('books.ratingValue', { value: n(model.value) }),
);
</script>

<template>
  <div class="rating-input">
    <div
      v-bind="$attrs"
      class="stars"
      role="slider"
      :tabindex="disabled ? -1 : 0"
      aria-valuemin="0"
      :aria-valuemax="max"
      :aria-valuenow="model ?? 0"
      :aria-valuetext="valueText"
      :aria-disabled="disabled || undefined"
      :aria-invalid="invalid || undefined"
      :class="{ disabled, invalid }"
      @keydown="onKeydown"
      @mouseleave="preview = null"
    >
      <span
        v-for="star in max"
        :key="star"
        class="star"
        @mousemove="disabled || (preview = valueAt($event, star))"
        @click="set(valueAt($event, star))"
      >
        <star-icon :value="shown - (star - 1)" />
      </span>
    </div>
    <span
      class="value"
      aria-hidden="true"
    >
      {{ valueText }}
    </span>
    <button
      v-if="model !== null"
      v-tooltip.bottom="t('bookForm.clearRating')"
      type="button"
      class="clear"
      :aria-label="t('bookForm.clearRating')"
      :disabled="disabled"
      @click="set(null)"
    >
      <close-icon />
    </button>
  </div>
</template>

<style scoped lang="scss">
.rating-input {
  display: flex;
  align-items: center;
  gap: var(--library-space-2);
  min-height: 44px;
}

.stars {
  display: inline-flex;
  border-radius: var(--library-space-1);
  color: var(--library-primary);
  font-size: 1.5rem;
  cursor: pointer;

  &.invalid {
    outline: 1px solid var(--p-red-700);
  }

  &.disabled {
    cursor: default;
    opacity: 0.6;
  }
}

// Each star is a 44px-high hit area split into two halves.
.star {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 44px;
}

.value {
  font-weight: var(--library-weight-medium);
}

.clear {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--library-primary);
  cursor: pointer;

  &:hover {
    background: var(--p-primary-50);
  }
}
</style>
