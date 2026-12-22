import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vueDevTools from 'vite-plugin-vue-devtools';

// https://vite.dev/config/
export default defineConfig(({ command, mode, isPreview }) => ({
  plugins: [vue(), command === 'serve' && mode === 'development' && !isPreview && vueDevTools()],
  // Ship the notices of bundled third-party packages (MIT and others) next to the app.
  build: {
    license: { fileName: 'licenses/third-party.md' },
    // Shared libraries get their own chunks so app releases do not invalidate them; anything
    // used only by a lazy route is left to default splitting so it stays out of the first load.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-vue',
              test: /node_modules[\\/](@?vue|vue-router|pinia|@intlify|vue-i18n)/,
            },
            // Theme engine and design tokens only; PrimeVue components stay with the lazy views.
            { name: 'vendor-primeuix', test: /node_modules[\\/]@primeuix/ },
            { name: 'vendor', test: /node_modules[\\/](axios|valibot)/ },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}));
