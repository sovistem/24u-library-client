import * as v from 'valibot'

export const currentUserSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  username: v.string(),
  givenNames: v.string(),
  familyName: v.string(),
})

export type CurrentUser = v.InferOutput<typeof currentUserSchema>
