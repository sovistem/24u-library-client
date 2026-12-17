import type { InjectionKey } from 'vue'
import * as v from 'valibot'

declare global {
  interface Window {
    config?: unknown
  }
}

const externalConfigSchema = v.object({
  apiOrigin: v.pipe(
    v.string(),
    // Check the raw authority before URL normalization can hide a path or credentials.
    v.regex(/^https?:\/\/[^\s/?#@\\]+(?<!:)$/i),
    v.url(),
    v.transform((value) => new URL(value).origin),
  ),
})

export type ExternalConfig = v.InferOutput<typeof externalConfigSchema>

export const externalConfigKey: InjectionKey<ExternalConfig> = Symbol('externalConfig')

export function readExternalConfig() {
  const result = v.safeParse(externalConfigSchema, window.config)
  if (result.success) {
    return { valid: true, config: result.output } as const
  }

  return {
    valid: false,
    error: result.issues[0].path ? 'config.invalidApiOrigin' : 'config.invalidFile',
  } as const
}
