import type { ExternalConfig } from '@/externalconfig';

/** Valid runtime configuration. */
export type ValidExternalConfigResult = { valid: true; config: ExternalConfig };
/** Invalid runtime configuration with the i18n key of the message to show. */
export type InvalidExternalConfigResult = {
  valid: false;
  error: 'config.invalidApiOrigin' | 'config.invalidFile';
};

/** Outcome of validating `window.config`. */
export type ExternalConfigResult = ValidExternalConfigResult | InvalidExternalConfigResult;

/** Creates a valid configuration result. */
export function createValidExternalConfigResult(
  props: Omit<ValidExternalConfigResult, 'valid'>,
): ValidExternalConfigResult {
  return { valid: true, config: props.config };
}

/** Creates an invalid configuration result. */
export function createInvalidExternalConfigResult(
  props: Omit<InvalidExternalConfigResult, 'valid'>,
): InvalidExternalConfigResult {
  return { valid: false, error: props.error };
}
