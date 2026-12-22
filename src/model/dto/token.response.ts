import * as v from 'valibot';

/** Opaque access token: 64 lowercase hex characters. */
export const accessTokenSchema = v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/));
/** Longest access token lifetime the client accepts, in seconds. */
export const maximumLifetimeSeconds = 900;

/** Response of login and refresh. */
export const tokenResponseSchema = v.object({
  accessToken: accessTokenSchema,
  expiresIn: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(maximumLifetimeSeconds)),
});

/** Access token and its lifetime in seconds. */
export type TokenResponse = v.InferOutput<typeof tokenResponseSchema>;
