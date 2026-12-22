import type * as v from 'valibot';

import type { ApiError } from '@/api/api-error.class';

/** Outcome of validating unknown input against a valibot schema. */
export type ParseResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      /** Messages keyed by dot path (`'author.familyName'`); root-level issues use `''`. */
      errors: Record<string, string[]>;
      issues: [v.BaseIssue<unknown>, ...v.BaseIssue<unknown>[]];
    };

/** Outcome of an API call: the parsed DTO, or the `ApiError` the request failed with. */
export type ApiResult<T> = { success: true; data: T } | { success: false; error: ApiError };
