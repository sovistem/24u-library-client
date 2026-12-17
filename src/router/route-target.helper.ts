import { Route } from './route.enum'
import type { BooksQuery, RouteTarget } from './route-params.type'

export const routeTo = {
  dashboard(): RouteTarget<Route.Dashboard> {
    return { name: Route.Dashboard }
  },

  books(query?: BooksQuery): RouteTarget<Route.Books> {
    return { name: Route.Books, query }
  },

  bookDetail(id: string, query?: BooksQuery): RouteTarget<Route.BookDetail> {
    return { name: Route.BookDetail, params: { id }, query }
  },

  notFound(pathMatch: string[]): RouteTarget<Route.NotFound> {
    return { name: Route.NotFound, params: { pathMatch } }
  },
}
