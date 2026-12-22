<script setup lang="ts">
import Button from 'primevue/button'
import Card from 'primevue/card'
import Skeleton from 'primevue/skeleton'
import { onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'

import { routeTo } from '@/helpers/route-target.helper'
import { useDashboardStore } from '@/stores/dashboard.store'

const { t } = useI18n()
const dashboardStore = useDashboardStore()

void dashboardStore.loadStatisticsAsync()

onUnmounted(dashboardStore.cancelLoading)
</script>

<template>
  <h1>{{ t('app.title') }}</h1>
  <div class="card-grid">
    <router-link :to="routeTo.books()">
      <Card class="card card-books">
        <template #title>{{ t('dashboard.totalBooks') }}</template>
        <template #content>
          <template v-if="dashboardStore.isLoading">
            <Skeleton
              class="value-skeleton"
              width="4rem"
              height="2.5rem"
              aria-hidden="true"
            />
            <span
              class="visually-hidden"
              role="status"
              >{{ t('common.loading') }}</span
            >
          </template>
          <span
            v-else-if="dashboardStore.totalBooks !== null"
            class="card-value"
            >{{ dashboardStore.totalBooks }}</span
          >
          <template v-else>
            {{ t('dashboard.loadError') }}
            <Button
              :label="t('common.retry')"
              variant="text"
              @click.prevent.stop="dashboardStore.loadStatisticsAsync()"
            />
          </template>
        </template>
      </Card>
    </router-link>

    <Card
      v-for="index in 7"
      :key="index"
      class="card card-placeholder"
    />
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/colors';

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1rem;
  grid-auto-rows: 1fr;
}

.card {
  width: 100%;
  &.card-books {
    background-color: colors.$accent;
    color: colors.$text-white;
    transition: background-color 0.3s ease-in-out;
    &:hover {
      background-color: colors.$accent-hover;
    }
    &:active {
      background-color: colors.$accent-active;
    }
  }
  // Light skeleton so it stays visible on the coloured card.
  .value-skeleton {
    background-color: rgb(255 255 255 / 30%);
  }
  &.card-placeholder {
    background-color: colors.$placeholder;
  }
}

.card-value {
  font-weight: bold;
  font-size: 4rem;
}
</style>
