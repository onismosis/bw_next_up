import { useEffect, useState } from 'react'
import { useVolunteers } from '@/features/members/hooks'
import { useMyBlockouts } from '@/features/blockouts/hooks'
import { isConflict } from '@/features/blockouts/utils'
import { ASSIGNMENT_ROLES, INSTRUMENTS, VOCAL_PARTS } from '@/constants'
import type { AssignmentRole, Instrument, VocalPart } from '@/constants'
import type { Volunteer } from '@/features/members/api'
import { volunteerVocalParts } from '@/features/members/api'
import type { Event, AssignmentWithVolunteer } from '../api'

import { useAssignmentsByDate, useCreateAssignment } from '../hooks'

interface Props {
  event: Event
  existingAssignments: AssignmentWithVolunteer[]
  onClose: () => void
}

interface PendingVolunteer {
  id: number
  name: string
  selection: string
}

export function AssignDialog({ event, existingAssignments, onClose }: Props) {
  const [partFilter, setPartFilter] = useState<VocalPart | ''>('')
  const [instrFilter, setInstrFilter] = useState<Instrument | ''>('')
  const [selectedRole, setSelectedRole] = useState<AssignmentRole>('BGV')
  const [pendingVolunteer, setPendingVolunteer] = useState<PendingVolunteer | null>(null)
  const [confirmConflict, setConfirmConflict] = useState(false)

  const { data: volunteers = [] } = useVolunteers()
  const { data: dateAssignments = [] } = useAssignmentsByDate(event.date)
  const createAssignment = useCreateAssignment()

  const assignedIds = new Set(
    existingAssignments.filter((a) => a.role === selectedRole).map((a) => a.volunteer_id),
  )

  // Members already scheduled for a different event on the same day are flagged
  // so admins can decide whether to reuse or avoid them.
  const scheduledSameDay = new Set(
    dateAssignments.filter((a) => a.event_id !== event.id).map((a) => a.volunteer_id),
  )

  const filtered = volunteers.filter((v) => {
    if (partFilter && !volunteerVocalParts(v).includes(partFilter)) return false
    if (instrFilter && !v.instruments.includes(instrFilter)) return false
    return true
  })

  const handleAssign = (
    volunteerId: number,
    volunteerName: string,
    selection: string,
    hasConflict: boolean,
  ) => {
    if (hasConflict) {
      setPendingVolunteer({ id: volunteerId, name: volunteerName, selection })
      setConfirmConflict(true)
      return
    }
    doAssign(volunteerId, selection)
  }

  const doAssign = (volunteerId: number, selection: string) => {
    const isInstrumentalist = selectedRole === 'Instrumentalist'
    createAssignment.mutate(
      {
        event_id: event.id,
        volunteer_id: volunteerId,
        role: selectedRole,
        part: isInstrumentalist ? null : selection,
        instrument: isInstrumentalist ? selection : null,
      },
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
        className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-warm-green-950/15 px-4 py-3">
          <h2 className="font-semibold text-warm-green-950">Assign Volunteer — {event.name}</h2>
          <button onClick={onClose} className="text-warm-green-800/50 hover:text-warm-green-800">
            ✕
          </button>
        </div>

        <div className="flex gap-4 border-b border-warm-green-950/10 px-4 py-3">
          <select
            value={partFilter}
            onChange={(e) => {
              setPartFilter(e.target.value as VocalPart | '')
            }}
            className="rounded-lg border border-warm-green-950/15 px-2 py-1 text-sm"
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
            className="rounded-lg border border-warm-green-950/15 px-2 py-1 text-sm"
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
              <label key={r} className="flex items-center gap-1 text-sm text-warm-green-800">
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
            <thead className="bg-warm-green-cream text-xs text-warm-green-800/70">
              <tr>
                <th className="px-4 py-2 text-left">Name</th>
                <th className="px-4 py-2 text-left">Part</th>
                <th className="px-4 py-2 text-left">Instruments</th>
                <th className="px-4 py-2 text-left">
                  {selectedRole === 'Instrumentalist' ? 'Instrument' : 'Scheduled Part'}
                </th>
                <th className="px-4 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((v) => {
                const alreadyAssigned = assignedIds.has(v.id)
                return (
                  <VolunteerRow
                    key={`${String(v.id)}-${selectedRole}`}
                    volunteer={v}
                    eventDate={event.date}
                    role={selectedRole}
                    alreadyAssigned={alreadyAssigned}
                    scheduledSameDay={scheduledSameDay.has(v.id)}
                    onAssign={(selection, hasConflict) => {
                      handleAssign(v.id, v.name, selection, hasConflict)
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
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <p className="text-sm text-warm-green-800">
              <strong>{pendingVolunteer.name}</strong> has a blockout on this date. Assign anyway?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setConfirmConflict(false)
                  setPendingVolunteer(null)
                }}
                className="rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm text-warm-green-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirmConflict(false)
                  doAssign(pendingVolunteer.id, pendingVolunteer.selection)
                }}
                className="rounded-lg bg-accent-ochre px-4 py-2 text-sm font-medium text-white hover:bg-accent-ochre"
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
  role,
  alreadyAssigned,
  scheduledSameDay,
  onAssign,
}: {
  volunteer: Volunteer
  eventDate: string
  role: AssignmentRole
  alreadyAssigned: boolean
  scheduledSameDay: boolean
  onAssign: (selection: string, hasConflict: boolean) => void
}) {
  const { data: blockouts = [], isPending, isError, refetch } = useMyBlockouts(volunteer.id)
  const conflict = isConflict(blockouts, eventDate)

  const isInstrumentalist = role === 'Instrumentalist'
  const vocalParts = volunteerVocalParts(volunteer)
  const options = isInstrumentalist ? volunteer.instruments : vocalParts
  const [selection, setSelection] = useState(options[0] ?? '')

  return (
    <tr className={`border-t border-warm-green-950/10 ${conflict ? 'bg-accent-ochre/15' : ''}`}>
      <td className="px-4 py-2">
        <span className={conflict ? 'text-accent-ochre' : 'text-warm-green-950'}>
          {volunteer.name}
          {conflict && (
            <span
              role="img"
              aria-label="This member has blocked out this day"
              title="This member has blocked out this day"
              className="ml-1 cursor-help"
            >
              ⚠️
            </span>
          )}
        </span>
        {scheduledSameDay && (
          <span className="ml-2 rounded-full bg-cool-teal/20 px-2 py-0.5 text-[10px] font-medium text-cool-pine-800">
            Also scheduled today
          </span>
        )}
      </td>
      <td className="px-4 py-2 text-warm-green-800/70">
        {vocalParts.length > 0 ? vocalParts.join(', ') : '—'}
      </td>
      <td className="px-4 py-2 text-warm-green-800/70">
        {volunteer.instruments.length > 0 ? volunteer.instruments.join(', ') : '—'}
      </td>
      <td className="px-4 py-2">
        {options.length > 0 ? (
          <select
            aria-label={`${isInstrumentalist ? 'Instrument' : 'Part'} for ${volunteer.name}`}
            value={selection}
            onChange={(e) => {
              setSelection(e.target.value)
            }}
            className="rounded-lg border border-warm-green-950/15 px-2 py-1 text-xs"
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs text-warm-green-800/50">
            {isInstrumentalist ? 'No instruments' : 'No parts'}
          </span>
        )}
      </td>
      <td className="px-4 py-2 text-right">
        {alreadyAssigned ? (
          <span className="text-xs text-warm-green-800/50">Assigned</span>
        ) : isPending ? (
          <span className="text-xs text-warm-green-800/70">Checking availability...</span>
        ) : isError ? (
          <div className="text-xs text-burgundy-900">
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
              onAssign(selection, conflict)
            }}
            disabled={selection === ''}
            className="rounded bg-warm-green-600 px-2 py-1 text-xs font-medium text-white hover:bg-warm-green-800 disabled:opacity-40"
          >
            Assign
          </button>
        )}
      </td>
    </tr>
  )
}
