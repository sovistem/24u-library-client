import { createPinia } from 'pinia';
import { flushPromises, mount } from '@vue/test-utils';
import { AxiosError } from 'axios';
import PrimeVue from 'primevue/config';
import ConfirmationService from 'primevue/confirmationservice';
import ToastService from 'primevue/toastservice';
import Tooltip from 'primevue/tooltip';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';

import { nextTick } from 'vue';
import App from '@/App.vue';
import { AnonymousApi, anonymousApiKey } from '@/api/api';
import { i18n, primeVueLocale } from '@/i18n/app.i18n';
import { routeTo } from '@/helpers/route-target.helper.ts';
import { Breakpoint } from '@/enums/breakpoint.enum';
import { LogoutResult } from '@/enums/logout-result.enum';
import { routes } from '@/router/route.registry';
import { scrollBehavior } from '@/helpers/scroll-behavior.helper.ts';
import { clearAccessToken, saveAccessToken } from '@/helpers/access-token.helper';
import { useAuthStore } from '@/stores/auth.store';
import { useLayoutStore } from '@/stores/layout.store';
import { useBooksStore } from '@/stores/books.store';

import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();
const catalog = {
  items: [],
  pagination: { page: 1, pageSize: 10, totalItems: 3, totalPages: 1 },
};
const capabilities = {
  import: { maxFileSizeBytes: 1048576, maxItems: 250 },
  export: { enabled: false },
};

function mountApp(router: ReturnType<typeof createRouter>, pinia = createPinia()) {
  return mount(App, {
    attachTo: document.body,
    global: {
      stubs: { transition: false },
      directives: { tooltip: Tooltip },
      plugins: [
        pinia,
        i18n,
        router,
        [PrimeVue, { locale: primeVueLocale }],
        ToastService,
        ConfirmationService,
      ],
      provide: { [anonymousApiKey]: new AnonymousApi('http://localhost:8080') },
    },
  });
}

beforeEach(() => {
  request.mockImplementation(async ({ url }) => {
    if (url === '/api/capabilities') {
      return { status: 200, data: capabilities };
    }

    if (url === '/api/books') {
      return { status: 200, data: catalog };
    }

    return { status: 200, data: { totalBooks: 12 } };
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  const style = document.documentElement.style;
  for (const [name, min] of Object.entries({
    xs: 0,
    sm: 576,
    md: 768,
    lg: 992,
    xl: 1200,
    xxl: 1400,
  })) {
    style.setProperty(`--breakpoint-${name}`, `${min}px`);
  }
});

afterEach(() => {
  clearAccessToken();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute('style');
  vi.restoreAllMocks();
});

describe('App', () => {
  it('shows the account only after the server verifies the identity', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.dashboard());
    const wrapper = mountApp(router, pinia);
    try {
      await flushPromises();
      const auth = useAuthStore(pinia);
      request
        .mockResolvedValueOnce({
          status: 200,
          data: { accessToken: 'a'.repeat(64), expiresIn: 900 },
        })
        .mockImplementationOnce(async ({ url }) => {
          await flushPromises();
          expect(url).toBe('/api/auth/me');
          expect(auth.verifiedUser).toBeNull();
          expect(wrapper.find('.account-avatar').exists()).toBe(false);
          expect(wrapper.get('.account-button').attributes('disabled')).toBeDefined();

          return {
            status: 200,
            data: {
              id: '01936abc-7def-7000-8000-123456789abc',
              username: 'verified-admin',
              givenNames: 'Jan',
              familyName: 'Novák',
            },
          };
        });
      expect(await auth.loginAsync(() => ({ username: 'admin', password: 'example' }))).toBe(true);
      await flushPromises();
      const avatar = wrapper.get('.account-avatar');
      expect(avatar.text()).toBe('JN');
      expect(avatar.attributes('title')).toBe('Jan Novák');
      expect(wrapper.find('.account-button').exists()).toBe(false);

      request.mockResolvedValueOnce({ status: 204, data: '' });
      expect(await auth.logoutAsync()).toBe(LogoutResult.SignedOut);
      await flushPromises();
      expect(wrapper.find('.account-avatar').exists()).toBe(false);
      expect(wrapper.get('.account-button').attributes('disabled')).toBeUndefined();
    } finally {
      clearAccessToken();
      wrapper.unmount();
    }
  });

  it('shows catalog admin actions only for a verified user and hides them on logout', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books());
    const wrapper = mountApp(router, pinia);
    try {
      await flushPromises();
      expect(wrapper.find('.add-button').exists()).toBe(false);
      const auth = useAuthStore(pinia);
      request
        .mockResolvedValueOnce({
          status: 200,
          data: { accessToken: 'a'.repeat(64), expiresIn: 900 },
        })
        .mockResolvedValueOnce({
          status: 200,
          data: {
            id: '01936abc-7def-7000-8000-123456789abc',
            username: 'admin',
            givenNames: 'Jan',
            familyName: 'Novák',
          },
        });
      await auth.loginAsync(() => ({ username: 'admin', password: 'example' }));
      await flushPromises();
      expect(wrapper.get('.add-button').text()).toContain('Přidat knihu');
      expect(wrapper.get('.import-button').attributes('aria-label')).toBe('Importovat');
      expect(wrapper.get('.print-button').attributes('aria-label')).toBe('Vytisknout seznam');
      expect(wrapper.text()).toContain('Počet výsledků: 3');

      request.mockResolvedValueOnce({ status: 204, data: '' });
      await auth.logoutAsync();
      await flushPromises();
      expect(wrapper.find('.add-button').exists()).toBe(false);
      expect(wrapper.text()).toContain('Počet výsledků: 3');
    } finally {
      wrapper.unmount();
    }
  });

  it('renders markup from book data as plain text in the catalog and detail', async () => {
    const payload = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
    const book = {
      id: '01936abc-7def-7000-8000-123456789abc',
      title: payload,
      author: { givenNames: '<b>Karel</b>', familyName: payload },
      publicationYear: 1924,
      rating: null,
    };
    request.mockImplementation(async ({ url }) => {
      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      if (url === '/api/books') {
        return {
          status: 200,
          data: { ...catalog, items: [book], pagination: { ...catalog.pagination, totalItems: 1 } },
        };
      }

      if (url === `/api/books/${book.id}`) {
        return {
          status: 200,
          data: {
            ...book,
            annotation: payload + '\n<a href="javascript:alert(1)">odkaz</a>',
            createdAt: '2026-01-02T12:34:56.123456Z',
            updatedAt: '2026-01-02T12:34:56.123456Z',
          },
        };
      }

      return { status: 200, data: { totalBooks: 1 } };
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail(book.id));
    const wrapper = mountApp(router);
    try {
      await vi.waitFor(() => expect(document.querySelector('.annotation')).not.toBeNull());
      expect(document.querySelector('main tbody td:first-child')?.textContent?.trim()).toBe(
        payload,
      );
      expect(document.querySelector('.book-detail h2')?.textContent).toBe(payload);
      expect(document.querySelector('.annotation')?.textContent).toContain('javascript:alert(1)');
      expect(
        document.querySelector('img[src="x"], .book-detail b, .annotation a, main script'),
      ).toBeNull();
      expect((window as { __xss?: number }).__xss).toBeUndefined();
    } finally {
      wrapper.unmount();
    }
  });

  it('shows skeleton rows with an announced status while the catalog loads', async () => {
    let finish: (value: { status: number; data: unknown }) => void = () => undefined;
    request.mockImplementation(async ({ url }) => {
      if (url === '/api/books') {
        return new Promise((resolve) => (finish = resolve));
      }

      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      return { status: 200, data: { totalBooks: 1 } };
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books({ pageSize: 50 }));
    const wrapper = mountApp(router);
    try {
      await vi.waitFor(() => expect(wrapper.findAll('main tbody tr')).toHaveLength(10));
      expect(wrapper.findAll('main tbody .p-skeleton')).toHaveLength(40);
      expect(wrapper.find('main tbody a').exists()).toBe(false);
      expect(wrapper.get('main .visually-hidden[role="status"]').text()).toBe('Načítání…');

      const book = {
        id: '01936abc-7def-7000-8000-123456789abc',
        title: 'Duna',
        author: { givenNames: 'Frank', familyName: 'Herbert' },
        publicationYear: 1965,
        rating: null,
      };
      finish({
        status: 200,
        data: {
          items: [book],
          pagination: { page: 1, pageSize: 50, totalItems: 1, totalPages: 1 },
        },
      });
      await flushPromises();
      expect(wrapper.find('main tbody .p-skeleton').exists()).toBe(false);
      expect(wrapper.get('main tbody td:first-child').text()).toBe('Duna');
      expect(wrapper.find('main .visually-hidden[role="status"]').exists()).toBe(false);
    } finally {
      wrapper.unmount();
    }
  });

  it('moves to the last remaining page after deleting the only book on a page', async () => {
    const id = '01936abc-7def-7000-8000-123456789abc';
    const book = {
      id,
      title: 'Duna',
      author: { givenNames: 'Frank', familyName: 'Herbert' },
      publicationYear: 1965,
      rating: null,
    };
    const other = { ...book, id: '01936abc-7def-7000-8000-123456789abd', title: 'Hobit' };
    let deleted = false;
    request.mockImplementation(async ({ url, method, params }) => {
      if (url === '/api/auth/me') {
        return {
          status: 200,
          data: {
            id: '01936abc-7def-7000-8000-000000000001',
            username: 'admin',
            givenNames: 'Jan',
            familyName: 'Novák',
          },
        };
      }

      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      if (url === `/api/books/${id}` && method === 'delete') {
        deleted = true;

        return { status: 204, data: '' };
      }

      if (url === `/api/books/${id}`) {
        return {
          status: 200,
          data: {
            ...book,
            annotation: null,
            createdAt: '2026-01-02T12:34:56Z',
            updatedAt: '2026-01-02T12:34:56Z',
          },
        };
      }

      if (url === '/api/books') {
        const total = deleted ? 1 : 2;
        const items = params.page === 1 ? [other] : deleted ? [] : [book];

        return {
          status: 200,
          data: {
            items,
            pagination: { page: params.page, pageSize: 1, totalItems: total, totalPages: total },
          },
        };
      }

      return { status: 200, data: { totalBooks: 2 } };
    });
    saveAccessToken('a'.repeat(64), 900);
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail(id, { page: 2, pageSize: 1 }));
    const wrapper = mountApp(router, pinia);
    try {
      await useAuthStore(pinia).initializeAsync();
      const deleteButton = () =>
        document.querySelector<HTMLButtonElement>('button[aria-label="Smazat knihu"]');
      await vi.waitFor(() => expect(deleteButton()).not.toBeNull());
      deleteButton()!.click();
      await vi.waitFor(() =>
        expect(document.querySelector('.p-confirmdialog-accept-button')).not.toBeNull(),
      );
      document.querySelector<HTMLButtonElement>('.p-confirmdialog-accept-button')!.click();

      // Page 1 is the default, so it disappears from the URL while pageSize stays.
      await vi.waitFor(() =>
        expect(wrapper.find('main tbody td:first-child').text()).toBe('Hobit'),
      );
      expect(deleted).toBe(true);
      expect(router.currentRoute.value.path).toBe('/books');
      expect(router.currentRoute.value.query).toEqual({ pageSize: '1' });
    } finally {
      wrapper.unmount();
    }
  });

  it('measures the layout immediately, follows CSS thresholds and disconnects on unmount', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.dashboard());
    document.documentElement.style.setProperty('--breakpoint-md', '780px');
    const disconnect = vi.fn<() => void>();
    const observe = vi.fn<() => void>();
    let resize: () => void;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    let width = 779;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, width, 640),
    );
    const wrapper = mountApp(router, pinia);
    const layout = useLayoutStore(pinia);
    const root = wrapper.get('.app-layout');
    await nextTick();
    expect(root.classes()).toContain('bp-sm');
    expect(layout.width).toBe(779);
    expect(layout.breakpoint).toBe(Breakpoint.Small);
    width = 780;
    resize!();
    await nextTick();
    expect(root.classes()).toContain('bp-md');
    expect(layout.breakpoint).toBe(Breakpoint.Medium);
    width = 992;
    resize!();
    expect(layout.breakpoint).toBe(Breakpoint.Large);
    expect(observe).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('loads deployment limits and clears them if a later response is invalid', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books());
    const wrapper = mountApp(router, pinia);
    const books = useBooksStore(pinia);
    await vi.waitFor(() => expect(books.capabilities).toEqual(capabilities));
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'get', url: '/api/capabilities' }),
    );

    await router.push(routeTo.notFound(['unknown']));
    request.mockResolvedValueOnce({
      status: 200,
      data: { ...capabilities, import: { ...capabilities.import, maxItems: 0 } },
    });
    await router.push(routeTo.books());
    await vi.waitFor(() => expect(books.capabilitiesFailed).toBe(true));
    expect(books.capabilities).toBeNull();
    expect(wrapper.get('main h1').text()).toBe('Knihy');
    wrapper.unmount();
  });

  it('pages and sorts on the server while retaining search and detail links', async () => {
    const id = '01936abc-7def-7000-8000-123456789abc';
    const book = {
      id,
      title: 'R.U.R.',
      author: { givenNames: 'Karel', familyName: 'Čapek' },
      publicationYear: 1920,
      rating: null,
    };
    request.mockImplementation(async ({ url, params }) => {
      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      const { page, pageSize } = params;

      return {
        status: 200,
        data: {
          items: [book],
          pagination: { page, pageSize, totalItems: 45, totalPages: Math.ceil(45 / pageSize) },
        },
      };
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books({ search: 'Čapek' }));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(wrapper.get('tbody').text()).toContain('Karel Čapek'));
    expect(wrapper.get('tbody').text()).toContain('1920');
    await wrapper.get('button[aria-label="Další stránka"]').trigger('click');
    await vi.waitFor(() =>
      expect(wrapper.get('tbody a').attributes('href')).toBe(
        router.resolve(routeTo.bookDetail(id, { search: 'Čapek', page: 2 })).href,
      ),
    );
    const detailButton = wrapper.get('tbody a[aria-label="Detail knihy R.U.R."]');
    expect(detailButton.text()).toBe('Detail');
    expect(detailButton.get('svg').attributes('aria-hidden')).toBe('true');
    expect(detailButton.attributes('href')).toBe(wrapper.get('tbody a').attributes('href'));
    expect(request.mock.lastCall?.[0].params).toMatchObject({
      search: 'Čapek',
      page: 2,
      pageSize: 10,
    });
    await wrapper.get('th:nth-child(2)').trigger('click');
    await vi.waitFor(() =>
      expect(request.mock.lastCall?.[0].params).toMatchObject({
        page: 1,
        sortBy: 'author',
        sortDirection: 'asc',
        search: 'Čapek',
      }),
    );
    await wrapper.get('th:nth-child(2)').trigger('click');
    await vi.waitFor(() =>
      expect(request.mock.lastCall?.[0].params).toMatchObject({ sortDirection: 'desc' }),
    );
    await wrapper.get('button[aria-label="Další stránka"]').trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.query.page).toBe('2'));
    await wrapper.get('[role="combobox"][aria-label="Knih na stránku"]').trigger('click');
    const option = document.querySelector('[role="option"][aria-label="20"]');
    expect(option).not.toBeNull();
    option?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await vi.waitFor(() =>
      expect(request.mock.lastCall?.[0].params).toEqual({
        page: 1,
        pageSize: 20,
        sortBy: 'author',
        sortDirection: 'desc',
        search: 'Čapek',
      }),
    );
    expect(request.mock.calls.filter(([config]) => config.url === '/api/books')).toHaveLength(6);
    wrapper.unmount();
  });

  it('prints all matching rows in server order without paging and clears the print view', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(
      routeTo.books({
        search: 'Čapek',
        page: 2,
        pageSize: 1,
        sortBy: 'publicationYear',
        sortDirection: 'desc',
      }),
    );
    const wrapper = mountApp(router);
    const button = wrapper.get('.print-button');
    await vi.waitFor(() => expect(button.attributes('disabled')).toBeUndefined());
    const book = {
      id: '01936abc-7def-7000-8000-123456789abc',
      title: '<b>Krakatit</b>',
      author: { givenNames: 'Karel', familyName: 'Čapek' },
      publicationYear: 1924,
      rating: null,
    };
    const items = [
      book,
      {
        ...book,
        id: '01936abc-7def-7000-8000-123456789abd',
        title: 'R.U.R.',
        publicationYear: 1920,
      },
    ];
    request.mockResolvedValueOnce({ status: 200, data: { items } });
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    await button.trigger('click');
    await vi.waitFor(() => expect(print).toHaveBeenCalledOnce());
    expect(request.mock.lastCall?.[0].url).toBe('/api/books/print');
    expect(request.mock.lastCall?.[0].params).toEqual({
      search: 'Čapek',
      sortBy: 'publicationYear',
      sortDirection: 'desc',
    });
    const titles = document.querySelectorAll('.book-print tbody td:first-child');
    expect(Array.from(titles, (cell) => cell.textContent)).toEqual(items.map((item) => item.title));
    expect(document.querySelector('.book-print b')).toBeNull();
    window.dispatchEvent(new Event('afterprint'));
    await flushPromises();
    expect(document.querySelector('.book-print')).toBeNull();

    request.mockResolvedValueOnce({ status: 200, data: { items: [] } });
    await button.trigger('click');
    await vi.waitFor(() => expect(wrapper.text()).toContain('K tisku nejsou žádné knihy.'));
    request.mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
    await button.trigger('click');
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain('Seznam se nepodařilo připravit k tisku.'),
    );
    expect(print).toHaveBeenCalledOnce();
    expect(document.querySelector('.book-print')).toBeNull();
    wrapper.unmount();
  });

  it('cancels print preparation when the search changes', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books());
    const wrapper = mountApp(router);
    const button = wrapper.get('.print-button');
    await vi.waitFor(() => expect(button.attributes('disabled')).toBeUndefined());
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    request.mockImplementationOnce(async ({ signal }) => {
      await new Promise<void>((resolve) => signal?.addEventListener?.('abort', () => resolve()));

      return { status: 200, data: { items: [] } };
    });
    await button.trigger('click');
    const signal = request.mock.lastCall?.[0].signal;
    await wrapper.get('input[type="search"]').setValue('Duna');
    await flushPromises();
    expect(signal?.aborted).toBe(true);
    expect(print).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('repairs a direct detail URL without requesting the same page twice', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push({
      ...routeTo.bookDetail('42'),
      query: {
        search: '  Čapek  ',
        page: '02',
        pageSize: '101',
        sortBy: 'rating',
        sortDirection: 'desc',
      },
      hash: '#detail',
    });
    const wrapper = mountApp(router);
    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({
        search: 'Čapek',
        page: '2',
        sortDirection: 'desc',
      }),
    );
    expect(router.currentRoute.value.params).toEqual({ id: '42' });
    expect(router.currentRoute.value.hash).toBe('#detail');
    const calls = request.mock.calls.filter(([config]) => config.url === '/api/books');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0].params).toEqual({
      search: 'Čapek',
      page: 2,
      pageSize: 10,
      sortBy: 'title',
      sortDirection: 'desc',
    });
    wrapper.unmount();
  });

  it('debounces search, resets paging and distinguishes no matches from an empty catalog', async () => {
    const emptyPage = {
      items: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    };
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockResolvedValue({ status: 200, data: emptyPage });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.books({ page: 3, pageSize: 20, sortBy: 'author' }));
    const wrapper = mountApp(router);
    await vi.waitFor(() =>
      expect(wrapper.text()).toContain('V katalogu zatím nejsou žádné knihy.'),
    );
    const search = wrapper.get('input[type="search"]');
    const replace = vi.spyOn(router, 'replace');
    vi.useFakeTimers();
    try {
      await search.setValue('Ča');
      await vi.advanceTimersByTimeAsync(200);
      await search.setValue('Čapek');
      await vi.advanceTimersByTimeAsync(299);
      expect(replace).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(replace).toHaveBeenCalledOnce();
      expect(router.currentRoute.value.query).toEqual({
        search: 'Čapek',
        pageSize: '20',
        sortBy: 'author',
      });
      expect(request.mock.lastCall?.[0].params).toMatchObject({ page: 1, search: 'Čapek' });
      expect(wrapper.text()).toContain('Hledání neodpovídá žádná kniha.');
      await search.setValue('');
      await vi.advanceTimersByTimeAsync(300);
      expect(router.currentRoute.value.query.search).toBeUndefined();
      expect(wrapper.text()).toContain('V katalogu zatím nejsou žádné knihy.');
      await search.setValue('Duna');
      await router.push(routeTo.books({ search: 'Solaris' }));
      await vi.advanceTimersByTimeAsync(300);
      expect(router.currentRoute.value.query.search).toBe('Solaris');
      expect(wrapper.get('input').element.value).toBe('Solaris');
    } finally {
      vi.useRealTimers();
      wrapper.unmount();
    }
  });

  it('ignores a late response after a newer search succeeds', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    let finishOldRequest: () => void;
    request.mockResolvedValueOnce({ status: 200, data: capabilities }).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOldRequest = () =>
            resolve({
              status: 200,
              data: { ...catalog, pagination: { ...catalog.pagination, totalItems: 9 } },
            });
        }),
    );
    await router.push(routeTo.books());
    const wrapper = mountApp(router, pinia);
    const books = useBooksStore(pinia);
    const firstRequest = request.mock.calls[1]?.[0].signal;
    await router.push(routeTo.books({ search: 'Duna' }));
    await vi.waitFor(() => expect(books.catalog).toEqual(catalog));
    expect(firstRequest?.aborted).toBe(true);
    finishOldRequest!();
    await flushPromises();
    expect(books.catalog).toEqual(catalog);
    expect(books.catalogFailed).toBe(false);
    wrapper.unmount();
  });

  it('cancels the old page, reports a failed request and retries the same page', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockImplementationOnce(
        ({ signal }) =>
          new Promise((resolve) => {
            signal?.addEventListener?.('abort', () => resolve({ status: 200, data: catalog }));
          }),
      )
      .mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
    await router.push(routeTo.books());
    const wrapper = mountApp(router, pinia);
    const books = useBooksStore(pinia);
    expect(books.catalogLoading).toBe(true);
    expect(wrapper.text()).toContain('Načítání…');
    const signal = request.mock.calls[1]?.[0].signal;
    await router.push(routeTo.books({ page: 2 }));
    await vi.waitFor(() => expect(books.catalogFailed).toBe(true));
    expect(signal?.aborted).toBe(true);
    expect(books.catalogLoading).toBe(false);
    expect(books.catalog).toBeNull();
    expect(wrapper.get('tbody [role="alert"]').text()).toBe('Katalog se nepodařilo načíst.');
    await wrapper.get('tbody button').trigger('click');
    expect(request.mock.lastCall?.[0].params).toMatchObject({ page: 2 });
    await vi.waitFor(() => expect(books.catalog).toEqual(catalog));
    expect(books.catalogFailed).toBe(false);
    wrapper.unmount();
  });

  it('keeps the catalog instance, results and query when opening and closing details', async () => {
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    const query = { search: 'Čapek', page: 3, pageSize: 20 };
    await router.push(routeTo.books(query));
    const wrapper = mountApp(router, pinia);
    const catalogView = wrapper.getComponent({ name: 'BooksView' }).vm.$;
    const store = useBooksStore(pinia);
    await vi.waitFor(() => expect(store.catalog).toEqual(catalog));
    expect(wrapper.get('tbody a').text()).toBe('Zpět na první stránku');
    expect(wrapper.find('button[aria-label="Další stránka"]').exists()).toBe(false);
    const initialCatalog = store.catalog;
    const original = router.currentRoute.value;

    for (const target of [
      routeTo.bookDetail('42', query),
      routeTo.bookDetail('43', query),
      routeTo.books(query),
    ]) {
      const from = router.currentRoute.value;
      await router.push(target);
      const to = router.currentRoute.value;
      expect(to.name).toBe(target.name);
      expect(to.query).toEqual(original.query);
      expect(scrollBehavior(to, from, null)).toBe(false);
      expect(wrapper.getComponent({ name: 'BooksView' }).vm.$).toBe(catalogView);
      expect(useBooksStore(pinia)).toBe(store);
      expect(store.catalog).toBe(initialCatalog);
      expect(wrapper.text()).toContain('Počet výsledků: 3');
    }

    wrapper.unmount();
  });

  it('restores a saved history position before applying the default scroll policy', () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    const books = router.resolve(routeTo.books());
    const detail = router.resolve(routeTo.bookDetail('42'));
    const saved = { left: 0, top: 830 };
    expect(scrollBehavior(books, detail, saved)).toEqual(saved);
    expect(scrollBehavior(router.resolve(routeTo.dashboard()), books, null)).toEqual({
      left: 0,
      top: 0,
    });
  });

  it('cancels the statistics request on leaving the dashboard', async () => {
    request.mockImplementationOnce(
      ({ signal }) =>
        new Promise((resolve) => {
          signal?.addEventListener?.('abort', () =>
            resolve({ status: 200, data: { totalBooks: 9 } }),
          );
        }),
    );
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.dashboard());
    const wrapper = mountApp(router);
    const signal = request.mock.calls[0]?.[0].signal;
    expect(signal?.aborted).toBe(false);
    await router.push(routeTo.books());
    expect(signal?.aborted).toBe(true);
    wrapper.unmount();
  });

  it.each(['invalid count', 'network failure'])(
    'keeps the catalog accessible after %s and retries on demand',
    async (failure) => {
      if (failure === 'network failure') {
        request.mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'));
      } else {
        request.mockResolvedValueOnce({ status: 200, data: { totalBooks: -1 } });
      }

      const router = createRouter({ history: createMemoryHistory(), routes });
      await router.push(routeTo.dashboard());
      const wrapper = mountApp(router);
      await vi.waitFor(() =>
        expect(wrapper.get('.card-books .p-card-content').text()).toContain(
          'Počet knih se nepodařilo načíst.',
        ),
      );
      expect(wrapper.get('main a').attributes('href')).toBe('/books');
      await wrapper.get('.card-books button').trigger('click');
      await vi.waitFor(() => expect(wrapper.get('.card-books .p-card-content').text()).toBe('12'));
      wrapper.unmount();
    },
  );

  it('distinguishes zero books from the filtered count and reloads on return', async () => {
    request.mockResolvedValueOnce({ status: 200, data: { totalBooks: 0 } });
    const pinia = createPinia();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.dashboard());
    const wrapper = mountApp(router, pinia);

    expect(wrapper.get('.card-books .p-card-content').text()).toBe('Načítání…');
    expect(wrapper.get('main a').attributes('href')).toBe('/books');
    await vi.waitFor(() => expect(wrapper.get('.card-books .p-card-content').text()).toBe('0'));
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'get', url: '/api/statistics' }),
    );

    await router.push(routeTo.books());
    expect(wrapper.get('main table').attributes('aria-label')).toBe('Knihy');
    await vi.waitFor(() => expect(wrapper.text()).toContain('Počet výsledků: 3'));

    await router.push(routeTo.dashboard());
    await vi.waitFor(() => expect(wrapper.get('.card-books .p-card-content').text()).toBe('12'));
    wrapper.unmount();
  });

  it('keeps the main layout mounted across routes with Czech document metadata', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    });
    await router.push(routeTo.dashboard());

    const wrapper = mountApp(router);
    const main = wrapper.get('main');
    expect(wrapper.get('nav [aria-current]').text()).toBe('Domů');
    expect(main.get('h1').text()).toBe(i18n.global.t('app.title'));
    expect(document.documentElement.lang).toBe('cs');
    expect(document.title).toBe(i18n.global.t('app.title'));

    await router.push(routeTo.books());
    expect(wrapper.get('main').element).toBe(main.element);
    const catalog = main.get('h1').element;
    expect(catalog.textContent).toBe('Knihy');
    expect(wrapper.get('nav [aria-current]').text()).toBe('Knihy');

    await router.push(routeTo.bookDetail('42'));
    expect(wrapper.get('main h1').element).toBe(catalog);
    expect(wrapper.get('nav [aria-current]').text()).toBe('Knihy');

    await router.push(routeTo.notFound(['unknown']));
    expect(wrapper.find('nav [aria-current]').exists()).toBe(false);
    expect(wrapper.get('main').element).toBe(main.element);
    expect(main.get('h1').text()).toBe('Stránka nenalezena');
    wrapper.unmount();
  });
});

describe('missing pages and books', () => {
  const id = '01936abc-7def-7000-8000-123456789abc';

  const detail = {
    id,
    title: 'Duna',
    author: { givenNames: 'Frank', familyName: 'Herbert' },
    publicationYear: 1965,
    annotation: '<b>Arrakis</b>\nPouštní planeta.',
    rating: 4.5,
    createdAt: '2026-12-18T10:00:00.123456Z',
    updatedAt: '2026-12-18T10:00:00.123456Z',
  };

  const dialog = () => document.querySelector('[role="dialog"]');

  it('renders an unknown URL outside the catalog without requesting a book', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.notFound(['books', id, 'extra']));
    const wrapper = mountApp(router);
    expect(wrapper.get('main h1').text()).toBe('Stránka nenalezena');
    expect(dialog()).toBeNull();
    expect(request).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('keeps the catalog behind a missing book and closes to the original query', async () => {
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockResolvedValueOnce({ status: 200, data: catalog })
      .mockResolvedValue({
        status: 404,
        data: { type: 'about:blank', title: 'Not Found', status: 404, code: 'NOT_FOUND' },
      });
    const router = createRouter({ history: createMemoryHistory(), routes });
    const query = { search: 'Čapek', page: 2 };
    await router.push(routeTo.bookDetail(id, query));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'));
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'http://localhost:8080',
        url: '/api/books/' + id,
        method: 'get',
        timeout: 30000,
        signal: expect.any(AbortSignal),
      }),
    );
    expect(wrapper.get('main h1').text()).toBe('Knihy');
    expect(dialog()?.getAttribute('aria-label')).toBe('Detail knihy');
    expect(dialog()?.querySelector('[role="status"]')?.textContent).toBe('Kniha nebyla nalezena.');
    const closeButton = dialog()?.querySelector('button');
    expect(closeButton?.getAttribute('aria-label')).toBe('Zavřít');
    expect(closeButton?.title).toBe('Zavřít');
    closeButton?.click();
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        router.resolve(routeTo.books(query)).fullPath,
      ),
    );
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(document.activeElement).toBe(wrapper.get('main h1').element);
    wrapper.unmount();
  });

  it('keeps the latest detail when an earlier request finishes late', async () => {
    const nextId = '01936abc-7def-7000-8000-123456789abd';
    let finishFirstRequest: () => void;
    request.mockImplementation(async ({ url }) => {
      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      if (url === '/api/books') {
        return { status: 200, data: catalog };
      }

      if (url === '/api/books/' + id) {
        await new Promise<void>((resolve) => {
          finishFirstRequest = resolve;
        });

        return { status: 200, data: detail };
      }

      return { status: 200, data: { ...detail, id: nextId, title: 'Hobit' } };
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail(id));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Načítání…'));
    const firstSignal = request.mock.lastCall?.[0].signal;
    await router.replace(routeTo.bookDetail(nextId));
    expect(firstSignal?.aborted).toBe(true);
    await vi.waitFor(() => expect(dialog()?.querySelector('h2')?.textContent).toBe('Hobit'));
    finishFirstRequest!();
    await flushPromises();
    expect(dialog()?.querySelector('h2')?.textContent).toBe('Hobit');
    expect(request.mock.calls.filter(([config]) => config.url === '/api/books')).toHaveLength(1);
    wrapper.unmount();
  });

  it('cancels loading on Escape before the closing animation finishes', async () => {
    request.mockImplementation(async ({ url, signal }) => {
      if (url === '/api/capabilities') {
        return { status: 200, data: capabilities };
      }

      if (url === '/api/books') {
        return { status: 200, data: catalog };
      }

      await new Promise<void>((resolve) => signal?.addEventListener?.('abort', () => resolve()));

      return { status: 200, data: detail };
    });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail(id, { search: 'Duna' }));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Načítání…'));
    const signal = request.mock.lastCall?.[0].signal;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }));
    await flushPromises();
    expect(signal?.aborted).toBe(true);
    expect(router.currentRoute.value.fullPath).toBe(
      router.resolve(routeTo.books({ search: 'Duna' })).fullPath,
    );
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(document.activeElement).toBe(wrapper.get('main h1').element);
    wrapper.unmount();
  });

  it('shows missing annotation and rating without inventing a zero rating', async () => {
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockResolvedValueOnce({ status: 200, data: catalog })
      .mockResolvedValueOnce({ status: 200, data: { ...detail, rating: null, annotation: null } });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail(id));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Nehodnoceno'));
    expect(dialog()?.textContent).toContain('Anotace není k dispozici.');
    expect(dialog()?.querySelector('article svg')).toBeNull();
    wrapper.unmount();
  });

  it('rejects invalid IDs locally and distinguishes a gateway 404 from a missing book', async () => {
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockResolvedValueOnce({ status: 200, data: catalog })
      .mockResolvedValueOnce({ status: 404, data: 'Page not found' })
      .mockResolvedValueOnce({ status: 200, data: detail });
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push(routeTo.bookDetail('print'));
    const wrapper = mountApp(router);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'));
    expect(request).not.toHaveBeenCalledWith(expect.objectContaining({ url: '/api/books/print' }));
    await router.replace(routeTo.bookDetail(id));
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Knihu se nepodařilo načíst.'));
    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toBe(
      'Knihu se nepodařilo načíst.',
    );
    const retryButton = dialog()?.querySelector<HTMLButtonElement>('button:not([aria-label])');
    expect(retryButton?.textContent).toBe('Zkusit znovu');
    retryButton?.click();
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Duna'));
    expect(dialog()?.textContent).toContain('Frank Herbert · 1965');
    expect(dialog()?.textContent).toContain(detail.annotation);
    expect(dialog()?.querySelector('b')).toBeNull();
    expect(dialog()?.textContent).toContain('4,5 z 5');
    expect(
      dialog()?.querySelectorAll('article svg path:first-child[fill="currentColor"]'),
    ).toHaveLength(4);
    expect(dialog()?.querySelectorAll('article svg path:nth-child(2)')).toHaveLength(1);
    wrapper.unmount();
  });
});
