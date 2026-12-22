/** Status of the session held by the auth store. */
export enum AuthStatus {
  Initializing = 'initializing',
  Anonymous = 'anonymous',
  Unavailable = 'unavailable',
  Authenticated = 'authenticated',
}
