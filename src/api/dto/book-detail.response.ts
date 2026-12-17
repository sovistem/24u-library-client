import * as v from 'valibot'

export const bookIdSchema = v.pipe(
  v.string(),
  v.uuid(),
  v.check((id) => id[14] === '7'),
)
export const bookDetailSchema = v.object({ id: bookIdSchema, title: v.string() })

export type BookDetail = v.InferOutput<typeof bookDetailSchema>
