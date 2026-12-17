import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Ephemeral credential shared only between the disposable web server and its test workers.
if (!process.env.PLAYWRIGHT_BASE_URL) process.env.LOCAL_JUDGE_KEY ??= randomUUID();

const candidateExecutable =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const launchOptions = fs.existsSync(candidateExecutable)
  ? { executablePath: candidateExecutable }
  : undefined;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3100',
    launchOptions,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: 'mobile-chromium',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: 'reduced-motion',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://127.0.0.1:3100/api/health',
        reuseExistingServer: false,
        timeout: 30_000,
        env: {
          PORT: '3100',
          NODE_ENV: 'development',
          MONGODB_URI: '',
          FOUNDEROPS_ADMIN_PASSCODE: '',
          GEMINI_API_KEY: '',
          FOUNDEROPS_JUDGE_PASSCODE: process.env.LOCAL_JUDGE_KEY!,
          FOUNDEROPS_STORE_PATH: `/tmp/founderops-playwright-${process.pid}.json`,
        },
      },
});
