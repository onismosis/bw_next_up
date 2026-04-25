import { MutationCache, QueryClient } from '@tanstack/react-query'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'

const idbStorage = {
  getItem: (key: string) => get<string>(key),
  setItem: (key: string, value: string) => set(key, value),
  removeItem: (key: string) => del(key),
}

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error) => {
      const fallback = 'Something went wrong. Please try again.'
      const message = error instanceof Error && error.message.length > 0 ? error.message : fallback

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('app:mutation-error', { detail: { message } }))
      }
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 60,
      retry: (failureCount, error) => {
        const status =
          typeof error === 'object' && 'status' in error && typeof error.status === 'number'
            ? error.status
            : undefined
        if (status === 401 || status === 403) return false
        return failureCount < 2
      },
    },
    mutations: {
      retry: 0,
    },
  },
})

export const queryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  throttleTime: 1000,
})
