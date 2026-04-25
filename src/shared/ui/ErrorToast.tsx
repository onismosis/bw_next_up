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
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto w-full max-w-md rounded-xl border border-red-200 bg-red-50 px-4 py-3 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-red-700">{message}</p>
        <button
          onClick={() => {
            setMessage(null)
          }}
          className="text-xs font-medium text-red-700 hover:text-red-900"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}
