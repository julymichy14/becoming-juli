import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4173/becoming-juli/';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: url },
  // Test the production build, because that is what gets deployed.
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'mac', use: { ...devices['Desktop Chrome'] } },
  ],
});
