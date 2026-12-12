import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
const baseURL = 'http://127.0.0.1:4181'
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
  webServer: [
    {
      command: 'python -m uvicorn app.main:app --port 18123 --no-access-log',
      cwd: '../api',
      url: api + '/api/v1/places',
      stderr: 'pipe',
      env: {
        ROAMIQ_STATE_DIR: state,
        ROAMIQ_DB_PATH: resolve(state, 'db.sqlite3'),
        ROAMIQ_GUIDE_DB: resolve(state, 'walk.json'),
        ROAMIQ_SIGNING_SECRET: randomUUID(),
        ROAMIQ_OPERATOR_USER: 'operator',
        ROAMIQ_OPERATOR_PASSWORD: password,
        ROAMIQ_ALLOWED_ORIGINS: baseURL,
        ROAMIQ_NATS_URL: '',
      },
    },
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4181 --strictPort',
      url: baseURL,
      env: { API_ORIGIN: api },
    },
  ],
})
