import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { breakpointDirective } from '@/directives/breakpoint.directive'
import { useLayoutStore } from '@/stores/layout.store'

const thresholds = { xs: 0, sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 }
const fixture = {
  props: { active: Boolean },
  template: '<div v-breakpoint class="panel" :class="{ active }" />',
}

beforeEach(() => {
  for (const [name, width] of Object.entries(thresholds)) {
    document.documentElement.style.setProperty(`--breakpoint-${name}`, `${width}px`)
  }
})

afterEach(() => {
  for (const name of Object.keys(thresholds)) {
    document.documentElement.style.removeProperty(`--breakpoint-${name}`)
  }
})

describe('v-breakpoint', () => {
  it('keeps exactly one breakpoint class across both sides of each threshold', async () => {
    const pinia = createPinia()
    const wrapper = mount(fixture, {
      global: { plugins: [pinia], directives: { breakpoint: breakpointDirective } },
    })
    const layout = useLayoutStore(pinia)
    expect(wrapper.classes()).toEqual(['panel', 'bp-xs'])
    await wrapper.setProps({ active: true })
    let previous = 'xs'
    for (const [name, width] of Object.entries(thresholds).slice(1)) {
      layout.width = width - 0.5
      expect(wrapper.classes()).toEqual(['panel', 'active', `bp-${previous}`])
      layout.width = width
      expect(wrapper.classes()).toEqual(['panel', 'active', `bp-${name}`])
      previous = name
    }
    layout.width = 0
    expect(wrapper.classes()).toEqual(['panel', 'active', 'bp-xs'])
    wrapper.unmount()
  })

  it('stops only the watcher belonging to each removed element', () => {
    const pinia = createPinia()
    const options = {
      global: { plugins: [pinia], directives: { breakpoint: breakpointDirective } },
    }
    const first = mount(fixture, options)
    const second = mount(fixture, options)
    const detached = first.element
    const layout = useLayoutStore(pinia)
    first.unmount()
    layout.width = 1200
    expect(detached.className).toBe('panel')
    expect(second.classes()).toEqual(['panel', 'bp-xl'])
    second.unmount()
    const third = mount(fixture, options)
    expect(third.classes()).toEqual(['panel', 'bp-xl'])
    third.unmount()
  })
})
