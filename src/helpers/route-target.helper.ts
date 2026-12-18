import { Route } from '../router/route.enum.ts'
import type { BooksQuery, RouteTarget } from '../router/route-params.type.ts'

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
