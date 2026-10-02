import { useEffect, useRef, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import { useMarkAsRead, useNotificationLog, useNotificationRealtime } from '../hooks'
import { AssignmentNotification } from './AssignmentNotification'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0

  const { data: notifications = [] } = useNotificationLog(volunteerId)
  const markRead = useMarkAsRead(volunteerId)
  useNotificationRealtime(volunteerId)

  const unreadCount = notifications.filter((n) => !n.read).length

  useEffect(() => {
    if (!open) return

    const handleMouseDown = (event: MouseEvent) => {
      if (!wrapperRef.current) return
      if (!wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    window.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (volunteerId === 0) return null

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => {
          setOpen(!open)
        }}
        className="relative rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="border-b border-slate-100 px-4 py-2">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No notifications.</p>
            ) : (
              notifications.map((n) =>
                n.type === 'assignment' && n.assignment_id != null ? (
                  <AssignmentNotification
                    key={n.id}
                    notification={n}
                    onMarkRead={() => {
                      markRead.mutate(n.id)
                    }}
                  />
                ) : (
                  <div
                    key={n.id}
                    className={`border-b border-slate-50 px-4 py-3 ${n.read ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900">{n.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{n.message}</p>
                      </div>
                      {!n.read && (
                        <button
                          onClick={() => {
                            markRead.mutate(n.id)
                          }}
                          className="text-xs text-blue-600 hover:text-blue-700 flex-shrink-0"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </div>
      )}
    </div>
  )
}
