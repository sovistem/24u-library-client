import * as v from 'valibot';

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0));

/** Response of `POST /api/books/import`; the counts must add up to the total. */
export const bookImportResultSchema = v.pipe(
  v.object({
    totalItems: count,
    importedItems: count,
    duplicateItems: count,
    invalidItems: count,
    errors: v.array(
      v.object({
        index: count,
        code: v.string(),
        errors: v.record(v.string(), v.array(v.string())),
      }),
    ),
  }),
  v.check(
    (result) =>
      result.importedItems + result.duplicateItems + result.invalidItems === result.totalItems,
  ),
);

/** Summary of an import, with per-item errors. */
export type BookImportResult = v.InferOutput<typeof bookImportResultSchema>;
