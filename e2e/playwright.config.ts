import { defineConfig, devices } from '@playwright/test';
import { PORTS } from './ports';

/**
 * End-to-end tests: the built app (web/dist) with the real API on a fresh
 * demo database. Run with `pnpm e2e` (builds the app first). Locally they use
 * a throwaway SQLite file; CI runs them on MariaDB.
 *
 * The browsers are Playwright's own (`pnpm exec playwright install chromium
 * webkit`); set CHROME_PATH to use an installed Chrome instead of its Chromium.
 * The whole Chromium, not the lighter one Playwright prefers when no window is
 * shown: that one refuses notifications even when a test allows them.
 */
const chrome = {
  ...(process.env.CHROME_PATH ? {} : { channel: 'chromium' }),
  launchOptions: {
    executablePath: process.env.CHROME_PATH || undefined,
    // Linux only: the browser shows notifications itself. Through the desktop,
    // none appears on a machine where nothing answers for it.
    env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' },
  },
};

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  // The tests share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // With this many the server is down: better to stop and show the report than to run out of time.
  maxFailures: process.env.CI ? 10 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: './playwright-report' }]]
    : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORTS.app}`,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    // Recording slows every test down, so CI records only the retry of one that failed.
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        ...chrome,
        viewport: { width: 1280, height: 900 },
      },
      grepInvert: /@phone/,
    },
    { name: 'phone', use: { ...devices['Pixel 7'], ...chrome }, grep: /@phone/ },
    // The same tests on WebKit, the engine of every browser on an iPhone.
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /@phone/ },
  ],
  webServer: [
    {
      command: `node mail.mjs ${PORTS.smtp} ${PORTS.mailbox}`,
      url: `http://127.0.0.1:${PORTS.mailbox}`,
      reuseExistingServer: false,
    },
    {
      command: `node start-api.mjs ${PORTS.api} ${PORTS.app} ${PORTS.smtp}`,
      url: `http://127.0.0.1:${PORTS.api}/api/session`,
      timeout: 120_000,
      reuseExistingServer: false,
    },
    {
      command: `node serve.mjs ${PORTS.app} ${PORTS.api}`,
      url: `http://127.0.0.1:${PORTS.app}`,
      reuseExistingServer: false,
    },
  ],
});
