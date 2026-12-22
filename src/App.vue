<script setup lang="ts">
import ConfirmDialog from 'primevue/confirmdialog';
import Toast from 'primevue/toast';
import { useI18n } from 'vue-i18n';

import AppLayout from '@/layouts/AppLayout.vue';

const { t, locale } = useI18n();
document.documentElement.lang = locale.value;
document.title = t('app.title');
</script>

<template>
  <Toast
    position="top-center"
    :close-button-props="{ title: t('common.close'), autofocus: false }"
    style="max-width: calc(100vw - 2rem)"
  />
  <confirm-dialog
    :draggable="false"
    style="width: min(28rem, calc(100vw - 2rem))"
  />
  <app-layout />
</template>
