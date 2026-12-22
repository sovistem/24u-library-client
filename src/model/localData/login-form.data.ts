import * as v from 'valibot';

import type { DeepPartial } from '@/model/deep-partial.type';
import { loginSchema, type LoginRequest } from '@/model/dto/login.request';
import { parseDto } from '@/helpers/result.helper';

type LoginForm = DeepPartial<v.InferInput<typeof loginSchema>>;

/** i18n error keys of invalid login fields. */
export type LoginFormErrors = { username?: string; password?: string };
/** Login form that passed validation, with the credentials to send. */
export type ValidLoginForm = { credentials: LoginRequest; errors: LoginFormErrors };
/** Login form that failed validation. */
export type InvalidLoginForm = { credentials: null; errors: LoginFormErrors };
/** Outcome of validating the login form. */
export type LoginFormValidation = ValidLoginForm | InvalidLoginForm;

/** Creates a passed login form validation. */
export function createValidLoginForm(props: Pick<ValidLoginForm, 'credentials'>): ValidLoginForm {
  return { credentials: props.credentials, errors: {} };
}

/** Creates a failed login form validation. */
export function createInvalidLoginForm(props: Pick<InvalidLoginForm, 'errors'>): InvalidLoginForm {
  return { credentials: null, errors: props.errors };
}

/** Login form state with client-side validation. */
export class LoginLocalData {
  values: LoginForm = { username: '', password: '' };

  parse(): LoginFormValidation {
    const result = parseDto(loginSchema, this.values);

    if (result.success) {
      return createValidLoginForm({ credentials: result.data });
    }

    const { nested } = v.flatten(result.issues);

    return createInvalidLoginForm({
      errors: {
        username: nested?.username && 'auth.invalidUsername',
        password: nested?.password && 'auth.invalidPassword',
      },
    });
  }
}
