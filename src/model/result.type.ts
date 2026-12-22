import type * as v from 'valibot';

import type { ApiError } from '@/api/api-error.class';

/** Successful branch shared by `ParseResult` and `ApiResult`. */
export type SuccessResult<T> = { success: true; data: T };

/** Failed validation: messages and the raw valibot issues. */
export type ParseFailure = {
  success: false;
  /** Messages keyed by dot path (`'author.familyName'`); root-level issues use `''`. */
  errors: Record<string, string[]>;
  issues: [v.BaseIssue<unknown>, ...v.BaseIssue<unknown>[]];
};

/** Failed API call with the `ApiError` the request failed with. */
export type ApiFailure = { success: false; error: ApiError };

/** Outcome of validating unknown input against a valibot schema. */
export type ParseResult<T> = SuccessResult<T> | ParseFailure;

/** Outcome of an API call: the parsed DTO, or the `ApiError` the request failed with. */
export type ApiResult<T> = SuccessResult<T> | ApiFailure;

/** Creates the successful branch of a `ParseResult` or `ApiResult`. */
export function createSuccessResult<T>(props: Omit<SuccessResult<T>, 'success'>): SuccessResult<T> {
  return { success: true, data: props.data };
}

/** Creates a failed `ParseResult`. */
export function createParseFailure(props: Omit<ParseFailure, 'success'>): ParseFailure {
  return { success: false, errors: props.errors, issues: props.issues };
}

/** Creates a failed `ApiResult`. */
export function createApiFailure(props: Omit<ApiFailure, 'success'>): ApiFailure {
  return { success: false, error: props.error };
}
