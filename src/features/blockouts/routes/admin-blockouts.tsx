import { AdminView } from '@/app/layouts/AdminView'
import { BlockoutCalendar } from '../components/BlockoutCalendar'
import { useAllBlockouts } from '../hooks'
import BlockoutsPage from './blockouts-page'

export default function AdminBlockoutsPage() {
  return (
    <AdminView
      title="Blockouts"
      mine={<BlockoutsPage showHeading={false} />}
      team={<TeamBlockouts />}
    />
  )
}

function TeamBlockouts() {
  const { data: blockouts = [], isLoading, isError } = useAllBlockouts()

  if (isLoading)
    return (
      <p role="status" className="text-sm text-warm-green-800/70">
        Loading…
      </p>
    )
  if (isError)
    return (
      <p role="alert" className="text-sm text-burgundy-900">
        Could not load blockouts.
      </p>
    )
  return <BlockoutCalendar blockouts={blockouts} />
}
