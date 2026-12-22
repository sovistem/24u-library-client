/** Outcome of a logout; `Unconfirmed` means no response proved the server ended the session. */
export enum LogoutResult {
  SignedOut = 'signedOut',
  Conflict = 'conflict',
  Unconfirmed = 'unconfirmed',
}
