import { useEffect } from 'react'
import { useMyBlockouts } from '../hooks'
import { BlockoutList } from './BlockoutList'

interface Props {
  volunteerId: number
  onClose: () => void
}

export function BlockoutsDialog({ volunteerId, onClose }: Props) {
  const { data: blockouts = [], isLoading } = useMyBlockouts(volunteerId)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-warm-green-950">My Blockouts</h2>
            <p className="text-sm text-warm-green-800/70">
              Blocked dates make you unavailable to be scheduled.
            </p>
          </div>
          <button onClick={onClose} className="text-warm-green-800/50 hover:text-warm-green-800">
            ✕
          </button>
        </div>

        {isLoading ? (
          <p className="text-sm text-warm-green-800/70">Loading…</p>
        ) : (
          <BlockoutList blockouts={blockouts} volunteerId={volunteerId} showHeading={false} />
        )}
      </div>
    </div>
  )
}
