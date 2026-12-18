import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

export default defineConfig(({ mode }) => ({
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  plugins: [
    vue(),
    tailwindcss(),
    mode === 'development' && process.env.npm_lifecycle_event !== 'storybook' && vueDevTools(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { include: ['src/**/*.test.ts', 'tooling/**/*.test.ts'] },
}))
