import * as v from 'valibot'

export const statisticsSchema = v.object({
  totalBooks: v.pipe(v.number(), v.integer(), v.minValue(0)),
})

export type Statistics = v.InferOutput<typeof statisticsSchema>
