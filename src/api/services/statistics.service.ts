import type { AnonymousApi, RequestOptions } from '@/api/api'
import { statisticsSchema, type Statistics } from '@/model/dto/statistics.response'

export function getStatisticsAsync(
  api: AnonymousApi,
  options?: RequestOptions,
): Promise<Statistics> {
  return api.getAsync('/api/statistics', statisticsSchema, options)
}
