import { useAllBlockouts } from '../hooks'

export default function AdminBlockoutsPage() {
  const { data: blockouts = [], isLoading, isError } = useAllBlockouts()

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-warm-green-950">All Blockouts</h2>

      {isLoading && <p className="text-sm text-warm-green-800/70">Loading…</p>}

      {isError && <p className="text-sm text-burgundy-900">Could not load blockouts.</p>}

      {!isLoading && !isError && blockouts.length === 0 && (
        <p className="text-sm text-warm-green-800/70">No blockouts set.</p>
      )}

      <div className="space-y-2">
        {blockouts.map((b) => (
          <div
            key={b.id}
            className="flex items-start justify-between rounded-lg border border-warm-green-950/15 bg-white p-4"
          >
            <div>
              <p className="font-medium text-warm-green-950">
                {b.volunteers?.name ?? 'Unknown member'}
              </p>
              <p className="text-sm text-warm-green-800/70">
                {b.start_date}
                {b.end_date !== b.start_date ? ` → ${b.end_date}` : ''}
              </p>
              <p className="text-sm text-warm-green-800/70">{b.reason}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
