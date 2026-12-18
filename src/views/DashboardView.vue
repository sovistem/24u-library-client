<script setup lang="ts">
import Button from 'primevue/button'
import { onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'

import { routeTo } from '@/helpers/route-target.helper.ts'
import { useDashboardStore } from '@/stores/dashboard.store'

const { t } = useI18n()
const dashboard = useDashboardStore()

void dashboard.loadStatisticsAsync()
onUnmounted(dashboard.cancelLoading)
</script>

<template>
  <h1>{{ t('app.title') }}</h1>
  <dl>
    <dt>{{ t('dashboard.totalBooks') }}</dt>
    <dd aria-live="polite">
      <span v-if="dashboard.isLoading">{{ t('common.loading') }}</span>
      <span v-else-if="dashboard.totalBooks !== null">{{ dashboard.totalBooks }}</span>
      <template v-else>
        {{ t('dashboard.loadError') }}
        <Button
          :label="t('common.retry')"
          variant="text"
          @click="dashboard.loadStatisticsAsync()"
        />
      </template>
    </dd>
  </dl>
  <Button
    as-child
    v-slot="{ class: buttonClass }"
  >
    <RouterLink
      :class="buttonClass"
      :to="routeTo.books()"
    >
      {{ t('dashboard.openCatalog') }}
    </RouterLink>
  </Button>
</template>

<style scoped lang="scss">
dl {
  margin: 0 0 var(--library-space-6);
}

dt {
  font-weight: var(--library-weight-medium);
}

dd {
  margin: var(--library-space-1) 0 0;
}
</style>
