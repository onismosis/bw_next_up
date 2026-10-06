import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus'

export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-accent-gold px-4 py-2 text-center text-sm font-medium text-white">
      ⚠️ You're offline — viewing cached data. Changes will sync when reconnected.
    </div>
  )
}
