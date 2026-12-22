import * as v from 'valibot';

import { ApiError } from '@/api/api-error.class';
import type { ApiResult, ParseResult } from '@/model/result.type';

/** Validates `input` against a DTO schema without throwing. */
export function parseDto<TSchema extends v.GenericSchema>(
  schema: TSchema,
  input: unknown,
): ParseResult<v.InferOutput<TSchema>> {
  const result = v.safeParse(schema, input);

  if (result.success) {
    return { success: true, data: result.output };
  }

  const errors: Record<string, string[]> = {};

  for (const issue of result.issues) {
    const path = v.getDotPath(issue) ?? '';

    (errors[path] ??= []).push(issue.message);
  }

  return { success: false, errors, issues: result.issues };
}

/**
 * Settles an API call into an `ApiResult`, so consumers branch on `success` instead of
 * try/catch. Anything that is not an `ApiError` is a programming error and still throws.
 */
export async function toApiResultAsync<T>(request: Promise<T>): Promise<ApiResult<T>> {
  try {
    return { success: true, data: await request };
  } catch (error) {
    if (!(error instanceof ApiError)) {
      throw error;
    }

    return { success: false, error };
  }
}
