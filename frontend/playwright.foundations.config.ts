import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:6007'
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.foundations.ts',
  use: { browserName: 'chromium', baseURL },
  webServer: {
    command:
      'npm run preview -- --outDir storybook-static --host 127.0.0.1 --port 6007 --strictPort',
    url: baseURL,
  },
})
