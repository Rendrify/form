import { defineConfig, devices } from "@playwright/test";

// Runs against the production build, served from /form/ exactly as GitHub Pages
// serves it. Build first: npm run build.
const PORT = 3260;

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}/form/`,
    serviceWorkers: "allow",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "iPhone 15", use: { ...devices["iPhone 15"], browserName: "chromium" } },
    { name: "iPhone SE", use: { ...devices["iPhone SE"], browserName: "chromium" } },
  ],
  webServer: {
    command: `node scripts/serve.mjs ${PORT}`,
    env: { BASE_PATH: "/form" },
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
