import { mount } from '@vue/test-utils';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { createMemoryHistory, createRouter, RouterLink } from 'vue-router';

import { routeTo } from '@/helpers/route-target.helper.ts';
import type { BooksQuery } from '@/model/dto/book-list.request';
import type { RouteTarget } from '@/router/route-params.type';
import { Route } from '@/enums/route.enum';
import { routes } from '@/router/route.registry';

describe('route registry', () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes,
  });

  it('loads all route components on demand', () => {
    for (const route of routes) {
      expect(route.component).toBeTypeOf('function');
    }
  });

  it.each([
    ['/', Route.Dashboard],
    ['/books', Route.Books],
    ['/books/42', Route.BookDetail],
    ['/unknown', Route.NotFound],
    ['/books/42/extra', Route.NotFound],
  ])('matches %s to %s', (path, name) => {
    expect(router.resolve(path).name).toBe(name);
  });

  it('resolves a named book detail with the id in the URL', () => {
    const target = routeTo.bookDetail('42');
    const detail = router.resolve(target);
    expect(detail.path).toBe('/books/42');
    const resolved = router.resolve(detail.path);
    if (resolved.name !== Route.BookDetail) {
      throw new Error('Expected book detail');
    }

    expectTypeOf(resolved.params.id).toEqualTypeOf<string>();
    expect(resolved.params.id).toBe('42');
  });

  it('requires a string id only for book detail', () => {
    expectTypeOf<{ name: Route.Books }>().toExtend<RouteTarget>();
    expectTypeOf<{ name: Route.BookDetail }>().not.toExtend<RouteTarget>();
    expectTypeOf<{
      name: Route.BookDetail;
      params: Record<string, never>;
    }>().not.toExtend<RouteTarget>();
    expectTypeOf<{ name: Route.BookDetail; params: { id: number } }>().not.toExtend<RouteTarget>();
    expectTypeOf<{ name: Route.Books; params: { id: string } }>().not.toExtend<RouteTarget>();
  });

  it('rejects a missing book id at runtime', () => {
    expect(() => router.resolve({ name: Route.BookDetail })).toThrow(/id/);
  });

  it('keeps unmatched path segments for the not-found page', () => {
    expect(router.resolve('/unknown/page').params).toEqual({ pathMatch: ['unknown', 'page'] });
  });

  it('renders a RouterLink that preserves the catalog query in the detail URL', async () => {
    const query: BooksQuery = {
      search: 'Čapek & syn',
      page: 2,
      pageSize: 20,
      sortBy: 'publicationYear',
      sortDirection: 'desc',
    };
    await router.push(routeTo.books(query));
    const catalog = router.currentRoute.value;
    const detail = routeTo.bookDetail('42', query);
    const link = mount(RouterLink, { props: { to: detail }, global: { plugins: [router] } });
    const href = link.get('a').attributes('href');
    if (!href) {
      throw new Error('RouterLink did not render an href');
    }

    expect(router.resolve(href).query).toEqual(catalog.query);
    await router.push(detail);
    expect(router.currentRoute.value.fullPath).toBe(href);
    expect(router.currentRoute.value.name).toBe(Route.BookDetail);
    await router.replace(routeTo.books(query));
    expect(router.currentRoute.value.fullPath).toBe(catalog.fullPath);
    link.unmount();
  });

  it('limits catalog query fields to the supported types and routes', () => {
    expectTypeOf<{ page: string }>().not.toExtend<BooksQuery>();
    expectTypeOf<{ sortBy: 'rating' }>().not.toExtend<BooksQuery>();
    expectTypeOf<{ sortDirection: 'up' }>().not.toExtend<BooksQuery>();
    expectTypeOf<{ name: Route.Dashboard; query: BooksQuery }>().not.toExtend<RouteTarget>();
    expectTypeOf(routeTo.bookDetail).parameter(0).toEqualTypeOf<string>();
  });
});
