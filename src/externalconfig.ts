import type { InjectionKey } from 'vue';
import * as v from 'valibot';
import { parseDto } from '@/helpers/result.helper';
import {
  createInvalidExternalConfigResult,
  createValidExternalConfigResult,
  type ExternalConfigResult,
} from '@/model/external-config-result.type';

declare global {
  interface Window {
    config?: unknown;
  }
}

/** Validates an API origin (scheme + authority only) and normalises it to `URL.origin`. */
export const apiOriginSchema = v.pipe(
  v.string(),
  // Check the raw authority before URL normalization can hide a path or credentials.
  v.regex(/^https?:\/\/[^\s/?#@\\]+(?<!:)$/i),
  v.url(),
  v.transform((value) => new URL(value).origin),
);

const externalConfigSchema = v.object({ apiOrigin: apiOriginSchema });

/** Runtime configuration loaded from `config.js` before the app starts. */
export type ExternalConfig = v.InferOutput<typeof externalConfigSchema>;

/** Injection key of the validated external configuration. */
export const externalConfigKey: InjectionKey<ExternalConfig> = Symbol('externalConfig');

/** Validates `window.config`; on failure returns the i18n key of the message to show. */
export function readExternalConfig(): ExternalConfigResult {
  const result = parseDto(externalConfigSchema, window.config);
  if (result.success) {
    return createValidExternalConfigResult({ config: result.data });
  }

  return createInvalidExternalConfigResult({
    error: result.issues[0].path ? 'config.invalidApiOrigin' : 'config.invalidFile',
  });
}
