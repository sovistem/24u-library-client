import type { AnonymousApi, RequestOptions } from '@/api/api';
import { capabilitiesSchema, type Capabilities } from '@/model/dto/capabilities.response';

/** Public endpoint describing server limits. */
export function createCapabilitiesService(api: AnonymousApi) {
  return {
    getCapabilitiesAsync(options?: RequestOptions): Promise<Capabilities> {
      return api.getAsync('/api/capabilities', capabilitiesSchema, options);
    },
  };
}
