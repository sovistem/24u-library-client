import * as v from 'valibot'

export const loginSchema = v.object({
  username: v.pipe(
    v.string(),
    v.regex(/\S/),
    v.maxCodePoints(100),
    v.check((value) => !value.includes('\n')),
  ),
  password: v.pipe(v.string(), v.regex(/\S/)),
})

export type LoginRequest = v.InferOutput<typeof loginSchema>
