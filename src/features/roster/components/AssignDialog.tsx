import { useRef, useState } from 'react'
import { useVolunteers } from '@/features/members/hooks'
import { useBlockoutsOnDate } from '@/features/blockouts/hooks'
import { Modal } from '@/shared/ui/Modal'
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
  role: AssignmentRole
}

export function AssignDialog({ event, existingAssignments, onClose }: Props) {
  const [search, setSearch] = useState('')
  const [partFilter, setPartFilter] = useState<VocalPart | ''>('')
  const [instrFilter, setInstrFilter] = useState<Instrument | ''>('')
  const [selectedRole, setSelectedRole] = useState<AssignmentRole>('BGV')
  const [pendingVolunteer, setPendingVolunteer] = useState<PendingVolunteer | null>(null)

  const { data: volunteers = [] } = useVolunteers()
  const { data: dateAssignments = [] } = useAssignmentsByDate(event.date)
  const checking = useRef<AbortController | null>(null)
  const availability = useBlockoutsOnDate(event.date)
  const blockedIds = new Set(availability.data?.map((blockout) => blockout.volunteer_id))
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
    if (!v.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) return false
    if (partFilter && !volunteerVocalParts(v).includes(partFilter)) return false
    if (instrFilter && !v.instruments.includes(instrFilter)) return false
    return true
  })

  const handleAssign = async (volunteerId: number, volunteerName: string, selection: string) => {
    if (checking.current) return
    const check = new AbortController()
    checking.current = check
    const result = await availability.refetch({ cancelRefetch: false })
    if (check.signal.aborted) return
    checking.current = null
    if (!result.isSuccess) return

    const candidate = { id: volunteerId, name: volunteerName, selection, role: selectedRole }
    if (result.data.some((blockout) => blockout.volunteer_id === volunteerId)) {
      setPendingVolunteer(candidate)
    } else {
      doAssign(candidate)
    }
  }

  const doAssign = ({ id: volunteerId, selection, role }: PendingVolunteer) => {
    const isInstrumentalist = role === 'Instrumentalist'
    createAssignment.mutate(
      {
        event_id: event.id,
        volunteer_id: volunteerId,
        role,
        part: isInstrumentalist ? null : selection,
        instrument: isInstrumentalist ? selection : null,
      },
      { onSuccess: onClose },
    )
  }

  const cancelConflict = () => {
    setPendingVolunteer(null)
  }

  return (
    <Modal
      title={`Assign Volunteer — ${event.name}`}
      onClose={() => {
        checking.current?.abort()
        onClose()
      }}
      wide
    >
      <div className="space-y-2 border-b border-warm-green-950/10 px-4 py-3">
        <input
          type="search"
          aria-label="Search members"
          placeholder="Search members…"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
          }}
          className="min-h-11 w-full rounded-lg border border-warm-green-950/15 px-3 text-base"
        />
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter vocal parts"
            value={partFilter}
            onChange={(e) => {
              setPartFilter(e.target.value as VocalPart | '')
            }}
            className="min-h-11 min-w-0 rounded-lg border border-warm-green-950/15 px-2 text-base"
          >
            <option value="">All Parts</option>
            {VOCAL_PARTS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter instruments"
            value={instrFilter}
            onChange={(e) => {
              setInstrFilter(e.target.value as Instrument | '')
            }}
            className="min-h-11 min-w-0 rounded-lg border border-warm-green-950/15 px-2 text-base"
          >
            <option value="">All Instruments</option>
            {INSTRUMENTS.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </div>
        <fieldset className="flex flex-wrap gap-x-4">
          <legend className="sr-only">Assignment role</legend>
          {ASSIGNMENT_ROLES.map((r) => (
            <label key={r} className="flex min-h-11 items-center gap-1 text-sm text-warm-green-800">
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
        </fieldset>
      </div>

      <div className="min-h-0 overflow-y-auto overscroll-contain">
        {availability.isError && (
          <p role="alert" className="px-4 py-2 text-sm text-burgundy-900">
            Availability unavailable.{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => {
                void availability.refetch()
              }}
            >
              Retry availability
            </button>
          </p>
        )}
        {(availability.isPending || availability.isFetching || availability.isPaused) && (
          <p role="status" className="px-4 py-2 text-sm">
            Checking availability…
          </p>
        )}
        {createAssignment.isError && (
          <p role="alert" className="px-4 py-2 text-sm text-burgundy-900">
            Could not assign this member. Try again.
          </p>
        )}
        {filtered.length === 0 && <p className="px-4 py-3 text-sm">No matching members.</p>}
        <ul className="divide-y divide-warm-green-950/10">
          {filtered.map((v) => {
            const alreadyAssigned = assignedIds.has(v.id)
            return (
              <VolunteerRow
                key={`${String(v.id)}-${selectedRole}`}
                volunteer={v}
                conflict={blockedIds.has(v.id)}
                disabled={
                  !availability.isSuccess ||
                  availability.isFetching ||
                  availability.isPaused ||
                  createAssignment.isPending
                }
                role={selectedRole}
                alreadyAssigned={alreadyAssigned}
                scheduledSameDay={scheduledSameDay.has(v.id)}
                onAssign={(selection) => {
                  void handleAssign(v.id, v.name, selection)
                }}
              />
            )
          })}
        </ul>
      </div>

      {pendingVolunteer && (
        <Modal title="Confirm blockout override" onClose={cancelConflict}>
          <div className="space-y-4 p-4">
            <p className="text-sm text-warm-green-800">
              <strong>{pendingVolunteer.name}</strong> has a blockout on this date. Assign anyway?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={cancelConflict}
                className="min-h-11 rounded-lg border border-warm-green-950/15 px-4 text-sm text-warm-green-800"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  cancelConflict()
                  doAssign(pendingVolunteer)
                }}
                className="min-h-11 rounded-lg bg-burgundy-900 px-4 text-sm font-medium text-white hover:bg-burgundy-maroon"
              >
                Assign anyway
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  )
}

function VolunteerRow({
  volunteer,
  disabled,
  conflict,
  role,
  alreadyAssigned,
  scheduledSameDay,
  onAssign,
}: {
  volunteer: Volunteer
  disabled: boolean
  conflict: boolean
  role: AssignmentRole
  alreadyAssigned: boolean
  scheduledSameDay: boolean
  onAssign: (selection: string) => void
}) {
  const isInstrumentalist = role === 'Instrumentalist'
  const vocalParts = volunteerVocalParts(volunteer)
  const options = isInstrumentalist ? volunteer.instruments : vocalParts
  const [selection, setSelection] = useState(options[0] ?? '')

  return (
    <li
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${conflict ? 'bg-accent-ochre/15' : ''}`}
    >
      <div className="min-w-0 flex-[1_1_14rem] wrap-anywhere">
        <p className="font-medium text-warm-green-950">{volunteer.name}</p>
        <p className="text-sm text-warm-green-800">
          {[...vocalParts, ...volunteer.instruments].join(' · ')}
        </p>
        {conflict && <p className="text-sm font-medium text-burgundy-900">Blocked out</p>}
        {scheduledSameDay && <p className="text-sm text-cool-pine-800">Also scheduled today</p>}
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {options.length > 0 ? (
          <select
            aria-label={`${isInstrumentalist ? 'Instrument' : 'Part'} for ${volunteer.name}`}
            value={selection}
            onChange={(e) => {
              setSelection(e.target.value)
            }}
            className="min-h-11 max-w-full rounded-lg border border-warm-green-950/15 px-2 text-base"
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
        {alreadyAssigned ? (
          <span className="text-sm text-warm-green-800">Assigned</span>
        ) : (
          <button
            onClick={() => {
              onAssign(selection)
            }}
            disabled={disabled || selection === ''}
            className="min-h-11 rounded-lg bg-warm-green-600 px-3 text-sm font-medium text-white hover:bg-warm-green-800 disabled:opacity-40"
          >
            Assign
          </button>
        )}
      </div>
    </li>
  )
}
