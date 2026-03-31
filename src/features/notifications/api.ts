import { supabase } from '@/lib/supabase'
import type { Tables, Inserts } from '@/lib/supabase'

export type NotificationLogEntry = Tables<'notification_log'>
export type NotificationSettings = Tables<'notification_settings'>

export async function getNotificationLog(volunteerId: number): Promise<NotificationLogEntry[]> {
  const { data, error } = await supabase
    .from('notification_log')
    .select('*')
    .eq('volunteer_id', volunteerId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

export async function markAsRead(id: number): Promise<void> {
  const { error } = await supabase.from('notification_log').update({ read: true }).eq('id', id)
  if (error) throw error
}

export async function getNotificationSettings(
  volunteerId: number,
): Promise<NotificationSettings | null> {
  const { data, error } = await supabase
    .from('notification_settings')
    .select('*')
    .eq('volunteer_id', volunteerId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function upsertNotificationSettings(
  volunteerId: number,
  patch: Partial<
    Pick<
      Inserts<'notification_settings'>,
      | 'enabled'
      | 'reminder_time_minutes'
      | 'notify_on_assignment'
      | 'notify_on_blockout'
      | 'push_subscription'
    >
  >,
): Promise<NotificationSettings> {
  const { data, error } = await supabase
    .from('notification_settings')
    .upsert({ volunteer_id: volunteerId, ...patch }, { onConflict: 'volunteer_id' })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function savePushSubscription(
  volunteerId: number,
  subscription: PushSubscription,
): Promise<void> {
  await upsertNotificationSettings(volunteerId, {
    push_subscription: subscription.toJSON() as Record<string, unknown>,
  })
}
