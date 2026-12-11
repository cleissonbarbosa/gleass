import { defineConfig } from '@playwright/test'
import gallery from './playwright.config'

// End-to-end tests of the documentation site (docs/) as it ships: a production
// build served by `vite preview`, under the path GitHub Pages serves it from.
// `npm run e2e:docs`. Kept apart from the gallery's config so that the two
// builds, which both write src/gleass/glass_core.mjs, never run at once.
const path = process.env.DOCS_BASE ?? '/gleass/'
const url = `http://localhost:4299${path}`

export default defineConfig({
  ...gallery,
  testIgnore: undefined,
  testMatch: 'docs.spec.ts',
  use: { ...gallery.use, baseURL: url },
  webServer: {
    command: 'npm run docs:build && cd docs && npx vite preview --port 4299 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
