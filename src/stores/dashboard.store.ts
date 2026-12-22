import { defineStore } from 'pinia';
import { inject, ref } from 'vue';

import { anonymousApiKey } from '@/api/api';
import { createStatisticsService } from '@/api/services/statistics.service';
import { createLatestRequest } from '@/helpers/latest-request.helper';
import { RequestStatus } from '@/enums/request-status.enum';

/** Dashboard statistics. */
export const useDashboardStore = defineStore('dashboard', () => {
  const api = inject(anonymousApiKey);
  if (!api) {
    throw new Error('Missing anonymous API');
  }

  const statisticsService = createStatisticsService(api);

  const totalBooks = ref<number | null>(null);
  const isLoading = ref(false);
  const request = createLatestRequest();

  function cancelLoading() {
    request.cancel();
    isLoading.value = false;
  }

  const loadStatisticsAsync = async () => {
    isLoading.value = true;
    const outcome = await request.runAsync((signal) =>
      statisticsService.getStatisticsAsync({ signal }),
    );
    if (outcome.status === RequestStatus.Superseded) {
      return;
    }

    isLoading.value = false;
    totalBooks.value = outcome.status === RequestStatus.Done ? outcome.value.totalBooks : null;
  };

  return { totalBooks, isLoading, loadStatisticsAsync, cancelLoading };
});
