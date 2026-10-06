import type { AssignmentStatus } from '../api'

const STATUS_LABELS: Record<AssignmentStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
}

const STATUS_STYLES: Record<AssignmentStatus, string> = {
  pending: 'bg-accent-gold/25 text-accent-ochre',
  accepted: 'bg-cool-teal/20 text-cool-pine-800',
  declined: 'bg-burgundy-900/15 text-burgundy-900',
}

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
      data-status={status}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}
