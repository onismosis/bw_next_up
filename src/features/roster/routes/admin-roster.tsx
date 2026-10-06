import { CalendarView } from '../components/CalendarView'

export default function AdminRosterPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-warm-green-950">Roster</h1>
      <CalendarView />
    </div>
  )
}
