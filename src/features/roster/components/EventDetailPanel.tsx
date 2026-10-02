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

interface Props {
  event: Event
  onClose: () => void
}

export function EventDetailPanel({ event, onClose }: Props) {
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
        className="w-full max-w-md border-l border-slate-200 bg-white shadow-xl flex flex-col"
        onClick={(e) => {
          e.stopPropagation()
        }}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="font-semibold text-slate-900">{event.name}</h2>
            <p className="text-sm text-slate-500">{event.date}</p>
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
              className="text-xs text-red-400 hover:text-red-600 disabled:opacity-40"
            >
              Delete Event
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {isLoading && <p className="text-sm text-slate-500">Loading…</p>}
          {!isLoading && assignments.length === 0 && (
            <p className="text-sm text-slate-500">No volunteers assigned yet.</p>
          )}
          {assignments.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">{a.volunteers.name}</p>
                <p className="text-xs text-slate-500">{a.role}</p>
                {a.status === 'declined' && a.response_reason && (
                  <p className="mt-0.5 text-xs italic text-red-500">“{a.response_reason}”</p>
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
                  className="text-xs text-red-400 hover:text-red-600 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200 p-4 space-y-2">
          <button
            onClick={() => {
              setAssigning(true)
            }}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + Assign Volunteer
          </button>
          <button
            onClick={() => {
              setManagingMusic(true)
            }}
            className="w-full rounded-md border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
