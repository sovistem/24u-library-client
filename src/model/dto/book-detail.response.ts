import * as v from 'valibot';

import { bookListItemSchema } from './book-list.response';

/** Response of `GET /api/books/{id}` and of book writes. */
export const bookDetailSchema = v.object({
  ...bookListItemSchema.entries,
  annotation: v.nullable(v.string()),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  updatedAt: v.pipe(v.string(), v.isoTimestamp()),
});

/** Full book record. */
export type BookDetail = v.InferOutput<typeof bookDetailSchema>;
