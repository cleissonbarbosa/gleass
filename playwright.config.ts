import { defineConfig } from '@playwright/test'

// End-to-end tests drive the gallery as it ships (a production build, served by
// `vite preview`) in Chrome: `npm run e2e`. They run in the Chrome installed on
// the machine; E2E_CHANNEL=chromium runs them in Playwright's own Chromium
// instead (`npx playwright install chromium` first). On CI, where there is no
// GPU, Chrome draws the WebGL2 glass on the CPU (SwiftShader).
export default defineConfig({
  testDir: 'e2e',
  // The documentation site's tests have their own config: playwright.docs.config.ts.
  testIgnore: 'docs.spec.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4199',
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    launchOptions: {
      args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
    },
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run build && cd examples/gallery && npx vite preview --port 4199 --strictPort',
    url: 'http://localhost:4199',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
