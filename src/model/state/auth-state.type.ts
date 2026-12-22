import type { CurrentUser } from '@/model/dto/current-user.response';
import type { AccessTokenRecord } from '@/helpers/access-token.helper';

/** Session state without a verified user. */
export type PendingAuthState = { status: 'initializing' | 'anonymous' | 'unavailable' };
/** Signed-in session with the verified user and its access token. */
export type AuthenticatedState = {
  status: 'authenticated';
  user: CurrentUser;
  access: AccessTokenRecord;
};

/** Session state held by the auth store. */
export type AuthState = PendingAuthState | AuthenticatedState;

/** Creates a session state that has no user (`initializing`, `anonymous` or `unavailable`). */
export function createPendingAuthState(status: PendingAuthState['status']): PendingAuthState {
  return { status };
}

/** Creates a signed-in session state. */
export function createAuthenticatedState(
  props: Omit<AuthenticatedState, 'status'>,
): AuthenticatedState {
  return { status: 'authenticated', user: props.user, access: props.access };
}
