import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end acceptance against a running stack: API (dev, FakeGit on, demo seed) on :5080 and Vite on :5173.
 * See README "Kiểm thử e2e". Traces are off by default (npm run e2e).
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  globalSetup: './tests/e2e/global-setup.ts',
  // Tests assert Vietnamese copy; i18n.spec.ts switches to English explicitly.
  use: { baseURL: process.env.PRQ_WEB ?? 'http://localhost:5173', screenshot: 'only-on-failure', locale: 'vi-VN' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    { name: 'mobile-390', use: { ...devices['iPhone 13'], browserName: 'chromium', viewport: { width: 390, height: 844 } } },
  ],
});
