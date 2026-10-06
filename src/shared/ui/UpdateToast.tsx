import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdateToast() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl border border-warm-green-950/15 bg-white px-4 py-3 shadow-lg">
      <p className="text-sm text-warm-green-800">Update available</p>
      <button
        onClick={() => void updateServiceWorker(true)}
        className="rounded-lg bg-warm-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-warm-green-800"
      >
        Reload
      </button>
    </div>
  )
}
