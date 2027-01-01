import { defineConfig, devices } from '@playwright/test';

const storageState = 'e2e/.auth/session.json'; // written by auth.setup.ts
const url = 'http://localhost:4173/becoming-juli/';

export default defineConfig({
  testDir: './e2e',
  timeout: process.env.CI ? 60_000 : 30_000, // GitHub's computers are slow
  use: { baseURL: url, timezoneId: 'Europe/Berlin' },
  // Test the production build, because that is what gets deployed.
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'setup', testMatch: 'auth.setup.ts' },
    { name: 'iphone', dependencies: ['setup'], use: { ...devices['iPhone 15'], storageState } },
    { name: 'mac', dependencies: ['setup'], use: { ...devices['Desktop Chrome'], storageState } },
  ],
});
