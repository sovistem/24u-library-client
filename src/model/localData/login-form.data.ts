import * as v from 'valibot';

import type { DeepPartial } from '@/model/deep-partial.type';
import { loginSchema } from '@/model/dto/login.request';
import { parseDto } from '@/helpers/result.helper';

type LoginForm = DeepPartial<v.InferInput<typeof loginSchema>>;

/** Login form state with client-side validation. */
export class LoginLocalData {
  values: LoginForm = { username: '', password: '' };

  parse() {
    const result = parseDto(loginSchema, this.values);

    if (result.success) {
      return { credentials: result.data, errors: {} };
    }

    const { nested } = v.flatten(result.issues);

    return {
      credentials: null,
      errors: {
        username: nested?.username && 'auth.invalidUsername',
        password: nested?.password && 'auth.invalidPassword',
      },
    };
  }
}
