<script setup lang="ts">
import Button from 'primevue/button'
import { onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from 'primevue/card'

import { useDashboardStore } from '@/stores/dashboard.store'
import {routeTo} from "@/helpers/route-target.helper.ts";

const { t } = useI18n()
const dashboard = useDashboardStore()

void dashboard.loadStatisticsAsync()
onUnmounted(dashboard.cancelLoading)
</script>

<template>
  <h1>{{ t('app.title') }}</h1>
  <div class="card-grid">
    <router-link :to="routeTo.books()">
      <Card class="card card-books">
        <template #title>{{ t('dashboard.totalBooks') }}</template>
        <template #content>
          <span v-if="dashboard.isLoading">{{ t('common.loading') }}</span>
          <span
            v-else-if="dashboard.totalBooks !== null"
            class="card-value"
          >{{ dashboard.totalBooks }}</span>
          <template v-else>
            {{ t('dashboard.loadError') }}
            <Button
              :label="t('common.retry')"
              variant="text"
              @click.prevent.stop="dashboard.loadStatisticsAsync()"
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
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 1rem;
  grid-auto-rows: 1fr;
}

.card {
  width: 100%;
  &.card-books {
    background-color: #d94e34;
    color: #FFFFFF;
    transition: background-color 0.3s ease-in-out;
    &:hover {
      background-color: darken(#d94e34, 6%);
    }
    &:active {
      background-color: darken(#d94e34, 10%);
    }
  }
  &.card-placeholder {
    background-color: #c6c6c6;
  }
}

.card-value {
  font-weight: bold;
  font-size: 4rem;
}
</style>
