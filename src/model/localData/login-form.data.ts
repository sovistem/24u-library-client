import * as v from 'valibot'

import type { DeepPartial } from '@/model/deep-partial.type'
import { loginSchema } from '@/model/dto/login.request'

type LoginForm = DeepPartial<v.InferInput<typeof loginSchema>>

export class LoginLocalData {
  values: LoginForm = { username: '', password: '' }

  parse() {
    const result = v.safeParse(loginSchema, this.values)
    if (result.success) return { credentials: result.output, errors: {} }

    const { nested } = v.flatten(result.issues)
    return {
      credentials: null,
      errors: {
        username: nested?.username && 'auth.invalidUsername',
        password: nested?.password && 'auth.invalidPassword',
      },
    }
  }
}
