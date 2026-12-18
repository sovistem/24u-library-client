import * as v from 'valibot'

import { bookIdSchema } from './book-id.schema'

export const bookDetailSchema = v.object({ id: bookIdSchema, title: v.string() })

export type BookDetail = v.InferOutput<typeof bookDetailSchema>
