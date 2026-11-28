import { BlockoutCalendar } from '../components/BlockoutCalendar'
import { useAllBlockouts } from '../hooks'

export default function AdminBlockoutsPage() {
  const { data: blockouts = [], isLoading, isError } = useAllBlockouts()

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-warm-green-950">All Blockouts</h2>

      {isLoading && <p className="text-sm text-warm-green-800/70">Loading…</p>}

      {isError && <p className="text-sm text-burgundy-900">Could not load blockouts.</p>}

      {!isLoading && !isError && <BlockoutCalendar blockouts={blockouts} />}
    </div>
  )
}
