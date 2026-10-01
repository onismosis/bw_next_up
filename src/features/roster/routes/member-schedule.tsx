import { useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import type { AssignmentStatus } from '../api'
import { useMyAssignments, useRespondToAssignment } from '../hooks'
import type { MyAssignment } from '../hooks'
import { AssignmentStatusBadge } from '../components/AssignmentStatusBadge'

function ScheduleCard({ assignment }: { assignment: MyAssignment }) {
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const respond = useRespondToAssignment(assignment.events?.id ?? 0)

  const respondWith = (status: AssignmentStatus, withReason?: string) => {
    respond.mutate(
      { id: assignment.id, status, reason: withReason },
      {
        onSuccess: () => {
          setDeclining(false)
          setReason('')
        },
      },
    )
  }

  return (
    <div
      className="rounded-lg border border-slate-200 bg-white p-4"
      data-assignment-id={assignment.id}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium text-slate-900">{assignment.events?.name ?? 'Unknown event'}</p>
          <p className="text-sm text-slate-500">
            {assignment.events?.date} · {assignment.role}
          </p>
          {assignment.status === 'declined' && assignment.response_reason && (
            <p className="mt-0.5 text-xs italic text-red-500">“{assignment.response_reason}”</p>
          )}
        </div>
        <AssignmentStatusBadge status={assignment.status} />
      </div>

      {assignment.status === 'pending' && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <button
              onClick={() => {
                respondWith('accepted')
              }}
              disabled={respond.isPending}
              className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              Accepted
            </button>
            <button
              onClick={() => {
                setDeclining(true)
              }}
              disabled={respond.isPending}
              className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              Decline
            </button>
          </div>
          {declining && (
            <div className="space-y-2">
              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value)
                }}
                rows={2}
                placeholder="Reason for declining (optional)"
                aria-label="Reason for declining"
                className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setDeclining(false)
                    setReason('')
                  }}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    respondWith('declined', reason.trim() || undefined)
                  }}
                  disabled={respond.isPending}
                  className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Send decline
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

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
        {assignments.map((a) => (
          <ScheduleCard key={a.id} assignment={a} />
        ))}
      </div>
    </div>
  )
}
