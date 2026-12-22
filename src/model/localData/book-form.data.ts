import * as v from 'valibot';

import type { BookDetail } from '@/model/dto/book-detail.response';
import { bookWriteSchema, type BookWriteRequest } from '@/model/dto/book-write.request';
import {
  lastPathSegment,
  schemaLeafPaths,
  type FormValues,
  type LeafPaths,
} from '@/helpers/form-fields.helper';
import { parseDto } from '@/helpers/result.helper';

/** Every editable field path, read from the write schema so it cannot drift from it. */
export const bookFormFields = schemaLeafPaths(bookWriteSchema);

/** Dot path of an editable book form field. */
export type BookFormField = LeafPaths<v.InferInput<typeof bookWriteSchema>>;
/** i18n error keys of invalid fields. */
export type BookFormErrors = Partial<Record<BookFormField, string>>;

/** Book form that passed validation, with the request body to send. */
export type ValidBookForm = { book: BookWriteRequest; errors: BookFormErrors };
/** Book form that failed validation, with the i18n error key of each invalid field. */
export type InvalidBookForm = { book: null; errors: BookFormErrors };
/** Outcome of validating the book form. */
export type BookFormValidation = ValidBookForm | InvalidBookForm;

/** Creates a passed book form validation. */
export function createValidBookForm(props: Pick<ValidBookForm, 'book'>): ValidBookForm {
  return { book: props.book, errors: {} };
}

/** Creates a failed book form validation. */
export function createInvalidBookForm(props: Pick<InvalidBookForm, 'errors'>): InvalidBookForm {
  return { book: null, errors: props.errors };
}

/** Form state shaped after the write schema's input (`''` for empty text, `null` for empty numbers). */
type BookFormValues = FormValues<v.InferInput<typeof bookWriteSchema>>;

/** Narrows an API or valibot issue path to a known form field. */
export function isBookFormField(path: string): path is BookFormField {
  return bookFormFields.some((field) => field === path);
}

/** i18n key of a field's validation message, by convention `bookForm.errors.<leaf name>`. */
export function bookFormErrorKey(field: BookFormField) {
  return `bookForm.errors.${lastPathSegment(field)}`;
}

function createBookFormValues(book?: BookDetail): BookFormValues {
  return {
    title: book?.title ?? '',
    author: {
      givenNames: book?.author.givenNames ?? '',
      familyName: book?.author.familyName ?? '',
    },
    publicationYear: book?.publicationYear ?? null,
    annotation: book?.annotation ?? '',
    rating: book?.rating ?? null,
  };
}

/** Editable book form state with dirty tracking and client-side validation. */
export class BookFormLocalData {
  values: BookFormValues;
  private readonly book: BookDetail | undefined;
  private readonly initial: string;

  constructor(book?: BookDetail) {
    this.book = book;
    this.values = createBookFormValues(book);
    this.initial = JSON.stringify(this.values);
  }

  get dirty() {
    return JSON.stringify(this.values) !== this.initial;
  }

  reset() {
    this.values = createBookFormValues(this.book);
  }

  parse(): BookFormValidation {
    const result = parseDto(bookWriteSchema, this.values);

    if (result.success) {
      return createValidBookForm({ book: result.data });
    }

    const errors: BookFormErrors = {};
    for (const path of Object.keys(result.errors)) {
      if (isBookFormField(path)) {
        errors[path] = bookFormErrorKey(path);
      }
    }

    return createInvalidBookForm({ errors });
  }
}
