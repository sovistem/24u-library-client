<script setup lang="ts">
interface Props {
  value: number;
}

defineProps<Props>();
</script>

<template>
  <svg
    viewBox="0 0 24 24"
    width="1.25em"
    height="1.25em"
    aria-hidden="true"
  >
    <path
      d="M12 2 15 8.5 22 9.5 17 14.5 18.2 22 12 18.5 5.8 22 7 14.5 2 9.5 9 8.5Z"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linejoin="round"
      :fill="value >= 1 ? 'currentColor' : 'none'"
    />
    <path
      v-if="value === 0.5"
      d="M12 2V18.5L5.8 22 7 14.5 2 9.5 9 8.5Z"
      fill="currentColor"
    />
  </svg>
</template>
