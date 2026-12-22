import * as v from 'valibot';

/** Response of `GET /api/auth/me`. */
export const currentUserSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  username: v.string(),
  givenNames: v.string(),
  familyName: v.string(),
});

/** The signed-in user. */
export type CurrentUser = v.InferOutput<typeof currentUserSchema>;
