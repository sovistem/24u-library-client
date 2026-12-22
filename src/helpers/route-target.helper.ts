import { Route } from '@/enums/route.enum';
import type { BooksQuery } from '@/model/dto/book-list.request';
import type { RouteTarget } from '@/router/route-params.type';

/** Typed route targets for `router.push` and `RouterLink`. */
export const routeTo = {
  dashboard(): RouteTarget<Route.Dashboard> {
    return { name: Route.Dashboard };
  },

  books(query?: BooksQuery): RouteTarget<Route.Books> {
    return { name: Route.Books, query };
  },

  bookDetail(id: string, query?: BooksQuery): RouteTarget<Route.BookDetail> {
    return { name: Route.BookDetail, params: { id }, query };
  },

  notFound(pathMatch: string[]): RouteTarget<Route.NotFound> {
    return { name: Route.NotFound, params: { pathMatch } };
  },
};
