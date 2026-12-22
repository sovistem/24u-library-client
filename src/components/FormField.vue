<script setup lang="ts">
import { useId } from 'vue';

interface Props {
  label: string;
  error?: string;
}

defineProps<Props>();

const inputId = useId();
const errorId = inputId + '-error';
</script>

<template>
  <div class="form-field">
    <label :for="inputId">{{ label }}</label>
    <slot
      v-bind="{
        id: inputId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
      }"
    />
    <small
      v-if="error"
      :id="errorId"
      role="alert"
    >
      {{ error }}
    </small>
  </div>
</template>

<style scoped lang="scss">
.form-field {
  display: grid;
  // Keep label, control and error packed at the top when a neighbouring field is taller.
  align-content: start;
  gap: var(--library-space-1);
}

small {
  color: var(--p-red-700, #b91c1c);
}
</style>
