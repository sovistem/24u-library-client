<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { routeTo } from '@/router/route-target.helper'
import { useDashboardStore } from '@/stores/dashboard.store'

const { t } = useI18n()
const dashboard = useDashboardStore()
</script>

<template>
  <h1>{{ t('app.title') }}</h1>
  <dl>
    <dt>{{ t('dashboard.totalBooks') }}</dt>
    <dd>{{ dashboard.totalBooks ?? t('common.unavailable') }}</dd>
  </dl>
  <RouterLink :to="routeTo.books()">{{ t('dashboard.openCatalog') }}</RouterLink>
</template>
