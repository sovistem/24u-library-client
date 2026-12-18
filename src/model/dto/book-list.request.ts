import * as v from 'valibot'

export const bookListQuerySchema = v.object({
  page: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1)), 1),
  pageSize: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)), 10),
  search: v.optional(v.pipe(v.string(), v.trim(), v.maxCodePoints(255))),
  sortBy: v.optional(v.picklist(['title', 'author', 'publicationYear']), 'title'),
  sortDirection: v.optional(v.picklist(['asc', 'desc']), 'asc'),
})

export type BooksQuery = v.InferInput<typeof bookListQuerySchema>
