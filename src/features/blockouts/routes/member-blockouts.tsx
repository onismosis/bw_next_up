import { useSession } from '@/features/auth/hooks'
import { BlockoutList } from '../components/BlockoutList'
import { useMyBlockouts } from '../hooks'

export default function MemberBlockoutsPage() {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: blockouts = [], isLoading } = useMyBlockouts(volunteerId)

  if (session.status === 'loading') return null
  if (session.status === 'guest') return <p className="text-warm-green-800/70">Not signed in.</p>
  if (isLoading) return <p className="text-warm-green-800/70">Loading…</p>

  return <BlockoutList blockouts={blockouts} volunteerId={volunteerId} />
}
