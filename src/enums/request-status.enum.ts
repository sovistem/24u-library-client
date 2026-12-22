/** Status of a request run through `createLatestRequest`. */
export enum RequestStatus {
  Done = 'done',
  Failed = 'failed',
  // A newer request or a cancel replaced this one; its result must be ignored.
  Superseded = 'superseded',
}
