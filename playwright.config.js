import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './browser',
  workers: 1,
  timeout: 45000,
  use: { channel: 'chrome' },
})
