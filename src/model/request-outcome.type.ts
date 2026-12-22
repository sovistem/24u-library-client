/** Request finished and its result is current. */
export type RequestDone<Result> = { status: 'done'; value: Result };
/** Request failed while it was still current. */
export type RequestFailed = { status: 'failed' };
/** A newer request or a cancel replaced this one; its result must be ignored. */
export type RequestSuperseded = { status: 'superseded' };

/** Result of a request run through `createLatestRequest`. */
export type RequestOutcome<Result> = RequestDone<Result> | RequestFailed | RequestSuperseded;

/** Creates a `done` request outcome. */
export function createRequestDone<Result>(
  props: Omit<RequestDone<Result>, 'status'>,
): RequestDone<Result> {
  return { status: 'done', value: props.value };
}

/** Creates a `failed` request outcome. */
export function createRequestFailed(): RequestFailed {
  return { status: 'failed' };
}

/** Creates a `superseded` request outcome. */
export function createRequestSuperseded(): RequestSuperseded {
  return { status: 'superseded' };
}
