// Supabase Edge Function: send-push
// Triggered by a database webhook on notification_log INSERT.
// Reads push_subscription from notification_settings and sends a Web Push notification.

import { timingSafeEqual } from 'node:crypto'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const encoder = new TextEncoder()

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('WEB_PUSH_WEBHOOK_SECRET')
  const supplied = req.headers.get('x-webhook-secret')
  if (!secret || !supplied) return new Response('Unauthorized', { status: 401 })
  const expected = encoder.encode(secret)
  const actual = encoder.encode(supplied)
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    const payload = await req.json()
    if (payload?.type !== 'INSERT' || payload?.table !== 'notification_log') {
      return new Response('Ignored', { status: 200 })
    }
    const id = payload.record?.id
    if (!Number.isSafeInteger(id) || id < 1) {
      return new Response('Invalid notification ID', { status: 400 })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const vapidPublicKey = Deno.env.get('VITE_PUBLIC_VAPID_KEY')!
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')!

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const { data: record, error: notificationError } = await supabase
      .from('notification_log')
      .select('volunteer_id, type, title, message, link')
      .eq('id', id)
      .maybeSingle()
    if (notificationError) throw notificationError
    if (!record || record.type.startsWith('membership_')) {
      return new Response('Ignored', { status: 200 })
    }

    const { data: settings, error: settingsError } = await supabase
      .from('notification_settings')
      .select('push_subscription, enabled')
      .eq('volunteer_id', record.volunteer_id)
      .maybeSingle()

    if (settingsError) throw settingsError
    if (!settings?.enabled || !settings.push_subscription) {
      return new Response('No push subscription', { status: 200 })
    }

    const pushPayload = JSON.stringify({
      title: record.title,
      message: record.message,
      link: record.link ?? '/',
    })

    // Build and send the Web Push request using the VAPID keys
    const { endpoint, keys } = settings.push_subscription as {
      endpoint: string
      keys: { auth: string; p256dh: string }
    }

    if (!endpoint || !keys) {
      return new Response('Invalid subscription', { status: 200 })
    }

    // Use the web-push library via CDN for VAPID signing
    const webpush = await import('https://esm.sh/web-push@3')

    webpush.setVapidDetails('mailto:admin@bwnextup.app', vapidPublicKey, vapidPrivateKey)

    await webpush.sendNotification(
      settings.push_subscription as Parameters<typeof webpush.sendNotification>[0],
      pushPayload,
    )

    return new Response('OK', { status: 200 })
  } catch (err) {
    console.error('send-push error:', err)
    return new Response('Internal error', { status: 500 })
  }
})
