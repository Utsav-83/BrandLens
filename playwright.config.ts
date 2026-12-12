import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';

/**
 * Refuse to run e2e tests against non-local databases
 */
function assertLocalDatabase() {
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl.includes('localhost') && !dbUrl.includes('127.0.0.1')) {
    throw new Error(
      'E2E tests can only run against a LOCAL database. ' +
      'DATABASE_URL must point to localhost/127.0.0.1. Current: ' + dbUrl
    );
  }
}

assertLocalDatabase();

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      ...Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined)),
      // Ensure we use a test database
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://localhost:5432/brandlens_test',
    },
  },
  timeout: 60000,
  expect: {
    toHaveScreenshot: { maxDiffPixels: 100 },
  },
});