import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildEmail, constantTimeEqual, isInquiryInsertEvent } from '../_shared/notify.ts'

const RESEND_TIMEOUT_MS = 8_000
const DEFAULT_RESEND_API_URL = 'https://api.resend.com/emails'

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405, { Allow: 'POST' })
  }

  const expectedSecret = Deno.env.get('WEBHOOK_SECRET') ?? ''
  const providedSecret = request.headers.get('x-webhook-secret') ?? ''
  if (!expectedSecret || !providedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
    return json({ error: 'unauthorized' }, 401)
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return json({ error: 'invalid json' }, 400)
  }

  if (!isInquiryInsertEvent(payload)) {
    return json({ skipped: true }, 200)
  }

  const inquiry = payload.record

  // Relative redirects and a missing SITE_URL do not block the notification.
  const siteUrl = (Deno.env.get('SITE_URL') ?? '').replace(/\/+$/, '')

  let propertyTitle: string | null = null
  if (inquiry.property_id) {
    try {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
        { auth: { persistSession: false } },
      )
      const { data, error } = await supabase
        .from('properties')
        .select('title')
        .eq('id', inquiry.property_id)
        .maybeSingle()
      if (!error) propertyTitle = data?.title ?? null
    } catch {
      // Lookup failures fall back to the generic title and still send.
    }
  }

  const { subject, text } = buildEmail({ inquiry, propertyTitle, adminUrl: siteUrl })

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS)
  try {
    const response = await fetch(Deno.env.get('RESEND_API_URL') ?? DEFAULT_RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY') ?? ''}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: Deno.env.get('NOTIFY_FROM') ?? '',
        to: Deno.env.get('NOTIFY_TO') ?? '',
        subject,
        text,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      console.error(`notify-inquiry failed: status=${response.status} inquiry=${inquiry.id}`)
      return json({ error: 'email failed' }, 502)
    }

    return json({ ok: true }, 200)
  } catch {
    console.error(`notify-inquiry failed: status=network-error inquiry=${inquiry.id}`)
    return json({ error: 'email failed' }, 502)
  } finally {
    clearTimeout(timeout)
  }
})
