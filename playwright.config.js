import { defineConfig, devices } from '@playwright/test';

const configuredPort = Number.parseInt(process.env.PLAYWRIGHT_PORT || '4173', 10);
const e2ePort = Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort <= 65535
  ? configuredPort
  : 4173;
const e2eBaseUrl = `http://127.0.0.1:${e2ePort}`;

export default defineConfig({
  testDir: './e2e',
  // Keep browser checks serial against one isolated preview server so resource
  // contention does not obscure route and authentication regressions.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  use: {
    baseURL: e2eBaseUrl,
    // These suites use intercepted HTTP fixtures, not an installed PWA.
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Test the production bundle, including lazy-loaded routes, rather than
    // making assertions compete with on-demand development transforms.
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${e2ePort} --strictPort`,
    url: e2eBaseUrl,
    reuseExistingServer: false,
    env: {
      ...process.env,
      CI: '1',
      VITE_PORT: String(e2ePort),
      // Browser tests intercept these requests; never accidentally use live data.
      VITE_API_URL: `${e2eBaseUrl}/api`,
      VITE_GOOGLE_CLIENT_ID: process.env.VITE_GOOGLE_CLIENT_ID || 'rifkando-e2e.apps.googleusercontent.com',
    },
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
