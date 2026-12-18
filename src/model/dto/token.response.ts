import * as v from 'valibot'

export const accessTokenSchema = v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/))
export const maximumLifetimeSeconds = 900

export const tokenResponseSchema = v.object({
  accessToken: accessTokenSchema,
  expiresIn: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(maximumLifetimeSeconds)),
})

export type TokenResponse = v.InferOutput<typeof tokenResponseSchema>
