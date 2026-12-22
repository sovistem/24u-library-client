import * as v from 'valibot';

const problemSchema = v.object({
  type: v.string(),
  title: v.string(),
  status: v.number(),
  code: v.pipe(v.string(), v.nonEmpty()),
  errors: v.optional(v.record(v.string(), v.array(v.string()))),
});

type ErrorKind = 'cancelled' | 'timeout' | 'network' | 'invalidResponse' | 'http';

/** Any failed API call: transport problems, invalid responses, or HTTP Problem Details. */
export class ApiError extends Error {
  readonly kind: ErrorKind;
  readonly status?: number;
  readonly code?: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(kind: ErrorKind, status?: number, problem?: v.InferOutput<typeof problemSchema>) {
    super(kind);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = problem?.code;
    this.fieldErrors = problem?.errors;
  }

  /** True for an HTTP error with exactly this status and Problem Details code. */
  static matches(error: unknown, status: number, code: string): boolean {
    return (
      error instanceof ApiError &&
      error.kind === 'http' &&
      error.status === status &&
      error.code === code
    );
  }

  /** True when no response arrived, so a write may or may not have been applied. */
  static isOutcomeUnknown(error: unknown): boolean {
    return error instanceof ApiError && (error.kind === 'timeout' || error.kind === 'network');
  }

  static fromResponse(status: number, data: unknown) {
    const result = v.safeParse(problemSchema, data);
    if (!result.success || result.output.status !== status) {
      return new ApiError('invalidResponse', status);
    }

    return new ApiError('http', status, result.output);
  }
}
