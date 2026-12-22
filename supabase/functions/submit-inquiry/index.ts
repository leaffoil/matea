import { createClient } from 'npm:@supabase/supabase-js@2'

const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const TURNSTILE_TIMEOUT_MS = 8_000
const TEST_SECRET_KEYS = new Set([
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
])

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(
  body: unknown,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders, ...headers },
  })
}

function isIpAddress(value: string): boolean {
  if (!value || value.length > 45) return false
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
    return value.split('.').every((part) => Number(part) <= 255)
  }
  return value.includes(':') && /^[0-9a-fA-F:]+$/.test(value)
}

function getClientIp(request: Request): string | null {
  // Never trust the left side of x-forwarded-for: clients can prepend their own
  // value. The gateway sets x-real-ip and appends its observed peer to the right.
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp && isIpAddress(realIp)) return realIp

  const forwarded = request.headers.get('x-forwarded-for')?.split(',') ?? []
  for (let index = forwarded.length - 1; index >= 0; index -= 1) {
    const ip = forwarded[index].trim()
    if (isIpAddress(ip)) return ip
  }

  const cloudflareIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cloudflareIp && isIpAddress(cloudflareIp)) return cloudflareIp
  return null
}

function expectedHostname(secretKey: string): string | null {
  const override = (Deno.env.get('TURNSTILE_EXPECTED_HOSTNAME') ?? '').trim().toLowerCase()
  if (override) return override
  // Cloudflare's always-pass test secret always reports example.com.
  if (TEST_SECRET_KEYS.has(secretKey)) return 'example.com'
  const siteUrl = Deno.env.get('SITE_URL') ?? ''
  try {
    const hostname = new URL(siteUrl).hostname.toLowerCase()
    return hostname || null
  } catch {
    return null
  }
}

async function verifyTurnstile(
  token: string,
  secretKey: string,
  remoteIp: string,
  hostname: string,
): Promise<boolean> {
  const form = new FormData()
  form.append('secret', secretKey)
  form.append('response', token)
  form.append('remoteip', remoteIp)

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TURNSTILE_TIMEOUT_MS)
  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    })
    if (!response.ok) return false
    const result = (await response.json()) as { success?: unknown; hostname?: unknown }
    return (
      result.success === true &&
      typeof result.hostname === 'string' &&
      result.hostname.toLowerCase() === hostname
    )
  } catch {
    return false
  } finally {
    clearTimeout(timeout)
  }
}

async function hashIp(ip: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${ip}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function bodyString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }
  if (request.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  }

  let body: Record<string, unknown>
  try {
    const parsed: unknown = await request.json()
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ error: 'invalid_json' }, 400)
    }
    body = parsed as Record<string, unknown>
  } catch {
    return json({ error: 'invalid_json' }, 400)
  }

  const turnstileToken = bodyString(body.turnstileToken).trim()
  if (!turnstileToken || turnstileToken.length > 4096) {
    return json({ error: 'verification_failed', code: 'TURNSTILE_FAILED' }, 403)
  }

  const secretKey = Deno.env.get('TURNSTILE_SECRET_KEY') ?? ''
  if (!secretKey) {
    console.error('submit-inquiry misconfigured: TURNSTILE_SECRET_KEY')
    return json({ error: 'server_error' }, 500)
  }
  const hostname = expectedHostname(secretKey)
  if (!hostname) {
    console.error('submit-inquiry misconfigured: SITE_URL or TURNSTILE_EXPECTED_HOSTNAME')
    return json({ error: 'server_error' }, 500)
  }

  const ip = getClientIp(request)
  if (!ip) {
    return json({ error: 'invalid_request' }, 400)
  }

  const verified = await verifyTurnstile(turnstileToken, secretKey, ip, hostname)
  if (!verified) {
    return json({ error: 'verification_failed', code: 'TURNSTILE_FAILED' }, 403)
  }

  const salt = Deno.env.get('INQUIRY_IP_HASH_SALT') ?? ''
  if (salt.length < 16) {
    console.error('submit-inquiry misconfigured: INQUIRY_IP_HASH_SALT')
    return json({ error: 'server_error' }, 500)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('submit-inquiry misconfigured: Supabase service credentials')
    return json({ error: 'server_error' }, 500)
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  try {
    const ipHash = await hashIp(ip, salt)
    const { data: allowed, error: limitError } = await supabase.rpc(
      'consume_inquiry_rate_limit',
      { p_ip_hash: ipHash },
    )
    if (limitError) {
      console.error('submit-inquiry rate limit check failed')
      return json({ error: 'server_error' }, 500)
    }
    if (allowed !== true) {
      return json({ error: 'rate_limited', code: 'MI011' }, 429)
    }
  } catch {
    console.error('submit-inquiry rate limit check failed')
    return json({ error: 'server_error' }, 500)
  }

  const { data, error } = await supabase.rpc('submit_inquiry', {
    p_agent_id: bodyString(body.agentId) || null,
    p_property_id: bodyString(body.propertyId) || null,
    p_name: bodyString(body.name),
    p_email: bodyString(body.email),
    p_phone: bodyString(body.phone),
    p_message: bodyString(body.message),
  })

  if (error) {
    const code = typeof error.code === 'string' ? error.code : ''
    if (code === 'MI011') {
      return json({ error: 'rate_limited', code }, 429)
    }
    if (code === 'MI013') {
      return json({ error: 'rate_limited', code }, 429)
    }
    if (/^MI0(?:0[1-9]|1[0-9])$/.test(code)) {
      return json({ error: 'inquiry_rejected', code }, 400)
    }
    console.error('submit-inquiry submission failed')
    return json({ error: 'server_error' }, 500)
  }

  if (typeof data !== 'string' || !data) {
    console.error('submit-inquiry submission returned no id')
    return json({ error: 'server_error' }, 500)
  }

  return json({ id: data }, 200)
})
