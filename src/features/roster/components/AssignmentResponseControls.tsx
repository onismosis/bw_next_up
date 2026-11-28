import { useState } from 'react'
import type { AssignmentStatus } from '../api'
import { useRespondToAssignment } from '../hooks'
import { showToast } from '@/shared/ui/toast'

const LABELS: Record<AssignmentStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
}

interface Props {
  assignmentId: number
  eventId: number
  status: AssignmentStatus
  /** Smaller spacing/type for the calendar hover card. */
  compact?: boolean
  inlineFeedback?: boolean
  onResponded?: (message: string) => void
}

/**
 * Accept / decline / re-answer an assignment. A first response is one click; a
 * change to an existing response shows an inline confirm. Shared by the list
 * card, the event readout, and the calendar hover card so all write one path.
 */
export function AssignmentResponseControls({
  assignmentId,
  eventId,
  status,
  compact = false,
  inlineFeedback = false,
  onResponded,
}: Props) {
  const [declining, setDeclining] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [target, setTarget] = useState<AssignmentStatus | null>(null)
  const [feedback, setFeedback] = useState('')
  const [reason, setReason] = useState('')
  const respond = useRespondToAssignment(eventId)

  const reset = () => {
    setDeclining(false)
    setChoosing(false)
    setTarget(null)
    setReason('')
  }

  const submit = (next: AssignmentStatus, withReason?: string) => {
    setFeedback('')
    respond.mutate(
      { id: assignmentId, status: next, reason: withReason },
      {
        onSuccess: () => {
          const message =
            next === 'accepted' ? 'Assignment accepted.' : 'Response recorded as declined.'
          if (onResponded) onResponded(message)
          else if (inlineFeedback) setFeedback(message)
          else showToast(message)
          reset()
        },
      },
    )
  }

  const base = compact
    ? 'rounded-lg px-2 py-1 text-xs font-medium disabled:opacity-50'
    : 'min-h-11 rounded-lg px-3 text-sm font-medium disabled:opacity-50'
  const acceptClass = `${base} bg-cool-pine-800 text-white hover:bg-cool-pine-950`
  const declineClass = `${base} border border-burgundy-900/30 text-burgundy-900 hover:bg-burgundy-900/10`
  const confirmClass = `${base} bg-burgundy-900 text-white hover:bg-burgundy-maroon`
  const cancelClass = compact
    ? 'rounded-lg border border-warm-green-950/15 px-2 py-1 text-xs text-warm-green-800 hover:bg-warm-green-cream'
    : 'min-h-11 rounded-lg border border-warm-green-950/15 px-3 text-sm text-warm-green-800 hover:bg-warm-green-cream'

  const reasonField = (
    <textarea
      value={reason}
      onChange={(e) => {
        setReason(e.target.value)
      }}
      rows={2}
      placeholder="Reason for declining (optional)"
      aria-label="Reason for declining"
      className={
        compact
          ? 'w-full rounded-lg border border-warm-green-950/15 px-2 py-1.5 text-xs'
          : 'w-full rounded-lg border border-warm-green-950/15 px-3 py-2 text-base'
      }
    />
  )

  const renderForm = () => {
    // Already answered: offer a change, confirmed inline because it overwrites.
    if (status !== 'pending') {
      if (target) {
        return (
          <div className="space-y-2">
            <p className={compact ? 'text-xs text-warm-green-800' : 'text-sm text-warm-green-800'}>
              Change from {LABELS[status]} to {LABELS[target]}?
            </p>
            {target === 'declined' && reasonField}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  setTarget(null)
                  setReason('')
                }}
                className={cancelClass}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  submit(target, target === 'declined' ? reason.trim() || undefined : undefined)
                }}
                disabled={respond.isPending}
                className={confirmClass}
              >
                Confirm change
              </button>
            </div>
          </div>
        )
      }

      if (!choosing) {
        return (
          <button
            onClick={() => {
              setChoosing(true)
            }}
            className={cancelClass}
          >
            Change response
          </button>
        )
      }

      return (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setTarget('accepted')
            }}
            className={acceptClass}
          >
            Accept
          </button>
          <button
            onClick={() => {
              setTarget('declined')
            }}
            className={declineClass}
          >
            Decline
          </button>
        </div>
      )
    }

    // First response.
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              submit('accepted')
            }}
            disabled={respond.isPending}
            className={acceptClass}
          >
            Accept
          </button>
          <button
            onClick={() => {
              setDeclining(true)
            }}
            disabled={respond.isPending}
            className={declineClass}
          >
            Decline
          </button>
        </div>
        {declining && (
          <div className="space-y-2">
            {reasonField}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => {
                  setDeclining(false)
                  setReason('')
                }}
                className={cancelClass}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  submit('declined', reason.trim() || undefined)
                }}
                disabled={respond.isPending}
                className={confirmClass}
              >
                Send decline
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      {renderForm()}
      {respond.isError && (
        <p role="alert" className="mt-2 text-sm text-burgundy-900">
          Could not save your response. Try again.
        </p>
      )}
      {inlineFeedback && (
        <div role="status" className={feedback ? 'mt-2 text-sm text-cool-pine-800' : undefined}>
          {feedback}
        </div>
      )}
    </>
  )
}
