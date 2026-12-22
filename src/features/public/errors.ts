export const INQUIRY_GENERIC_ERROR = "Couldn't send your inquiry. Please try again."

// Friendly messages for the submit_inquiry RPC error codes (MI001..MI013).
// Never surface the raw database message to the user.
export const INQUIRY_ERROR_MESSAGES: Record<string, string> = {
  MI001: 'Please enter a name between 1 and 100 characters.',
  MI002: 'Please enter a message between 1 and 2000 characters.',
  MI003: 'That email address is too long.',
  MI004: 'Please enter a valid email address.',
  MI005: 'That phone number is too long.',
  MI006: 'Please include an email or phone number so the agent can reply.',
  MI007: 'This listing is no longer available.',
  MI008: 'This listing is no longer available.',
  MI009: 'This listing is missing its agent. Please try again later.',
  MI010: 'This listing is no longer available.',
  MI011: 'You already sent an inquiry recently. Please try again in a few minutes.',
  MI012: 'You already sent an inquiry recently. Please try again in a few minutes.',
  MI013: 'This agent is receiving a lot of inquiries right now. Please try again later.',
}

export function mapInquiryError(error: unknown): string {
  if (typeof error !== 'object' || error === null) return INQUIRY_GENERIC_ERROR
  const code = (error as { code?: unknown }).code
  if (typeof code === 'string' && Object.hasOwn(INQUIRY_ERROR_MESSAGES, code)) {
    return INQUIRY_ERROR_MESSAGES[code]
  }
  return INQUIRY_GENERIC_ERROR
}
