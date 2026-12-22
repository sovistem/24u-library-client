import { onScopeDispose } from 'vue';

const sources = new Set<() => boolean>();

/** Forms register a dirty check; the layout asks before navigation or a page unload. */
export function useUnsavedChanges(isDirty: () => boolean) {
  sources.add(isDirty);
  onScopeDispose(() => sources.delete(isDirty));
}

/** True when any registered form reports unsaved changes. */
export function hasUnsavedChanges() {
  return [...sources].some((isDirty) => isDirty());
}
