import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig(({ command, mode, isPreview }) => ({
  plugins: [vue(), command === 'serve' && mode === 'development' && !isPreview && vueDevTools()],
  // Ship the notices of bundled third-party packages (MIT and others) next to the app.
  build: { license: { fileName: 'licenses/third-party.md' } },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
