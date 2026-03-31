import { useVolunteers } from '../hooks'
import { MemberList } from '../components/MemberList'

export default function AdminMembersPage() {
  const { data: volunteers, isLoading, error } = useVolunteers()

  if (isLoading) return <p className="text-slate-500">Loading members…</p>
  if (error) return <p className="text-red-600">Failed to load members.</p>

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Members</h1>
      <MemberList volunteers={volunteers ?? []} />
    </div>
  )
}
