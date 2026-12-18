import * as v from 'valibot'

export const bookIdSchema = v.pipe(
  v.string(),
  v.uuid(),
  v.check((id) => id[14] === '7'),
)
