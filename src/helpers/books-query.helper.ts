import * as v from 'valibot';
import type { LocationQuery } from 'vue-router';

import { bookListQuerySchema, type BooksQuery } from '@/model/dto/book-list.request';

function readNumber(value: LocationQuery[string] | undefined) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : undefined;
}

/** Turns a URL query into a valid books query, dropping invalid values. */
export function normalizeBooksQuery(query: LocationQuery): BooksQuery {
  const fields = bookListQuerySchema.entries;
  const defaults = v.getDefaults(bookListQuerySchema);
  const search = v.safeParse(fields.search, query.search);
  const page = v.safeParse(fields.page, readNumber(query.page));
  const pageSize = v.safeParse(fields.pageSize, readNumber(query.pageSize));
  const sortBy = v.safeParse(fields.sortBy, query.sortBy);
  const sortDirection = v.safeParse(fields.sortDirection, query.sortDirection);

  const result: BooksQuery = {};
  if (search.success && search.output) {
    result.search = search.output;
  }

  if (page.success && page.output !== defaults.page) {
    result.page = page.output;
  }

  if (pageSize.success && pageSize.output !== defaults.pageSize) {
    result.pageSize = pageSize.output;
  }

  if (sortBy.success && sortBy.output !== defaults.sortBy) {
    result.sortBy = sortBy.output;
  }

  if (sortDirection.success && sortDirection.output !== defaults.sortDirection) {
    result.sortDirection = sortDirection.output;
  }

  return result;
}
