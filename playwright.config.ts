import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

try {
  process.loadEnvFile('.env.e2e');
} catch {
  // .env.e2e is optional; defaults live in e2e/support/test-user.ts.
}

const outputsPath = fileURLToPath(new URL('./amplify_outputs.json', import.meta.url));

if (!existsSync(outputsPath)) {
  throw new Error(
    'amplify_outputs.json not found. Run `npm run sandbox:once` (with AWS credentials) first.',
  );
}

const outputs = JSON.parse(readFileSync(outputsPath, 'utf8')) as {
  auth?: { user_pool_id?: string };
};

if (!outputs.auth?.user_pool_id) {
  throw new Error(
    'amplify_outputs.json has no auth configuration. Run `npm run sandbox:once` to deploy the backend.',
  );
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: 'chromium',
      testIgnore: /auth\.setup\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright/.auth/admin.json',
      },
      dependencies: ['setup'],
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
