import type { AssignmentRole, UserRole } from '@/constants'

export type NotificationType =
  | 'reminder'
  | 'assignment'
  | 'blockout_alert'
  | 'assignment_response'
  | 'membership_requested'
  | 'membership_approved'

export type AppNotification =
  | { type: 'reminder'; eventName: string; eventDate: string; role: AssignmentRole }
  | { type: 'assignment'; eventName: string; eventDate: string; role: AssignmentRole }
  | { type: 'blockout_alert'; memberName: string; startDate: string; endDate: string }
  | { type: 'assignment_response'; memberName: string; eventName: string; eventDate: string }

export type Session =
  | {
      status: 'authenticated'
      volunteerId: number
      role: UserRole
      name: string
      grantedUntil: string | null
    }
  | { status: 'pending' | 'declined' }
  | { status: 'error'; message: string }
  | { status: 'guest' }
  | { status: 'loading' }
