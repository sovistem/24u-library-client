import * as v from 'valibot';

/** Book ID: a UUID version 7. */
export const bookIdSchema = v.pipe(
  v.string(),
  v.uuid(),
  v.check((id) => id[14] === '7'),
);
