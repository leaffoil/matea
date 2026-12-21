export type InquiryInsertRecord = {
  id: string
  name: string
  message: string
  property_id: string | null
  email?: string | null
  phone?: string | null
}

export type InquiryInsertPayload = {
  type: 'INSERT'
  table: 'inquiries'
  schema: 'public'
  record: InquiryInsertRecord
}

export type EmailContent = {
  subject: string
  text: string
}

// eslint-disable-next-line no-control-regex -- stripping control characters is the point
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]+/g

/** Keep user text safe for a single-line email header. */
export function sanitizeHeaderText(value: string): string {
  return value.replace(CONTROL_CHARACTERS, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

export function buildEmail({
  inquiry,
  propertyTitle,
  adminUrl,
}: {
  inquiry: InquiryInsertRecord
  propertyTitle?: string | null
  adminUrl: string
}): EmailContent {
  const name = sanitizeHeaderText(inquiry.name)
  const title = sanitizeHeaderText(propertyTitle ?? '')
  const subject = `New inquiry: ${name} - ${title || 'general inquiry'}`

  const preview = inquiry.message.slice(0, 200) + (inquiry.message.length > 200 ? '…' : '')

  // Plain text only. Sender email and phone are deliberately never included.
  const text = [
    `Listing: ${title || 'No listing'}`,
    `From: ${name}`,
    '',
    preview,
    '',
    `Open the inbox: ${adminUrl.replace(/\/+$/, '')}/admin/inquiries`,
  ].join('\n')

  return { subject, text }
}

export function isInquiryInsertEvent(payload: unknown): payload is InquiryInsertPayload {
  if (!payload || typeof payload !== 'object') return false

  const event = payload as Record<string, unknown>
  if (event.type !== 'INSERT' || event.table !== 'inquiries' || event.schema !== 'public') {
    return false
  }

  const record = event.record
  if (!record || typeof record !== 'object') return false

  const id = (record as Record<string, unknown>).id
  return typeof id === 'string' && id.length > 0
}

/** Compare secrets without returning early on the first differing character. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false

  let difference = 0
  for (let index = 0; index < a.length; index += 1) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return difference === 0
}
