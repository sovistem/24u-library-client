import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { AxiosError } from 'axios'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '@/App.vue'
import { breakpointDirective } from '@/directives/breakpoint.directive'
import { AnonymousApi, anonymousApiKey } from '@/api/api'
import { i18n, primeVueLocale } from '@/i18n/app.i18n'
import { routeTo } from '@/helpers/route-target.helper.ts'
import { Breakpoint } from '@/model/breakpoint.enum'
import { routes } from '@/router/route.registry'
import { scrollBehavior } from '@/helpers/scroll-behavior.helper.ts'
import { useLayoutStore } from '@/stores/layout.store'
import { useBooksStore } from '@/stores/books.store'

import { mockAxiosAdapter } from './axios-adapter.helper'

const request = mockAxiosAdapter()
const capabilities = {
  import: { maxFileSizeBytes: 1048576, maxItems: 250 },
  export: { enabled: false },
}

function mountApp(router: ReturnType<typeof createRouter>, pinia = createPinia()) {
  return mount(App, {
    attachTo: document.body,
    global: {
      directives: { breakpoint: breakpointDirective },
      plugins: [pinia, i18n, router, [PrimeVue, { locale: primeVueLocale }]],
      provide: { [anonymousApiKey]: new AnonymousApi('http://localhost:8080') },
    },
  })
}

beforeEach(() => {
  request.mockImplementation(async ({ url }) => ({
    status: 200,
    data: url === '/api/capabilities' ? capabilities : { totalBooks: 12 },
  }))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  const style = document.documentElement.style
  for (const [name, min] of Object.entries({
    xs: 0,
    sm: 576,
    md: 768,
    lg: 992,
    xl: 1200,
    xxl: 1400,
  })) {
    style.setProperty(`--breakpoint-${name}`, `${min}px`)
  }
})

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute('style')
  vi.restoreAllMocks()
})

describe('App', () => {
  it('measures the layout immediately, follows CSS thresholds and disconnects on unmount', async () => {
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.dashboard())
    document.documentElement.style.setProperty('--breakpoint-md', '780px')
    const disconnect = vi.fn<() => void>()
    const observe = vi.fn<() => void>()
    let resize: () => void
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback
        }
        observe = observe
        disconnect = disconnect
      },
    )
    let width = 779
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, width, 640),
    )
    const wrapper = mountApp(router, pinia)
    const layout = useLayoutStore(pinia)
    const root = wrapper.get('.app-layout')
    expect(root.classes()).toContain('bp-sm')
    expect(layout.width).toBe(779)
    expect(layout.height).toBe(640)
    expect(layout.isMobile).toBe(true)
    expect(layout.breakpoint).toBe(Breakpoint.Small)
    width = 780
    resize!()
    expect(root.classes()).toContain('bp-md')
    expect(layout.isTablet).toBe(true)
    expect(layout.isBelow(Breakpoint.Large)).toBe(true)
    expect(layout.breakpoint).toBe(Breakpoint.Medium)
    width = 992
    resize!()
    expect(layout.isDesktop).toBe(true)
    expect(layout.isAtLeast(Breakpoint.Large)).toBe(true)
    expect(observe).toHaveBeenCalledTimes(1)
    wrapper.unmount()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('loads deployment limits and clears them if a later response is invalid', async () => {
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.books())
    const wrapper = mountApp(router, pinia)
    const books = useBooksStore(pinia)
    await vi.waitFor(() => expect(books.capabilities).toEqual(capabilities))
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'get', url: '/api/capabilities' }),
    )

    await router.push(routeTo.notFound(['unknown']))
    request.mockResolvedValueOnce({
      status: 200,
      data: { ...capabilities, import: { ...capabilities.import, maxItems: 0 } },
    })
    await router.push(routeTo.books())
    await vi.waitFor(() => expect(books.capabilitiesFailed).toBe(true))
    expect(books.capabilities).toBeNull()
    expect(wrapper.get('main h1').text()).toBe('Knihy')
    wrapper.unmount()
  })

  it('keeps the catalog instance, results and query when opening and closing details', async () => {
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    const query = { search: 'Čapek', page: 3, pageSize: 20 }
    await router.push(routeTo.books(query))
    const wrapper = mountApp(router, pinia)
    const catalog = wrapper.getComponent({ name: 'BooksView' }).vm.$
    const store = useBooksStore(pinia)
    store.totalItems = 57
    const original = router.currentRoute.value

    for (const target of [
      routeTo.bookDetail('42', query),
      routeTo.bookDetail('43', query),
      routeTo.books(query),
    ]) {
      const from = router.currentRoute.value
      await router.push(target)
      const to = router.currentRoute.value
      expect(to.name).toBe(target.name)
      expect(to.query).toEqual(original.query)
      expect(scrollBehavior(to, from, null)).toBe(false)
      expect(wrapper.getComponent({ name: 'BooksView' }).vm.$).toBe(catalog)
      expect(useBooksStore(pinia)).toBe(store)
      expect(wrapper.text()).toContain('Počet výsledků: 57')
    }
    wrapper.unmount()
  })

  it('restores a saved history position before applying the default scroll policy', () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    const books = router.resolve(routeTo.books())
    const detail = router.resolve(routeTo.bookDetail('42'))
    const saved = { left: 0, top: 830 }
    expect(scrollBehavior(books, detail, saved)).toEqual(saved)
    expect(scrollBehavior(router.resolve(routeTo.dashboard()), books, null)).toEqual({
      left: 0,
      top: 0,
    })
  })

  it('cancels the statistics request on leaving the dashboard', async () => {
    request.mockImplementationOnce(
      ({ signal }) =>
        new Promise((resolve) => {
          signal?.addEventListener?.('abort', () =>
            resolve({ status: 200, data: { totalBooks: 9 } }),
          )
        }),
    )
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.dashboard())
    const wrapper = mountApp(router)
    const signal = request.mock.calls[0]?.[0].signal
    expect(signal?.aborted).toBe(false)
    await router.push(routeTo.books())
    expect(signal?.aborted).toBe(true)
    wrapper.unmount()
  })

  it.each(['invalid count', 'network failure'])(
    'keeps the catalog accessible after %s and retries on demand',
    async (failure) => {
      if (failure === 'network failure')
        request.mockRejectedValueOnce(new AxiosError('Offline', 'ERR_NETWORK'))
      else request.mockResolvedValueOnce({ status: 200, data: { totalBooks: -1 } })
      const router = createRouter({ history: createMemoryHistory(), routes })
      await router.push(routeTo.dashboard())
      const wrapper = mountApp(router)
      await vi.waitFor(() =>
        expect(wrapper.get('dd').text()).toContain('Počet knih se nepodařilo načíst.'),
      )
      expect(wrapper.get('main a').attributes('href')).toBe('/books')
      await wrapper.get('dd button').trigger('click')
      await vi.waitFor(() => expect(wrapper.get('dd').text()).toBe('12'))
      wrapper.unmount()
    },
  )

  it('distinguishes zero books from the filtered count and reloads on return', async () => {
    request.mockResolvedValueOnce({ status: 200, data: { totalBooks: 0 } })
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.dashboard())
    const wrapper = mountApp(router, pinia)

    expect(wrapper.get('dd').text()).toBe('Načítání…')
    expect(wrapper.get('main a').attributes('href')).toBe('/books')
    await vi.waitFor(() => expect(wrapper.get('dd').text()).toBe('0'))
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'get', url: '/api/statistics' }),
    )

    await router.push(routeTo.books())
    expect(wrapper.get('main a').attributes('href')).toBe('/')
    expect(wrapper.text()).not.toContain('Počet výsledků')
    useBooksStore(pinia).totalItems = 3
    await nextTick()
    expect(wrapper.text()).toContain('Počet výsledků: 3')

    await router.push(routeTo.dashboard())
    await vi.waitFor(() => expect(wrapper.get('dd').text()).toBe('12'))
    wrapper.unmount()
  })

  it('keeps the main layout mounted across routes with Czech document metadata', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await router.push(routeTo.dashboard())

    const wrapper = mountApp(router)
    const main = wrapper.get('main')
    expect(wrapper.get('nav [aria-current]').text()).toBe('Domů')
    expect(main.get('h1').text()).toBe(i18n.global.t('app.title'))
    expect(document.documentElement.lang).toBe('cs')
    expect(document.title).toBe(i18n.global.t('app.title'))

    await router.push(routeTo.books())
    expect(wrapper.get('main').element).toBe(main.element)
    const catalog = main.get('h1').element
    expect(catalog.textContent).toBe('Knihy')
    expect(wrapper.get('nav [aria-current]').text()).toBe('Knihy')

    await router.push(routeTo.bookDetail('42'))
    expect(wrapper.get('main h1').element).toBe(catalog)
    expect(wrapper.get('nav [aria-current]').text()).toBe('Knihy')

    await router.push(routeTo.notFound(['unknown']))
    expect(wrapper.find('nav [aria-current]').exists()).toBe(false)
    expect(wrapper.get('main').element).toBe(main.element)
    expect(main.get('h1').text()).toBe('Stránka nenalezena')
    wrapper.unmount()
  })
})

describe('missing pages and books', () => {
  const id = '01936abc-7def-7000-8000-123456789abc'

  const dialog = () => document.querySelector('[role="dialog"]')

  it('renders an unknown URL outside the catalog without requesting a book', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.notFound(['books', id, 'extra']))
    const wrapper = mountApp(router)
    expect(wrapper.get('main h1').text()).toBe('Stránka nenalezena')
    expect(dialog()).toBeNull()
    expect(request).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('keeps the catalog behind a missing book and closes to the original query', async () => {
    request.mockResolvedValueOnce({ status: 200, data: capabilities }).mockResolvedValue({
      status: 404,
      data: { type: 'about:blank', title: 'Not Found', status: 404, code: 'NOT_FOUND' },
    })
    const router = createRouter({ history: createMemoryHistory(), routes })
    const query = { search: 'Čapek', page: 2 }
    await router.push(routeTo.bookDetail(id, query))
    const wrapper = mountApp(router)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'))
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'http://localhost:8080',
        url: '/api/books/' + id,
        method: 'get',
        timeout: 30000,
        signal: expect.any(AbortSignal),
      }),
    )
    expect(wrapper.get('main h1').text()).toBe('Knihy')
    expect(dialog()?.getAttribute('aria-label')).toBe('Detail knihy')
    expect(dialog()?.querySelector('[role="status"]')?.textContent).toBe('Kniha nebyla nalezena.')
    const closeButton = dialog()?.querySelector('button')
    expect(closeButton?.getAttribute('aria-label')).toBe('Zavřít')
    expect(closeButton?.title).toBe('Zavřít')
    closeButton?.click()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        router.resolve(routeTo.books(query)).fullPath,
      ),
    )
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe(wrapper.get('main h1').element)
    wrapper.unmount()
  })

  it('rejects invalid IDs locally and distinguishes a gateway 404 from a missing book', async () => {
    request
      .mockResolvedValueOnce({ status: 200, data: capabilities })
      .mockResolvedValueOnce({ status: 404, data: 'Page not found' })
      .mockResolvedValueOnce({ status: 200, data: { id, title: 'Duna' } })
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.bookDetail('print'))
    const wrapper = mountApp(router)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'))
    expect(request).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ url: '/api/capabilities' }),
    )
    await router.replace(routeTo.bookDetail(id))
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Knihu se nepodařilo načíst.'))
    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toBe(
      'Knihu se nepodařilo načíst.',
    )
    const retryButton = dialog()?.querySelector<HTMLButtonElement>('button:not([aria-label])')
    expect(retryButton?.textContent).toBe('Zkusit znovu')
    retryButton?.click()
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Duna'))
    wrapper.unmount()
  })
})
