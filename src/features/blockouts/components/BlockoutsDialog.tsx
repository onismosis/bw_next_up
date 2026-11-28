import { Modal } from '@/shared/ui/Modal'
import { useMyBlockouts } from '../hooks'
import { BlockoutList } from './BlockoutList'

interface Props {
  volunteerId: number
  onClose: () => void
}

export function BlockoutsDialog({ volunteerId, onClose }: Props) {
  const { data: blockouts = [], isLoading } = useMyBlockouts(volunteerId)

  return (
    <Modal title="My Blockouts" onClose={onClose}>
      <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain p-4">
        <p className="text-sm text-warm-green-800">
          Blocked dates make you unavailable to be scheduled.
        </p>
        {isLoading ? (
          <p className="text-sm text-warm-green-800/70">Loading…</p>
        ) : (
          <BlockoutList blockouts={blockouts} volunteerId={volunteerId} showHeading={false} />
        )}
      </div>
    </Modal>
  )
}
