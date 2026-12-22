import type * as v from 'valibot';

type Primitive = string | number | boolean | bigint | symbol;

/** Dot paths to every leaf of an object type, e.g. `'author.familyName'`. */
export type LeafPaths<T> = {
  [K in keyof T & string]: NonNullable<T[K]> extends Primitive
    ? K
    : `${K}.${LeafPaths<NonNullable<T[K]>>}`;
}[keyof T & string];

/**
 * The values a form holds for a schema's input. Empty text is `''`, an empty number is `null`
 * (what PrimeVue controls produce), and nested objects stay nested.
 */
export type FormValues<T> = {
  [K in keyof T]-?: NonNullable<T[K]> extends string
    ? string
    : NonNullable<T[K]> extends number
      ? number | null
      : NonNullable<T[K]> extends Primitive
        ? NonNullable<T[K]>
        : FormValues<NonNullable<T[K]>>;
};

/** Duck-typed valibot schema; `entries` is present only on object schemas. */
type SchemaNode = { type: string; entries?: Record<string, SchemaNode>; pipe?: SchemaNode[] };

function objectEntries(schema: SchemaNode): Record<string, SchemaNode> | undefined {
  if (schema.entries) {
    return schema.entries;
  }

  // `v.pipe(v.object(...), ...)` keeps the object schema as the first pipe item.
  const root = schema.pipe?.[0];

  return root && root !== schema ? objectEntries(root) : undefined;
}

/**
 * Reads the leaf field paths of a valibot object schema at runtime, so form field lists can
 * never drift from the schema they validate.
 */
export function schemaLeafPaths<TSchema extends v.ObjectSchema<v.ObjectEntries, undefined>>(
  schema: TSchema,
): readonly LeafPaths<v.InferInput<TSchema>>[] {
  const walk = (node: SchemaNode, prefix: string): string[] => {
    const entries = objectEntries(node);

    if (!entries) {
      return [prefix];
    }

    return Object.entries(entries).flatMap(([key, child]) =>
      walk(child, prefix ? `${prefix}.${key}` : key),
    );
  };

  // Valibot exposes no runtime type for its schema tree and the paths are computed at runtime,
  // so both ends need an assertion; `schemaLeafPaths` tests cover the result.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- no runtime schema type
  return walk(schema as unknown as SchemaNode, '') as LeafPaths<v.InferInput<TSchema>>[];
}

/** Last segment of a dot path: `'author.familyName'` → `'familyName'`. */
export function lastPathSegment(path: string) {
  return path.slice(path.lastIndexOf('.') + 1);
}
