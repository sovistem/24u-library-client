import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import axios from 'axios'
import PrimeVue from 'primevue/config'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '@/App.vue'
import { externalConfigKey } from '@/externalconfig'
import { i18n } from '@/i18n/app.i18n'
import { routeTo } from '@/router/route-target.helper'
import { routes } from '@/router/route.registry'
import { scrollBehavior } from '@/router/scroll-behavior.helper'
import { useBooksStore } from '@/stores/books.store'
import { useDashboardStore } from '@/stores/dashboard.store'

function mountApp(router: ReturnType<typeof createRouter>, pinia = createPinia()) {
  return mount(App, {
    global: {
      plugins: [pinia, i18n, router, PrimeVue],
      provide: { [externalConfigKey]: { apiOrigin: 'http://localhost:8080' } },
    },
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('App', () => {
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

  it('distinguishes missing statistics, zero books and the filtered result count', async () => {
    const pinia = createPinia()
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.dashboard())
    const wrapper = mountApp(router, pinia)

    expect(wrapper.get('dd').text()).toBe('Údaj není k dispozici')
    expect(wrapper.get('a').attributes('href')).toBe('/books')
    const dashboard = useDashboardStore(pinia)
    dashboard.totalBooks = 0
    await nextTick()
    expect(wrapper.get('dd').text()).toBe('0')

    dashboard.totalBooks = 12
    await router.push(routeTo.books())
    expect(wrapper.get('a').attributes('href')).toBe('/')
    expect(wrapper.text()).not.toContain('Počet výsledků')
    useBooksStore(pinia).totalItems = 3
    await nextTick()
    expect(wrapper.text()).toContain('Počet výsledků: 3')

    await router.push(routeTo.dashboard())
    expect(wrapper.get('dd').text()).toBe('12')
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
    expect(main.get('h1').text()).toBe('Library – katalog knih')
    expect(document.documentElement.lang).toBe('cs')
    expect(document.title).toBe('Library – katalog knih')

    await router.push(routeTo.books())
    expect(wrapper.get('main').element).toBe(main.element)
    const catalog = main.get('h1').element
    expect(catalog.textContent).toBe('Knihy')

    await router.push(routeTo.bookDetail('42'))
    expect(wrapper.get('main h1').element).toBe(catalog)

    await router.push(routeTo.notFound(['unknown']))
    expect(wrapper.get('main').element).toBe(main.element)
    expect(main.get('h1').text()).toBe('Stránka nenalezena')
    wrapper.unmount()
  })
})

describe('missing pages and books', () => {
  const id = '01936abc-7def-7000-8000-123456789abc'
  const dialog = () => document.querySelector('[role="dialog"]')

  it('renders an unknown URL outside the catalog without requesting a book', async () => {
    const get = vi.spyOn(axios, 'get')
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.notFound(['books', id, 'extra']))
    const wrapper = mountApp(router)
    expect(wrapper.get('h1').text()).toBe('Stránka nenalezena')
    expect(dialog()).toBeNull()
    expect(get).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('keeps the catalog behind a missing book and closes to the original query', async () => {
    const get = vi
      .spyOn(axios, 'get')
      .mockResolvedValue({ status: 404, data: { code: 'NOT_FOUND' } })
    const router = createRouter({ history: createMemoryHistory(), routes })
    const query = { search: 'Čapek', page: 2 }
    await router.push(routeTo.bookDetail(id, query))
    const wrapper = mountApp(router)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'))
    expect(get).toHaveBeenCalledWith(
      '/api/books/' + id,
      expect.objectContaining({ baseURL: 'http://localhost:8080' }),
    )
    expect(wrapper.get('h1').text()).toBe('Knihy')
    dialog()?.querySelector<HTMLButtonElement>('button')?.click()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        router.resolve(routeTo.books(query)).fullPath,
      ),
    )
    expect(dialog()).toBeNull()
    wrapper.unmount()
  })

  it('rejects invalid IDs locally and distinguishes a gateway 404 from a missing book', async () => {
    const get = vi
      .spyOn(axios, 'get')
      .mockResolvedValueOnce({ status: 404, data: 'Page not found' })
      .mockResolvedValueOnce({ status: 200, data: { id, title: 'Duna' } })
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(routeTo.bookDetail('print'))
    const wrapper = mountApp(router)
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Kniha nebyla nalezena.'))
    expect(get).not.toHaveBeenCalled()
    await router.replace(routeTo.bookDetail(id))
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Knihu se nepodařilo načíst.'))
    dialog()?.querySelector<HTMLButtonElement>('button:not([aria-label])')?.click()
    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Duna'))
    wrapper.unmount()
  })
})
