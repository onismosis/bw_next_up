import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '@/shared/ui/Modal'
import { useSession } from '@/features/auth/hooks'
import {
  useDeleteNotification,
  useMarkAsRead,
  useNotificationLog,
  useNotificationRealtime,
} from '../hooks'
import { AssignmentNotification } from './AssignmentNotification'

export function NotificationBell() {
  const listRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0

  const { data: notifications = [], isLoading, isError } = useNotificationLog(volunteerId)
  const markRead = useMarkAsRead(volunteerId)
  const deleteNotification = useDeleteNotification(volunteerId)
  useNotificationRealtime(volunteerId)

  const unreadCount = notifications.filter((n) => !n.read).length

  const visible = unreadOnly
    ? notifications.filter((notification) => !notification.read)
    : notifications

  if (volunteerId === 0) return null

  return (
    <div className="relative">
      <button
        onClick={() => {
          setOpen(!open)
        }}
        className="relative size-11 rounded-full text-warm-green-cream/80 hover:bg-white/10 hover:text-white"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-burgundy-900 text-xs font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <Modal
          title="Notifications"
          onClose={() => {
            setOpen(false)
            setExpanded(null)
            setFeedback('')
          }}
        >
          <label className="flex min-h-11 items-center gap-2 border-b border-warm-green-950/10 px-4 text-sm">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(event) => {
                setUnreadOnly(event.target.checked)
                setExpanded(null)
                listRef.current?.scrollTo({ top: 0 })
              }}
            />
            Unread only ({unreadCount})
          </label>
          <div
            role="status"
            className={
              feedback
                ? 'border-b border-cool-teal/20 bg-cool-teal/10 px-4 py-2 text-sm text-cool-pine-800'
                : undefined
            }
          >
            {feedback}
          </div>
          <div ref={listRef} className="min-h-0 overflow-y-auto overscroll-contain">
            {isLoading && (
              <p role="status" className="p-4 text-sm">
                Loading notifications…
              </p>
            )}
            {isError && (
              <p role="alert" className="p-4 text-sm">
                Could not load notifications.
              </p>
            )}
            {!isLoading && !isError && visible.length === 0 && (
              <p className="p-4 text-sm">No {unreadOnly ? 'unread ' : ''}notifications.</p>
            )}
            {visible.map((notification) => {
              const hasAssignment =
                notification.type === 'assignment' && notification.assignment_id != null
              const isExpanded = expanded === notification.id
              const onMarkRead = () => {
                markRead.mutate(notification.id)
              }
              const onDelete = () => {
                deleteNotification.mutate(notification.id)
              }

              return (
                <article
                  key={notification.id}
                  className="space-y-1 border-b border-warm-green-950/10 px-4 py-3"
                >
                  {!isExpanded && (
                    <>
                      <p className="wrap-anywhere text-sm font-medium">
                        <span>{notification.title}</span>
                        {!notification.read && (
                          <span className="ml-2 text-xs text-cool-pine-800">Unread</span>
                        )}
                      </p>
                      <p className="wrap-anywhere text-sm text-warm-green-800">
                        {notification.message}
                      </p>
                    </>
                  )}
                  <div className="flex flex-wrap gap-x-3 text-sm">
                    {hasAssignment && (
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => {
                          setFeedback('')
                          setExpanded(isExpanded ? null : notification.id)
                        }}
                        className="min-h-11 font-medium text-warm-green-800"
                      >
                        {isExpanded ? 'Hide assignment details' : 'View assignment'}
                      </button>
                    )}
                    {!isExpanded && (
                      <>
                        {notification.type === 'membership_requested' &&
                          session.status === 'authenticated' &&
                          session.role === 'admin' && (
                            <Link
                              to="/admin/members#membership-requests"
                              className="flex min-h-11 items-center font-medium underline"
                              onClick={() => {
                                if (!notification.read) onMarkRead()
                                setOpen(false)
                              }}
                            >
                              Review membership requests
                            </Link>
                          )}
                        {!notification.read && (
                          <button
                            type="button"
                            onClick={onMarkRead}
                            className="min-h-11 text-warm-green-800"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onDelete}
                          disabled={deleteNotification.isPending}
                          aria-label={`Delete notification: ${notification.title}`}
                          className="min-h-11 text-burgundy-900"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                  {hasAssignment && isExpanded && (
                    <AssignmentNotification
                      notification={notification}
                      onMarkRead={onMarkRead}
                      onDelete={onDelete}
                      onResponded={setFeedback}
                    />
                  )}
                </article>
              )
            })}
          </div>
        </Modal>
      )}
    </div>
  )
}
