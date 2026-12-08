import { EventStartEditor } from './EventStartEditor'
import { Rehearsals } from './Rehearsals'
import { localDateKey } from '@/shared/date'
import { AssignmentResponseControls } from './AssignmentResponseControls'
import { useEffect, useState } from 'react'
import type { Event } from '../api'
import {
  useAssignments,
  useAssignmentRealtime,
  useDeleteAssignment,
  useDeleteEvent,
} from '../hooks'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'
import { AssignDialog } from './AssignDialog'
import { EventMusicDialog } from './EventMusicDialog'

const eventActionClassName =
  'block min-h-11 w-full rounded-lg border border-warm-green-600/40 bg-white px-3 py-2 text-sm font-medium text-warm-green-800 hover:bg-warm-green-cream active:bg-warm-green-cream aria-expanded:border-warm-green-600 aria-expanded:bg-warm-green-cream'

interface Props {
  selfVolunteerId?: number
  event: Event
  onClose: () => void
}

export function EventDetailPanel({ event, onClose, selfVolunteerId }: Props) {
  const [editingStart, setEditingStart] = useState(false)
  const [showRehearsals, setShowRehearsals] = useState(false)
  const [assigning, setAssigning] = useState(false)
  const [managingMusic, setManagingMusic] = useState(false)
  const { data: assignments = [], isLoading } = useAssignments(event.id)
  const deleteAssignment = useDeleteAssignment(event.id)
  const deleteEvent = useDeleteEvent()
  useAssignmentRealtime(event.id)

  useEffect(() => {
    if (assigning || managingMusic) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [assigning, managingMusic, onClose])

  return (
    <div className="fixed inset-0 z-40 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md border-l border-warm-green-950/15 bg-white shadow-xl flex flex-col"
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        <div className="flex items-center justify-between border-b border-warm-green-950/15 px-4 py-3">
          <div>
            <h2 className="font-semibold text-warm-green-950">{event.name}</h2>
            <p className="text-sm text-warm-green-800/70">
              {event.date}
              {event.time ? ` · ${event.time}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (
                  !window.confirm(
                    `Delete "${event.name}" on ${event.date}? Assignments for this event will also be removed.`,
                  )
                ) {
                  return
                }
                deleteEvent.mutate(event.id, {
                  onSuccess: () => {
                    onClose()
                  },
                })
              }}
              disabled={deleteEvent.isPending}
              className="text-xs text-burgundy-900/80 hover:text-burgundy-900 disabled:opacity-40"
            >
              Delete Event
            </button>
            <button onClick={onClose} className="text-warm-green-800/50 hover:text-warm-green-800">
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <button
            type="button"
            className={eventActionClassName}
            aria-expanded={editingStart}
            onClick={() => {
              setEditingStart(!editingStart)
            }}
          >
            Edit event time
          </button>
          {editingStart && <EventStartEditor event={event} onSaved={onClose} />}
          <button
            type="button"
            className={eventActionClassName}
            aria-expanded={showRehearsals}
            onClick={() => {
              setShowRehearsals(!showRehearsals)
            }}
          >
            Manage rehearsals
          </button>
          {showRehearsals && <Rehearsals key={event.id} eventId={event.id} />}
          {isLoading && <p className="text-sm text-warm-green-800/70">Loading…</p>}
          {!isLoading && assignments.length === 0 && (
            <p className="text-sm text-warm-green-800/70">No volunteers assigned yet.</p>
          )}
          {assignments.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warm-green-950/10 bg-warm-green-cream px-3 py-2"
            >
              <div>
                <p className="text-sm font-medium text-warm-green-950">{a.volunteers.name}</p>
                <p className="text-xs text-warm-green-800/70">
                  <span>{a.role}</span>
                  {a.part ? <span> · {a.part}</span> : null}
                  {a.instrument ? <span> · {a.instrument}</span> : null}
                </p>
                {a.status === 'declined' && a.response_reason && (
                  <p className="mt-0.5 text-xs italic text-burgundy-900">“{a.response_reason}”</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <AssignmentStatusBadge status={a.status} />
                <button
                  onClick={() => {
                    if (!window.confirm(`Remove ${a.volunteers.name} from ${event.name}?`)) {
                      return
                    }
                    deleteAssignment.mutate(a.id)
                  }}
                  disabled={deleteAssignment.isPending}
                  className="text-xs text-burgundy-900/80 hover:text-burgundy-900 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
              {a.volunteer_id === selfVolunteerId && event.date >= localDateKey() && (
                <div className="basis-full">
                  <AssignmentResponseControls
                    assignmentId={a.id}
                    eventId={event.id}
                    status={a.status}
                    inlineFeedback
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-warm-green-950/15 p-4 space-y-2">
          <button
            onClick={() => {
              setAssigning(true)
            }}
            className="w-full rounded-lg bg-warm-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-warm-green-800"
          >
            + Assign Volunteer
          </button>
          <button
            onClick={() => {
              setManagingMusic(true)
            }}
            className="w-full rounded-lg border border-warm-green-950/15 px-4 py-2 text-sm font-medium text-warm-green-800 hover:bg-warm-green-cream"
          >
            🎵 Songs &amp; Playlists
          </button>
        </div>
      </div>

      {assigning && (
        <AssignDialog
          event={event}
          existingAssignments={assignments}
          onClose={() => {
            setAssigning(false)
          }}
        />
      )}

      {managingMusic && (
        <EventMusicDialog
          event={event}
          onClose={() => {
            setManagingMusic(false)
          }}
        />
      )}
    </div>
  )
}
