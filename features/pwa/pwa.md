# PWA Manifest, Offline, and Installability

## Deployment Baseline

- **Frontend hosting:** Vercel is the primary deployment target for the installable web app and serves production plus preview builds over HTTPS.
- **Backend platform:** Supabase supplies live application data, auth sessions, and realtime refresh once the device reconnects.
- **Environment wiring:** The service worker, manifest, and Supabase client config must be built with the correct Vercel environment variables for the target deployment.

## Architecture Note

- **Hosting:** Static SPA deployed to **Vercel**. Vercel serves the built assets via its global CDN with automatic HTTPS.
- **Offline data:** The service worker caches static assets (HTML, CSS, JS, icons). For data, the app uses a **stale-while-revalidate** pattern with an **IndexedDB-backed TanStack Query cache** for public songs and playlists. Member data is cached in memory for the active approved account. Writes require connectivity.
- **Service worker:** Managed via `vite-plugin-pwa` (Workbox under the hood) for precaching and runtime caching strategies.

## User Stories

### US-1: As a user, I want to install the app to my device so I can access it like a native app.

- **Acceptance Criteria:**
  - App is installable on all major browsers/devices.
  - Manifest includes name, icons, theme colour, and start URL.
  - Vercel serves the manifest at `/manifest.json` with correct MIME type.

### US-2: As a user, I want the app to load quickly and reliably even with no network.

- **Acceptance Criteria:**
  - Service worker precaches all static assets at install time.
  - Previously fetched songs and playlists are available offline from local storage. The open member session can display roster and blockout data already in memory.
  - A banner indicates when the app is offline: "You're offline — viewing cached data. Changes will sync when reconnected."
  - On reconnection, the app refetches from Supabase and updates the view.

## Technical Wireframe (Markdown)

```
[ Install Prompt ]
|-----------------------------|
|  [ Install App ]            |
|-----------------------------|
|  [ App Icon, Name ]         |
|-----------------------------|

[ Offline Banner ]
|-----------------------------------------------|
|  ⚠️ You're offline — viewing cached data.      |
|-----------------------------------------------|
```

## Caching Strategy

| Resource                             | Strategy                                              | Storage                      |
| ------------------------------------ | ----------------------------------------------------- | ---------------------------- |
| Static assets (JS, CSS, HTML, icons) | Precache (Workbox)                                    | Cache API                    |
| Supabase API responses (reads)       | Stale-while-revalidate                                | IndexedDB via custom wrapper |
| Auth session                         | Supabase client manages                               | `localStorage`               |
| Mutations (writes)                   | Online-only; queue + retry on reconnect (optional V2) | —                            |

## Edge Cases

- Browser does not support PWA install — hide install button.
- Service worker update available — show "Update available" toast with a "Reload" button.
- Offline mutations — V1 blocks writes with a toast; V2 could add a write queue.
- Supabase session token expires while offline — on reconnect, `supabase.auth.getSession()` auto-refreshes.

## Adversarial Notes

- Prevent stale cache issues — service worker uses `skipWaiting` + `clientsClaim` with a versioned precache manifest.
- Handle offline errors gracefully — never show raw network errors; always show the offline banner.
- Do not cache sensitive data (e.g. admin-only views) when in guest mode.
