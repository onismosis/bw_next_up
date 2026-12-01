import React from 'react'
import ReactDOM from 'react-dom/client'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { AppProviders } from '@/app/providers'
import { queryClient, queryPersister } from '@/lib/queryClient'
import './index.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element not found')
ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      // Bump the buster whenever cached rows change shape so clients drop
      // stale snapshots (e.g. volunteers.vocal_part -> vocal_parts).
      persistOptions={{
        persister: queryPersister,
        maxAge: 1000 * 60 * 60 * 24,
        buster: '2026-11-28-membership',
        dehydrateOptions: {
          shouldDehydrateQuery: ({ queryKey, state }) =>
            state.status === 'success' &&
            (queryKey[0] === 'songs' || queryKey[0] === 'playlists') &&
            queryKey.length === 1,
        },
      }}
    >
      <AppProviders />
    </PersistQueryClientProvider>
  </React.StrictMode>,
)
