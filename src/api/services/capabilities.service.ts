import type { AnonymousApi, RequestOptions } from '@/api/api'
import { capabilitiesSchema, type Capabilities } from '@/model/dto/capabilities.response'

export function createCapabilitiesService(api: AnonymousApi) {
  return {
    getCapabilitiesAsync(options?: RequestOptions): Promise<Capabilities> {
      return api.getAsync('/api/capabilities', capabilitiesSchema, options)
    },
  }
}
