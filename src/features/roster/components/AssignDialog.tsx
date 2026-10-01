import { useEffect, useState } from 'react'
import { useVolunteers } from '@/features/members/hooks'
import { useMyBlockouts } from '@/features/blockouts/hooks'
import { isConflict } from '@/features/blockouts/utils'
import { ASSIGNMENT_ROLES, INSTRUMENTS, VOCAL_PARTS } from '@/constants'
import type { AssignmentRole, Instrument, VocalPart } from '@/constants'
import type { Volunteer } from '@/features/members/api'
import type { Event, AssignmentWithVolunteer } from '../api'

import { useCreateAssignment } from '../hooks'

interface Props {
  event: Event
  existingAssignments: AssignmentWithVolunteer[]
  onClose: () => void
}

export function AssignDialog({ event, existingAssignments, onClose }: Props) {
  const [partFilter, setPartFilter] = useState<VocalPart | ''>('')
  const [instrFilter, setInstrFilter] = useState<Instrument | ''>('')
  const [selectedRole, setSelectedRole] = useState<AssignmentRole>('BGV')
  const [pendingVolunteer, setPendingVolunteer] = useState<{ id: number; name: string } | null>(
    null,
  )
  const [confirmConflict, setConfirmConflict] = useState(false)

  const { data: volunteers = [] } = useVolunteers()
  const createAssignment = useCreateAssignment()

  const assignedIds = new Set(
    existingAssignments.filter((a) => a.role === selectedRole).map((a) => a.volunteer_id),
  )

  const filtered = volunteers.filter((v) => {
    if (partFilter && v.vocal_part !== partFilter) return false
    if (instrFilter && !v.instruments.includes(instrFilter)) return false
    return true
  })

  const handleAssign = (volunteerId: number, volunteerName: string, hasConflict: boolean) => {
    if (hasConflict) {
      setPendingVolunteer({ id: volunteerId, name: volunteerName })
      setConfirmConflict(true)
      return
    }
    doAssign(volunteerId)
  }

  const doAssign = (volunteerId: number) => {
    createAssignment.mutate(
      { event_id: event.id, volunteer_id: volunteerId, role: selectedRole },
      { onSuccess: onClose },
    )
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return

      if (confirmConflict) {
        setConfirmConflict(false)
        setPendingVolunteer(null)
        return
      }

      onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [confirmConflict, onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Assign Volunteer — {event.name}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            ✕
          </button>
        </div>

        <div className="flex gap-4 border-b border-slate-100 px-4 py-3">
          <select
            value={partFilter}
            onChange={(e) => {
              setPartFilter(e.target.value as VocalPart | '')
            }}
            className="rounded-md border border-slate-200 px-2 py-1 text-sm"
          >
            <option value="">All Parts</option>
            {VOCAL_PARTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={instrFilter}
            onChange={(e) => {
              setInstrFilter(e.target.value as Instrument | '')
            }}
            className="rounded-md border border-slate-200 px-2 py-1 text-sm"
          >
            <option value="">All Instruments</option>
            {INSTRUMENTS.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>

          <div className="flex gap-2 ml-auto">
            {ASSIGNMENT_ROLES.map((r) => (
              <label key={r} className="flex items-center gap-1 text-sm text-slate-700">
                <input
                  type="radio"
                  name="role"
                  value={r}
                  checked={selectedRole === r}
                  onChange={() => {
                    setSelectedRole(r)
                  }}
                />
                {r}
              </label>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left">Name</th>
                <th className="px-4 py-2 text-left">Part</th>
                <th className="px-4 py-2 text-left">Instruments</th>
                <th className="px-4 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => {
                const alreadyAssigned = assignedIds.has(v.id)
                return (
                  <VolunteerRow
                    key={v.id}
                    volunteer={v}
                    eventDate={event.date}
                    alreadyAssigned={alreadyAssigned}
                    onAssign={(hasConflict) => {
                      handleAssign(v.id, v.name, hasConflict)
                    }}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {confirmConflict && pendingVolunteer && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/50"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmConflict(false)
              setPendingVolunteer(null)
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl space-y-4"
          >
            <p className="text-sm text-slate-700">
              <strong>{pendingVolunteer.name}</strong> has a blockout on this date. Assign anyway?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setConfirmConflict(false)
                  setPendingVolunteer(null)
                }}
                className="rounded-md border border-slate-200 px-4 py-2 text-sm text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirmConflict(false)
                  doAssign(pendingVolunteer.id)
                }}
                className="rounded-md bg-orange-500 px-4 py-2 text-sm font-medium text-white hover:bg-orange-600"
              >
                Assign anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function VolunteerRow({
  volunteer,
  eventDate,
  alreadyAssigned,
  onAssign,
}: {
  volunteer: Volunteer
  eventDate: string
  alreadyAssigned: boolean
  onAssign: (hasConflict: boolean) => void
}) {
  const { data: blockouts = [], isPending, isError, refetch } = useMyBlockouts(volunteer.id)
  const conflict = isConflict(blockouts, eventDate)

  return (
    <tr className={`border-t border-slate-100 ${conflict ? 'bg-orange-50' : ''}`}>
      <td className="px-4 py-2">
        <span className={conflict ? 'text-orange-700' : 'text-slate-900'}>
          {volunteer.name} {conflict ? '⚠️' : ''}
        </span>
      </td>
      <td className="px-4 py-2 text-slate-500">{volunteer.vocal_part ?? '—'}</td>
      <td className="px-4 py-2 text-slate-500">
        {volunteer.instruments.length > 0 ? volunteer.instruments.join(', ') : '—'}
      </td>
      <td className="px-4 py-2 text-right">
        {alreadyAssigned ? (
          <span className="text-xs text-slate-400">Assigned</span>
        ) : isPending ? (
          <span className="text-xs text-slate-500">Checking availability...</span>
        ) : isError ? (
          <div className="text-xs text-red-600">
            <p>Availability unavailable</p>
            <button
              onClick={() => {
                void refetch()
              }}
              className="underline"
            >
              Retry availability
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              onAssign(conflict)
            }}
            className="rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Assign
          </button>
        )}
      </td>
    </tr>
  )
}
