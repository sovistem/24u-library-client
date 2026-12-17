<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterView } from 'vue-router'

const { t, locale } = useI18n()
document.documentElement.lang = locale.value
document.title = t('app.title')
</script>

<template>
  <RouterView />
</template>
