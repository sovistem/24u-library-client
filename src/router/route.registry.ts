import type { RouteRecordRaw } from 'vue-router';

import { Route } from '@/enums/route.enum';

const booksPath = '/books';

/** URL path of every route, keyed by route name. */
export const routePaths = {
  [Route.Dashboard]: '/',
  [Route.Books]: booksPath,
  [Route.BookDetail]: `${booksPath}/:id`,
  [Route.NotFound]: '/:pathMatch(.*)*',
} as const satisfies Record<Route, string>;

const loadBooks = () => import('@/views/BooksView.vue');

const routeViews = {
  [Route.Dashboard]: () => import('@/views/DashboardView.vue'),
  [Route.Books]: loadBooks,
  [Route.BookDetail]: loadBooks,
  [Route.NotFound]: () => import('@/views/NotFoundView.vue'),
} satisfies Record<Route, () => Promise<unknown>>;

/** Route records registered with the router. */
export const routes: RouteRecordRaw[] = Object.values(Route).map((name) => ({
  name,
  path: routePaths[name],
  component: routeViews[name],
}));
