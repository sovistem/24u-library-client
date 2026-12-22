<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';

import { routeTo } from '@/helpers/route-target.helper';

const { t } = useI18n();
</script>

<template>
  <h1>{{ t('notFound.title') }}</h1>
  <router-link :to="routeTo.books()">{{ t('dashboard.openCatalog') }}</router-link>
</template>
