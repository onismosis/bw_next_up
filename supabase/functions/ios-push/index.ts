// Invoke once per minute with a dedicated Vault-held worker secret.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { importPKCS8, SignJWT } from 'npm:jose@6.2.18'

let cachedToken: { value: string; created: number } | undefined
async function providerToken() {
  if (cachedToken && Date.now() - cachedToken.created < 45 * 60_000) {
    return cachedToken.value
  }
  const key = await importPKCS8(Deno.env.get('APNS_PRIVATE_KEY')!.replaceAll('\\n', '\n'), 'ES256')
  const value = await new SignJWT({})
    .setProtectedHeader({
      alg: 'ES256',
      kid: Deno.env.get('APNS_KEY_ID')!,
    })
    .setIssuer(Deno.env.get('APNS_TEAM_ID')!)
    .setIssuedAt()
    .sign(key)
  cachedToken = { value, created: Date.now() }
  return value
}

Deno.serve(async (request) => {
  const secret = Deno.env.get('IOS_WORKER_SECRET')
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return new Response(null, { status: 401 })
  }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const jwt = await providerToken()
  const { data, error } = await db.rpc('claim_ios_deliveries')
  if (error) throw error
  await Promise.all(
    data.map(
      async (job: {
        job: string
        receipt: string
        token: string
        sandbox: boolean
        event_id: number | null
        target: string | null
        expires_at: string | null
        body: string
        attempts: number
      }) => {
        const host = job.sandbox ? 'api.sandbox.push.apple.com' : 'api.push.apple.com'
        const response = await fetch('https://' + host + '/3/device/' + job.token, {
          method: 'POST',
          signal: AbortSignal.timeout(15000),
          headers: {
            authorization: 'bearer ' + jwt,
            'apns-topic': Deno.env.get('APNS_BUNDLE_ID')!,
            'apns-push-type': 'alert',
            'apns-priority': '10',
            'apns-id': job.job,
            'apns-collapse-id': job.job,
            ...(job.expires_at
              ? {
                  'apns-expiration': String(Math.floor(Date.parse(job.expires_at) / 1000)),
                }
              : {}),
          },
          body: JSON.stringify({
            aps: {
              alert: { title: 'BW Next Up', body: job.body },
              sound: 'default',
            },
            ...(job.target ? { target: job.target } : { event: job.event_id }),
          }),
        })
        const result = response.ok ? {} : await response.json()
        if (response.status === 410 || result.reason === 'BadDeviceToken') {
          // Match the claimed device ID so a re-registration on another account survives.
          const { data: row, error } = await db
            .from('ios_deliveries')
            .select('device')
            .eq('id', job.job)
            .eq('lease', job.receipt)
            .maybeSingle()
          if (error) throw error
          if (row) {
            await db.from('ios_devices').delete().eq('id', row.device).throwOnError()
          }
          return
        }
        if (!response.ok) {
          console.error('APNs delivery', job.job, response.status, result.reason)
        }
        await db
          .from('ios_deliveries')
          .update(
            response.ok
              ? { finished: true }
              : {
                  available_at: new Date(
                    Date.now() + Math.min(3600, 30 * 2 ** Math.min(job.attempts, 7)) * 1000,
                  ).toISOString(),
                },
          )
          .eq('id', job.job)
          .eq('lease', job.receipt)
          .throwOnError()
      },
    ),
  )
  return Response.json({ claimed: data.length })
})
