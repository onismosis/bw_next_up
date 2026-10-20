import { useSession } from '@/features/auth/hooks'
import { savePushSubscription } from '../api'
import { useNotificationSettings, useUpsertSettings } from '../hooks'
import { subscribeToPush, unsubscribeFromPush } from '../utils/push'

export function NotificationSettings() {
  const session = useSession()
  const volunteerId = session.status === 'authenticated' ? session.volunteerId : 0
  const isAdmin = session.status === 'authenticated' && session.role === 'admin'

  const { data: settings } = useNotificationSettings(volunteerId)
  const upsert = useUpsertSettings(volunteerId)

  const handleTogglePush = async () => {
    if (settings?.enabled) {
      await unsubscribeFromPush()
      upsert.mutate({ enabled: false, push_subscription: null })
    } else {
      const sub = await subscribeToPush()
      if (sub) {
        await savePushSubscription(volunteerId, sub)
        upsert.mutate({ enabled: true })
      }
    }
  }

  if (volunteerId === 0) return null

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-warm-green-950">Notification Settings</h2>

      <div className="rounded-lg border border-warm-green-950/15 bg-white divide-y divide-warm-green-950/10">
        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
          <span className="text-sm text-warm-green-800">Push notifications</span>
          <input
            type="checkbox"
            checked={settings?.enabled ?? false}
            onChange={() => {
              void handleTogglePush()
            }}
            className="rounded"
          />
        </label>

        <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
          <span className="text-sm text-warm-green-800">Assignment notifications</span>
          <input
            type="checkbox"
            checked={settings?.notify_on_assignment ?? true}
            onChange={(e) => {
              upsert.mutate({ notify_on_assignment: e.target.checked })
            }}
            className="rounded"
          />
        </label>

        {isAdmin && (
          <label className="flex items-center justify-between px-4 py-3 cursor-pointer">
            <span className="text-sm text-warm-green-800">Blockout alerts (admin)</span>
            <input
              type="checkbox"
              checked={settings?.notify_on_blockout ?? false}
              onChange={(e) => {
                upsert.mutate({ notify_on_blockout: e.target.checked })
              }}
              className="rounded"
            />
          </label>
        )}

        {isAdmin && (
          <label className="flex items-start justify-between gap-3 px-4 py-3 cursor-pointer">
            <span className="text-sm text-warm-green-800">
              Response alerts (admin)
              <span className="mt-0.5 block text-xs text-warm-green-800/70">
                Tells you when a member declines or changes an answer before the event.
              </span>
            </span>
            <input
              type="checkbox"
              checked={settings?.notify_on_response ?? true}
              onChange={(e) => {
                upsert.mutate({ notify_on_response: e.target.checked })
              }}
              className="mt-1 rounded"
            />
          </label>
        )}

        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-sm text-warm-green-800">Reminder lead time</span>
          <select
            value={settings?.reminder_time_minutes ?? 60}
            onChange={(e) => {
              upsert.mutate({ reminder_time_minutes: Number(e.target.value) })
            }}
            className="rounded-lg border border-warm-green-950/15 px-2 py-1 text-sm"
          >
            <option value={30}>30 min</option>
            <option value={60}>1 hour</option>
            <option value={120}>2 hours</option>
            <option value={1440}>1 day</option>
          </select>
        </div>
      </div>
    </div>
  )
}
