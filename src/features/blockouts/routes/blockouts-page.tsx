import { useSession } from '@/features/auth/hooks'
import { BlockoutList } from '../components/BlockoutList'
import { useMyBlockouts } from '../hooks'

export default function BlockoutsPage({ showHeading = true }: { showHeading?: boolean }) {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const { data: blockouts, isLoading, isError } = useMyBlockouts(volunteerId)

  if (session.status === 'loading') return null
  if (session.status === 'guest') return <p className="text-warm-green-800/70">Not signed in.</p>
  if (isLoading) return <p className="text-warm-green-800/70">Loading…</p>

  return (
    <>
      {isError && (
        <p role="alert" className="text-sm text-burgundy-900">
          {blockouts
            ? 'Could not refresh blockouts. Showing saved results.'
            : 'Could not load blockouts.'}
        </p>
      )}
      {(blockouts !== undefined || !isError) && (
        <BlockoutList
          blockouts={blockouts ?? []}
          volunteerId={volunteerId}
          showHeading={showHeading}
        />
      )}
    </>
  )
}
