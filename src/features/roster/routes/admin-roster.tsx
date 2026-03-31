import { CalendarView } from '../components/CalendarView'

export default function AdminRosterPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Roster</h1>
      <CalendarView />
    </div>
  )
}
