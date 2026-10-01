import type { AssignmentStatus } from '../api'

const STATUS_LABELS: Record<AssignmentStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
}

const STATUS_STYLES: Record<AssignmentStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  accepted: 'bg-green-100 text-green-700',
  declined: 'bg-red-100 text-red-700',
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
