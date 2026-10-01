import { describe, expect, it, vi } from 'vitest'
import { VitePWA } from 'vite-plugin-pwa'
import '../../vite.config'

vi.mock('vite-plugin-pwa', () => ({ VitePWA: vi.fn(() => []) }))

describe('PWA data freshness', () => {
  it('does not serve Supabase reads from a second, stale service-worker cache', () => {
    const options = vi.mocked(VitePWA).mock.calls[0]?.[0]
    expect(options).toBeDefined()

    for (const route of options?.workbox?.runtimeCaching ?? []) {
      // TanStack Query already persists data for offline access. A second cache can
      // overwrite fresh mutation results when an invalidated query refetches.
      if (route.urlPattern instanceof RegExp) {
        for (const table of ['songs', 'song_links', 'events', 'assignments', 'volunteers']) {
          if (route.urlPattern.test(`https://example.supabase.co/rest/v1/${table}?select=*`)) {
            expect(route.handler).toBe('NetworkOnly')
          }
        }
      } else {
        expect(route.handler).toBe('NetworkOnly')
      }
    }
  })
})
