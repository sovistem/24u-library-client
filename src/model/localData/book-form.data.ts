import * as v from 'valibot'

import type { BookDetail } from '@/model/dto/book-detail.response'
import { bookWriteSchema, type BookWriteRequest } from '@/model/dto/book-write.request'

export const bookFormFields = [
  'title',
  'author.givenNames',
  'author.familyName',
  'publicationYear',
  'rating',
  'annotation',
] as const

export type BookFormField = (typeof bookFormFields)[number]
export type BookFormErrors = Partial<Record<BookFormField, string>>

// Form controls produce null for an empty number and '' for empty text.
type BookFormValues = {
  title: string
  author: { givenNames: string; familyName: string }
  publicationYear: number | null
  annotation: string
  rating: number | null
}

const errorKeys: Record<BookFormField, string> = {
  title: 'bookForm.errors.title',
  'author.givenNames': 'bookForm.errors.givenNames',
  'author.familyName': 'bookForm.errors.familyName',
  publicationYear: 'bookForm.errors.publicationYear',
  rating: 'bookForm.errors.rating',
  annotation: 'bookForm.errors.annotation',
}

export function isBookFormField(path: string): path is BookFormField {
  return bookFormFields.some((field) => field === path)
}

export function bookFormErrorKey(field: BookFormField) {
  return errorKeys[field]
}

export class BookFormLocalData {
  values: BookFormValues
  private readonly initial: string

  constructor(book?: BookDetail) {
    this.values = {
      title: book?.title ?? '',
      author: {
        givenNames: book?.author.givenNames ?? '',
        familyName: book?.author.familyName ?? '',
      },
      publicationYear: book?.publicationYear ?? null,
      annotation: book?.annotation ?? '',
      rating: book?.rating ?? null,
    }
    this.initial = JSON.stringify(this.values)
  }

  get dirty() {
    return JSON.stringify(this.values) !== this.initial
  }

  reset() {
    this.values = JSON.parse(this.initial) as BookFormValues
  }

  parse():
    { book: BookWriteRequest; errors: BookFormErrors } | { book: null; errors: BookFormErrors } {
    const result = v.safeParse(bookWriteSchema, this.values)
    if (result.success) return { book: result.output, errors: {} }

    const errors: BookFormErrors = {}
    for (const issue of result.issues) {
      const path = v.getDotPath(issue)
      if (path && isBookFormField(path)) errors[path] ??= errorKeys[path]
    }
    return { book: null, errors }
  }
}
