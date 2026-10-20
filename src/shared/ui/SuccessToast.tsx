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
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto w-full max-w-md rounded-2xl border border-cool-pine-800/30 bg-cool-pine-800/10 px-4 py-3 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-cool-pine-950">{message}</p>
        <button
          onClick={() => {
            setMessage(null)
          }}
          className="text-xs font-medium text-cool-pine-950"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
