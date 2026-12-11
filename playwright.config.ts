import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: env.ci,
  // One retry in CI only to record a trace and tell flaky from broken; a test that passes only on retry still fails the run.
  retries: env.ci ? 1 : 0,
  failOnFlakyTests: env.ci,
  workers: env.ci ? 2 : undefined,
  // CI runs in shards: each writes a blob report, and the workflow merges them into one HTML report.
  reporter: env.ci ? [['blob'], ['github'], ['list']] : [['html', { open: 'never' }], ['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    testIdAttribute: 'data-test',
    // CI: trace of the retry; locally there are no retries, so keep the trace of a failed run.
    trace: env.ci ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'en-US',
    // Same timezone locally and in CI (runners use UTC); matters only if the app shows dates.
    timezoneId: 'Europe/Kyiv',
    actionTimeout: 10_000,
  },
  // No auth.setup project: Toolshop tokens live 300 s, so a saved session goes stale mid-run.
  // The `role` fixture (src/fixtures) signs each test in with its own fresh API token instead.
  projects: [
    {
      name: 'e2e',
      testDir: './tests/e2e',
      use: { ...devices['Desktop Chrome'], baseURL: env.baseUrl },
    },
    {
      name: 'api',
      testDir: './tests/api',
    },
  ],
});
