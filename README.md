# BW Next Up

This is a WIP roster builder that is firstly to serve the Builders Church Worship team and replace the paid solution previously used (\*cough s\*\*vice app).

Built using nextJs, react and ts with a supabase postgres DB.

## Data freshness and offline access

The service worker caches the app shell, not Supabase API responses. TanStack Query
owns API caching and persists previously loaded data in IndexedDB for offline access.
This lets refetches after saving a song or roster assignment read fresh server data.
Assignment changes also invalidate the member schedule and scheduling tally.

After deploying a service-worker change, existing installations must accept the
**Update available → Reload** prompt once to activate the new worker. Subsequent
saves should update the page without a manual refresh.
