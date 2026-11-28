/// <reference types="vitest/config" />
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Vitest picks up co-located unit tests; Playwright owns e2e/*.spec.ts.
  test: {
    exclude: ['node_modules/**', 'e2e/**'],
    setupFiles: ['./src/test/browser-apis.ts'],
    // CI has no .env.local; give tests valid Supabase env values. Tests that
    // need specific values mock '@/lib/env' themselves.
    env: {
      VITE_PUBLIC_SUPABASE_URL: 'https://supabase.test',
      VITE_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
      VITE_PUBLIC_VAPID_KEY: 'test-vapid-key',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      manifest: {
        name: 'BW Next Up',
        short_name: 'NextUp',
        description: 'Volunteer scheduling and roster management',
        theme_color: '#1e293b',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // API data is persisted by TanStack Query; caching it here would serve
        // stale responses to refetches after a mutation.
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
