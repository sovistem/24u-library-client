import * as v from 'valibot'

import { bookListItemSchema } from './book-list.response'

export const bookDetailSchema = v.object({
  ...bookListItemSchema.entries,
  annotation: v.nullable(v.string()),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  updatedAt: v.pipe(v.string(), v.isoTimestamp()),
})

export type BookDetail = v.InferOutput<typeof bookDetailSchema>
