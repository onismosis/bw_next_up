import { supabase } from '@/lib/supabase'
import type { Tables, Inserts } from '@/lib/supabase'
import type { Json } from '@/types/database.types'

export type NotificationLogEntry = Tables<'notification_log'>
export type NotificationSettings = Tables<'notification_settings'>

export interface AssignmentDetail {
  assignment: Tables<'assignments'> & {
    events: { id: number; date: string; name: string } | null
    volunteers: { name: string; vocal_part: string | null; instruments: string[] } | null
  }
  squad: (Tables<'assignments'> & {
    volunteers: { name: string; vocal_part: string | null; instruments: string[] } | null
  })[]
}

/**
 * Loads everything a member needs to answer an assignment notification:
 * the event (what/when), their own part, and the rest of the squad.
 */
export async function getAssignmentDetail(assignmentId: number): Promise<AssignmentDetail> {
  const { data, error } = await supabase
    .from('assignments')
    .select('*, events(id, date, name), volunteers(name, vocal_part, instruments)')
    .eq('id', assignmentId)
    .maybeSingle()
  if (error) throw error
  const assignment = data as AssignmentDetail['assignment'] | null
  if (!assignment) throw new Error('Assignment not found')

  const { data: squad, error: squadError } = await supabase
    .from('assignments')
    .select('*, volunteers(name, vocal_part, instruments)')
    .eq('event_id', assignment.event_id)
    .order('id')
  if (squadError) throw squadError

  return {
    assignment,
    squad: squad as AssignmentDetail['squad'],
  }
}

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
    push_subscription: subscription.toJSON() as Json,
  })
}
