import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref } from 'vue'

import { Breakpoint } from '@/model/breakpoint.enum'

const breakpointNames = Object.values(Breakpoint)

function readBreakpoints() {
  const styles = getComputedStyle(document.documentElement)
  let previous = -1
  return breakpointNames.map((name) => {
    const property = `--breakpoint-${name}`
    const value = styles.getPropertyValue(property).trim()
    const min = Number.parseFloat(value)
    if (
      !/^\d+px$/.test(value) ||
      min <= previous ||
      (name === Breakpoint.ExtraSmall && min !== 0)
    ) {
      throw new Error(`Invalid CSS breakpoint: ${property}`)
    }
    previous = min
    return { name, min }
  })
}

export const useLayoutStore = defineStore('layout', () => {
  const width = ref(0)
  const height = ref(0)
  const thresholds = readBreakpoints().reverse()
  const breakpoint = computed(
    () => thresholds.find(({ min }) => width.value >= min)?.name ?? Breakpoint.ExtraSmall,
  )
  const isMobile = computed(() => isBelow(Breakpoint.Medium))
  const isTablet = computed(() => isAtLeast(Breakpoint.Medium) && isBelow(Breakpoint.Large))
  const isDesktop = computed(() => isAtLeast(Breakpoint.Large))
  let observer: ResizeObserver | undefined

  function isAtLeast(name: Breakpoint) {
    return breakpointNames.indexOf(breakpoint.value) >= breakpointNames.indexOf(name)
  }

  function isBelow(name: Breakpoint) {
    return !isAtLeast(name)
  }

  function disconnect() {
    observer?.disconnect()
    observer = undefined
  }

  function observe(element: HTMLElement) {
    disconnect()
    function measure() {
      const rect = element.getBoundingClientRect()
      width.value = rect.width
      height.value = rect.height
    }
    measure()
    observer = new ResizeObserver(measure)
    observer.observe(element, { box: 'border-box' })
  }

  onScopeDispose(disconnect)
  return {
    width,
    height,
    breakpoint,
    isMobile,
    isTablet,
    isDesktop,
    isAtLeast,
    isBelow,
    observe,
    disconnect,
  }
})
