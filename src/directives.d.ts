import type Tooltip from 'primevue/tooltip';

// Type the globally registered directives (see main.ts) so templates recognise them.
declare module 'vue' {
  interface GlobalDirectives {
    vTooltip: typeof Tooltip;
  }
}

export {};
