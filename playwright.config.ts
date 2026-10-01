import { defineConfig } from '@playwright/test'

// E2E tests run against the Vite dev server pointed at a mock Supabase origin.
// All network calls to that origin are intercepted in e2e/helpers.ts, so tests
// never touch a real Supabase project.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm dev --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_PUBLIC_SUPABASE_URL: 'https://mock.supabase.co',
      VITE_PUBLIC_SUPABASE_ANON_KEY: 'mock-anon-key',
      VITE_PUBLIC_VAPID_KEY: 'mock-vapid-key',
    },
  },
})
