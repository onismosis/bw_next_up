import { useSession } from '@/features/auth/hooks'
import { useMyAssignments } from '../hooks'

export default function MemberSchedulePage() {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: assignments = [], isLoading } = useMyAssignments(volunteerId)

  if (session.status === 'loading') return null
  if (session.status === 'guest') return <p className="text-slate-500">Not signed in.</p>

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">My Schedule</h1>
      {isLoading && <p className="text-slate-500">Loading…</p>}
      {!isLoading && assignments.length === 0 && (
        <p className="text-sm text-slate-500">No upcoming assignments.</p>
      )}
      <div className="space-y-2">
        {assignments
          .filter((a) => a.events && a.events.date >= new Date().toISOString().slice(0, 10))
          .map((a) => (
            <div key={a.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="font-medium text-slate-900">{a.events?.name ?? 'Unknown event'}</p>
              <p className="text-sm text-slate-500">
                {a.events?.date} · {a.role}
              </p>
            </div>
          ))}
      </div>
    </div>
  )
}
