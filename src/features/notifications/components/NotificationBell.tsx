import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSession } from '@/features/auth/hooks'
import {
  useDeleteNotification,
  useMarkAsRead,
  useNotificationLog,
  useNotificationRealtime,
} from '../hooks'
import { AssignmentNotification } from './AssignmentNotification'

interface PanelPosition {
  top: number
  left: number
  width: number
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [panel, setPanel] = useState<PanelPosition | null>(null)
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0

  const { data: notifications = [] } = useNotificationLog(volunteerId)
  const markRead = useMarkAsRead(volunteerId)
  const deleteNotification = useDeleteNotification(volunteerId)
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

  // Keep the panel inside the viewport on small screens by anchoring it to the
  // bell but clamping its horizontal position instead of letting it overflow.
  useLayoutEffect(() => {
    if (!open) return

    const updatePosition = () => {
      const el = wrapperRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const width = Math.min(320, window.innerWidth - 16)
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
      setPanel({ top: rect.bottom + 8, left, width })
    }

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open])

  if (volunteerId === 0) return null

  return (
    <div ref={wrapperRef} className="relative">
      <button
        onClick={() => {
          setOpen(!open)
        }}
        className="relative rounded-full p-1.5 text-warm-green-cream/80 hover:bg-white/10 hover:text-white"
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
        <div
          role="dialog"
          aria-label="Notifications"
          style={panel ? { top: panel.top, left: panel.left, width: panel.width } : undefined}
          className="fixed z-50 rounded-2xl border border-warm-green-950/15 bg-white shadow-xl"
        >
          <div className="border-b border-warm-green-950/10 px-4 py-2">
            <p className="text-sm font-semibold text-warm-green-950">Notifications</p>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-4 text-sm text-warm-green-800/70">No notifications.</p>
            ) : (
              notifications.map((n) =>
                n.type === 'assignment' && n.assignment_id != null ? (
                  <AssignmentNotification
                    key={n.id}
                    notification={n}
                    onMarkRead={() => {
                      markRead.mutate(n.id)
                    }}
                    onDelete={() => {
                      deleteNotification.mutate(n.id)
                    }}
                  />
                ) : (
                  <div
                    key={n.id}
                    className={`border-b border-warm-green-950/5 px-4 py-3 ${n.read ? 'opacity-60' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-warm-green-950">{n.title}</p>
                        <p className="mt-0.5 text-xs text-warm-green-800/70">{n.message}</p>
                      </div>
                      <div className="flex flex-shrink-0 flex-col items-end gap-1">
                        {!n.read && (
                          <button
                            onClick={() => {
                              markRead.mutate(n.id)
                            }}
                            className="text-xs text-warm-green-600 hover:text-warm-green-800"
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          onClick={() => {
                            deleteNotification.mutate(n.id)
                          }}
                          disabled={deleteNotification.isPending}
                          aria-label={`Delete notification: ${n.title}`}
                          className="text-xs text-burgundy-900/70 hover:text-burgundy-900 disabled:opacity-40"
                        >
                          Delete
                        </button>
                      </div>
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
