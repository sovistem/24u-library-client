import {
  createRequestDone,
  createRequestFailed,
  createRequestSuperseded,
  type RequestOutcome,
} from '@/model/request-outcome.type';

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

      return current.signal.aborted ? createRequestSuperseded() : createRequestDone({ value });
    } catch {
      return current.signal.aborted ? createRequestSuperseded() : createRequestFailed();
    } finally {
      if (controller === current) {
        controller = undefined;
      }
    }
  }

  return { runAsync, cancel };
}
