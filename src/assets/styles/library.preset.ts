import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/** PrimeVue theme preset of the application. */
export const libraryPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: 'color-mix(in srgb, var(--library-primary) 5%, white)',
      100: 'color-mix(in srgb, var(--library-primary) 12%, white)',
      200: 'color-mix(in srgb, var(--library-primary) 25%, white)',
      300: 'color-mix(in srgb, var(--library-primary) 45%, white)',
      400: 'color-mix(in srgb, var(--library-primary) 70%, white)',
      500: 'var(--library-primary)',
      600: 'var(--library-secondary)',
      700: 'var(--library-tertiary)',
      800: 'color-mix(in srgb, var(--library-tertiary) 80%, black)',
      900: 'color-mix(in srgb, var(--library-tertiary) 60%, black)',
      950: 'color-mix(in srgb, var(--library-tertiary) 40%, black)',
    },
    focusRing: {
      width: '2px',
    },
  },
  components: {
    // Secondary buttons: white with primary text and border, light primary tint on hover.
    button: {
      colorScheme: {
        light: {
          root: {
            secondary: {
              background: '{surface.0}',
              hoverBackground: '{primary.50}',
              activeBackground: '{primary.100}',
              borderColor: '{primary.500}',
              hoverBorderColor: '{primary.600}',
              activeBorderColor: '{primary.700}',
              color: '{primary.500}',
              hoverColor: '{primary.600}',
              activeColor: '{primary.700}',
            },
          },
        },
      },
    },
  },
});
