import { useEffect, useState } from 'react'

interface MutationErrorEventDetail {
  message: string
}

export function ErrorToast() {
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let timeoutId: number | undefined

    const handleMutationError = (event: Event) => {
      const customEvent = event as CustomEvent<MutationErrorEventDetail>
      const nextMessage = customEvent.detail.message
      if (!nextMessage) return

      setMessage(nextMessage)
      if (timeoutId) {
        window.clearTimeout(timeoutId)
      }
      timeoutId = window.setTimeout(() => {
        setMessage(null)
      }, 5000)
    }

    window.addEventListener('app:mutation-error', handleMutationError)
    return () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId)
      }
      window.removeEventListener('app:mutation-error', handleMutationError)
    }
  }, [])

  if (!message) return null

  return (
    <div className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl border border-burgundy-900/30 bg-white px-4 py-1 shadow-lg">
      <div className="flex items-center justify-between gap-3">
        <p role="alert" className="min-w-0 wrap-anywhere py-2 text-sm text-burgundy-900">
          {message}
        </p>
        <button
          onClick={() => {
            setMessage(null)
          }}
          className="min-h-11 shrink-0 text-sm font-medium text-burgundy-900 hover:text-burgundy-900"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
