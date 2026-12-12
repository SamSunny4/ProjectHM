import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
const baseURL = 'http://127.0.0.1:4173'
const api = 'http://127.0.0.1:18123'
const state = (process.env.ROAMIQ_E2E_STATE ??= mkdtempSync(resolve(tmpdir(), 'roamiq-')))
const password = (process.env.ROAMIQ_E2E_PASSWORD ??= randomUUID())
export default defineConfig({
  testDir: '../e2e',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: {
    actionTimeout: 5500,
    baseURL,
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 390, height: 844 },
    trace: 'off',
  },
})
