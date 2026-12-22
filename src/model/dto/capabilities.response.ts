import * as v from 'valibot';

/** Server limits for import and whether export is enabled. */
export const capabilitiesSchema = v.object({
  import: v.object({
    maxFileSizeBytes: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(5 * 1024 * 1024)),
    maxItems: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(1000)),
  }),
  export: v.object({ enabled: v.boolean() }),
});

/** Server limits for import and export. */
export type Capabilities = v.InferOutput<typeof capabilitiesSchema>;
