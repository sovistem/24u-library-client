import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import App from '@/App.vue'
import { i18n } from '@/i18n/app.i18n'

describe('App', () => {
  it('renders the active route with Czech document metadata', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { render: () => h('main', 'Test view') } }],
    })
    await router.push({ path: '/' })

    const wrapper = mount(App, { global: { plugins: [i18n, router] } })
    expect(wrapper.get('main').text()).toBe('Test view')
    expect(document.documentElement.lang).toBe('cs')
    expect(document.title).toBe('Library – katalog knih')
    wrapper.unmount()
  })
})
