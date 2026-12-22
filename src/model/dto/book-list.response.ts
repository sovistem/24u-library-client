import * as v from 'valibot';

import { bookIdSchema } from './book-id.schema';

/** One book row in list and print responses. */
export const bookListItemSchema = v.object({
  id: bookIdSchema,
  title: v.string(),
  author: v.object({ givenNames: v.string(), familyName: v.string() }),
  publicationYear: v.pipe(v.number(), v.integer(), v.minValue(1)),
  rating: v.nullable(v.pipe(v.number(), v.minValue(0.5), v.maxValue(5), v.multipleOf(0.5))),
});

/** Response of `GET /api/books/print`. */
export const bookPrintSchema = v.object({ items: v.array(bookListItemSchema) });

/** Paged response of `GET /api/books`. */
export const bookListSchema = v.object({
  ...bookPrintSchema.entries,
  pagination: v.object({
    page: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    pageSize: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(100)),
    totalItems: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    totalPages: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  }),
});

/** One book row in list and print responses. */
export type BookListItem = v.InferOutput<typeof bookListItemSchema>;
/** Paged list of books. */
export type BookList = v.InferOutput<typeof bookListSchema>;
