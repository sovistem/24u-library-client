import * as v from 'valibot';

/** Response of the public statistics endpoint. */
export const statisticsSchema = v.object({
  totalBooks: v.pipe(v.number(), v.integer(), v.minValue(0)),
});

/** Public catalogue statistics. */
export type Statistics = v.InferOutput<typeof statisticsSchema>;
