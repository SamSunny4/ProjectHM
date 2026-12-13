import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: '../e2e',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: {
    actionTimeout: 5500,
    baseURL: process.env.ROAMIQ_E2E_URL,
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 390, height: 844 },
    trace: 'off',
  },
})
