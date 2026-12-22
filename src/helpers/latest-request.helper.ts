/** Result of a request run through `createLatestRequest`. */
export type RequestOutcome<Result> =
  | { status: 'done'; value: Result }
  | { status: 'failed' }
  // A newer request or a cancel replaced this one; its result must be ignored.
  | { status: 'superseded' };

/** Keeps only the latest request alive: starting a new one or cancelling aborts the previous. */
export function createLatestRequest() {
  let controller: AbortController | undefined;

  function cancel() {
    controller?.abort();
    controller = undefined;
  }

  async function runAsync<Result>(
    task: (signal: AbortSignal) => Promise<Result>,
  ): Promise<RequestOutcome<Result>> {
    cancel();
    const current = new AbortController();
    controller = current;
    try {
      const value = await task(current.signal);

      return current.signal.aborted ? { status: 'superseded' } : { status: 'done', value };
    } catch {
      return current.signal.aborted ? { status: 'superseded' } : { status: 'failed' };
    } finally {
      if (controller === current) {
        controller = undefined;
      }
    }
  }

  return { runAsync, cancel };
}
