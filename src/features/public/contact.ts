const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value)
}

// Normalize a Philippine phone number for tel: and wa.me links. Local numbers
// such as 0917 123 4567 become 639171234567; numbers that already start with 63
// are kept. Returns null when there are no digits.
export function normalizePhilippinePhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  const digits = raw.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('63')) return digits
  if (digits.startsWith('0')) return `63${digits.slice(1)}`
  if (digits.length === 10 && digits.startsWith('9')) return `63${digits}`
  return digits
}

export function telHref(phone: string | null | undefined): string | null {
  const normalized = normalizePhilippinePhone(phone)
  return normalized ? `tel:+${normalized}` : null
}

export function whatsappHref(phone: string | null | undefined): string | null {
  const normalized = normalizePhilippinePhone(phone)
  return normalized ? `https://wa.me/${normalized}` : null
}

export function messengerHref(username: string | null | undefined): string | null {
  const value = username?.trim().replace(/^@/, '')
  return value ? `https://m.me/${encodeURIComponent(value)}` : null
}

export function mailtoHref(email: string | null | undefined): string | null {
  const value = email?.trim()
  return value ? `mailto:${value}` : null
}

export function messageHref(
  agent:
    | {
        whatsapp?: string | null
        messenger_username?: string | null
        email?: string | null
      }
    | null
    | undefined,
): string | null {
  if (!agent) return null
  return (
    whatsappHref(agent.whatsapp) ??
    messengerHref(agent.messenger_username) ??
    mailtoHref(agent.email)
  )
}

export function hasContactActions(
  agent:
    | {
        phone?: string | null
        whatsapp?: string | null
        messenger_username?: string | null
        email?: string | null
      }
    | null
    | undefined,
  canInquire: boolean,
): boolean {
  return Boolean(telHref(agent?.phone) || messageHref(agent) || canInquire)
}

export function facebookHref(url: string | null | undefined): string | null {
  const value = url?.trim()
  if (!value) return null
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null
    const host = parsed.hostname.toLowerCase()
    if (host !== 'facebook.com' && !host.endsWith('.facebook.com')) return null
    return value
  } catch {
    return null
  }
}
