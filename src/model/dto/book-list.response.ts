import * as v from 'valibot'

import { bookIdSchema } from './book-id.schema'

export const bookListItemSchema = v.object({
  id: bookIdSchema,
  title: v.string(),
  author: v.object({ givenNames: v.string(), familyName: v.string() }),
  publicationYear: v.pipe(v.number(), v.integer(), v.minValue(1)),
  rating: v.nullable(v.pipe(v.number(), v.minValue(0.5), v.maxValue(5), v.multipleOf(0.5))),
})

export const bookPrintSchema = v.object({ items: v.array(bookListItemSchema) })

export const bookListSchema = v.object({
  ...bookPrintSchema.entries,
  pagination: v.object({
    page: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    pageSize: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
    totalItems: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    totalPages: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  }),
})

export type BookListItem = v.InferOutput<typeof bookListItemSchema>
export type BookList = v.InferOutput<typeof bookListSchema>
