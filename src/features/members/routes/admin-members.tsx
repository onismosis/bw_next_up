import { useVolunteers } from '../hooks'
import { MemberList } from '../components/MemberList'

export default function AdminMembersPage() {
  const { data: volunteers, isLoading, error } = useVolunteers()

  if (isLoading) return <p className="text-warm-green-800/70">Loading members…</p>
  if (error) return <p className="text-burgundy-900">Failed to load members.</p>

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-warm-green-950">Members</h1>
      <MemberList volunteers={volunteers ?? []} />
    </div>
  )
}
