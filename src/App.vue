<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import AppLayout from '@/layouts/AppLayout.vue'

const { t, locale } = useI18n()
document.documentElement.lang = locale.value
document.title = t('app.title')
</script>

<template>
  <AppLayout />
</template>
