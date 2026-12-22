import * as v from 'valibot';

// Mirrors BookWriteValidator (API_DESIGN §6.1). The server validates again and stays authoritative.
const textLimit = 255;

function normalizeText(value: string) {
  return value.replace(/\s+/gu, ' ').trim();
}

const requiredText = v.pipe(
  v.string(),
  v.maxLength(textLimit),
  v.transform(normalizeText),
  v.nonEmpty(),
);

/** Current year in UTC, the upper bound for a publication year. */
export function currentUtcYear() {
  return new Date().getUTCFullYear();
}

/** Request body for creating or updating a book. */
export const bookWriteSchema = v.object({
  title: requiredText,
  author: v.object({
    givenNames: v.pipe(
      v.optional(v.nullable(v.string()), ''),
      v.transform((value) => value ?? ''),
      v.maxLength(textLimit),
      v.transform(normalizeText),
    ),
    familyName: requiredText,
  }),
  publicationYear: v.pipe(
    v.number(),
    v.integer(),
    v.minValue(1),
    v.check((year) => year <= currentUtcYear()),
  ),
  annotation: v.pipe(
    v.optional(v.nullable(v.string()), null),
    v.transform((value) => (value?.trim() ? value : null)),
    v.nullable(v.pipe(v.string(), v.maxLength(10_000))),
  ),
  rating: v.optional(
    v.nullable(v.pipe(v.number(), v.minValue(0.5), v.maxValue(5), v.multipleOf(0.5))),
    null,
  ),
});

/** Normalised book create/update request body. */
export type BookWriteRequest = v.InferOutput<typeof bookWriteSchema>;
