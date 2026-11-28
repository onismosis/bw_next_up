import { useEffect, useState } from 'react'
import { TOAST_EVENT } from './toast'

export function SuccessToast() {
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let timeoutId: number | undefined

    const handleToast = (event: Event) => {
      const nextMessage = (event as CustomEvent<{ message: string }>).detail.message
      if (!nextMessage) return

      setMessage(nextMessage)
      if (timeoutId) {
        window.clearTimeout(timeoutId)
      }
      timeoutId = window.setTimeout(() => {
        setMessage(null)
      }, 5000)
    }

    window.addEventListener(TOAST_EVENT, handleToast)
    return () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId)
      }
      window.removeEventListener(TOAST_EVENT, handleToast)
    }
  }, [])

  if (!message) return null

  return (
    <div className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl border border-cool-pine-800/30 bg-white px-4 py-1 shadow-lg">
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="min-w-0 wrap-anywhere py-2 text-sm text-cool-pine-950">
          {message}
        </p>
        <button
          onClick={() => {
            setMessage(null)
          }}
          className="min-h-11 shrink-0 text-sm font-medium text-cool-pine-950"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
