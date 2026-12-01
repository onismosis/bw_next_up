import { useVolunteers } from '../hooks'
import { MembershipRequests } from '../components/MembershipRequests'
import { MemberList } from '../components/MemberList'

export default function AdminMembersPage() {
  const { data: volunteers, isLoading, error } = useVolunteers()

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-warm-green-950">Members</h1>
      <MembershipRequests />
      {isLoading && <p className="text-warm-green-800/70">Loading members…</p>}
      {error && (
        <p role="alert" className="text-burgundy-900">
          Failed to load members.
        </p>
      )}
      {!isLoading && !error && <MemberList volunteers={volunteers ?? []} />}
    </div>
  )
}
