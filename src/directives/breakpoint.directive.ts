import { watch, type ObjectDirective, type WatchStopHandle } from 'vue'

import { useLayoutStore } from '@/stores/layout.store'

type Binding = {
  className: string
  stop: WatchStopHandle
}

const bindings = new WeakMap<Element, Binding>()

export const breakpointDirective: ObjectDirective<Element> = {
  mounted(element) {
    const layout = useLayoutStore()
    const binding = {
      className: `bp-${layout.breakpoint}`,
      stop: watch(
        () => layout.breakpoint,
        (name) => {
          element.classList.remove(binding.className)
          binding.className = `bp-${name}`
          element.classList.add(binding.className)
        },
        { flush: 'sync' },
      ),
    }
    element.classList.add(binding.className)
    bindings.set(element, binding)
  },

  updated(element) {
    // Vue can replace the whole class attribute when a dynamic class changes.
    const binding = bindings.get(element)
    if (binding && !element.classList.contains(binding.className)) {
      element.classList.add(binding.className)
    }
  },

  beforeUnmount(element) {
    const binding = bindings.get(element)
    if (!binding) return
    binding.stop()
    element.classList.remove(binding.className)
    bindings.delete(element)
  },
}

declare module 'vue' {
  interface GlobalDirectives {
    vBreakpoint: typeof breakpointDirective
  }
}
