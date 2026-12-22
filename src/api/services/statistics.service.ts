import type { AnonymousApi, RequestOptions } from '@/api/api';
import { statisticsSchema, type Statistics } from '@/model/dto/statistics.response';

/** Public catalogue statistics. */
export function createStatisticsService(api: AnonymousApi) {
  return {
    getStatisticsAsync(options?: RequestOptions): Promise<Statistics> {
      return api.getAsync('/api/statistics', statisticsSchema, options);
    },
  };
}
