import { defineStore } from 'pinia';
import { computed, onScopeDispose, ref } from 'vue';

import { Breakpoint } from '@/enums/breakpoint.enum';

// Thresholds come from the --breakpoint-* CSS properties so SCSS and JS share one source.
function readBreakpoints() {
  const styles = getComputedStyle(document.documentElement);

  return Object.values(Breakpoint).map((name) => ({
    name,
    min: Number.parseFloat(styles.getPropertyValue(`--breakpoint-${name}`)) || 0,
  }));
}

/** Layout state shared across views, such as the current breakpoint. */
export const useLayoutStore = defineStore('layout', () => {
  const width = ref(0);
  const thresholdsDescending = readBreakpoints().reverse();
  const breakpoint = computed(
    () => thresholdsDescending.find(({ min }) => width.value >= min)?.name ?? Breakpoint.ExtraSmall,
  );
  let observer: ResizeObserver | undefined;

  function disconnect() {
    observer?.disconnect();
    observer = undefined;
  }

  function observe(element: HTMLElement) {
    disconnect();
    const measure = () => {
      width.value = element.getBoundingClientRect().width;
    };

    measure();
    observer = new ResizeObserver(measure);
    observer.observe(element, { box: 'border-box' });
  }

  onScopeDispose(disconnect);

  return { width, breakpoint, observe, disconnect };
});
