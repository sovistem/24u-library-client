import type { RouteRecordInfo } from 'vue-router';

import type { BooksQuery } from '@/model/dto/book-list.request';
import type { Route } from '@/enums/route.enum';
import type { routePaths } from './route.registry';

type NoParams = Record<string, never>;

/** Params of every route, keyed by route name. */
export type RouteParams = {
  [Route.Dashboard]: NoParams;
  [Route.Books]: NoParams;
  [Route.BookDetail]: { id: string };
  [Route.NotFound]: { pathMatch: string[] };
};

/** Vue Router allows omitted params for relative navigation. Our targets must be self-contained. */
export type RouteTarget<R extends Route = Route> = {
  [Name in R]: { name: Name } & (RouteParams[Name] extends NoParams
    ? { params?: never }
    : { params: RouteParams[Name] }) &
    (Name extends Route.Books | Route.BookDetail ? { query?: BooksQuery } : { query?: never });
}[R];

type RouteNamedMap = {
  [Name in Route]: RouteRecordInfo<
    Name,
    (typeof routePaths)[Name],
    RouteParams[Name],
    RouteParams[Name]
  >;
};

declare module 'vue-router' {
  interface TypesConfig {
    RouteNamedMap: RouteNamedMap;
  }
}
