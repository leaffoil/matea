import { describe, expect, it } from 'vitest'
import { INQUIRY_GENERIC_ERROR, mapInquiryError } from './errors'

const CASES: Array<[string, string]> = [
  ['MI001', 'Please enter a name between 1 and 100 characters.'],
  ['MI002', 'Please enter a message between 1 and 2000 characters.'],
  ['MI003', 'That email address is too long.'],
  ['MI004', 'Please enter a valid email address.'],
  ['MI005', 'That phone number is too long.'],
  ['MI006', 'Please include an email or phone number so the agent can reply.'],
  ['MI007', 'This listing is no longer available.'],
  ['MI008', 'This listing is no longer available.'],
  ['MI009', 'This listing is missing its agent. Please try again later.'],
  ['MI010', 'This listing is no longer available.'],
  ['MI011', 'You already sent an inquiry recently. Please try again in a few minutes.'],
  ['MI012', 'You already sent an inquiry recently. Please try again in a few minutes.'],
  ['MI013', 'This agent is receiving a lot of inquiries right now. Please try again later.'],
]

describe('mapInquiryError', () => {
  it.each(CASES)('maps %s to a friendly message', (code, message) => {
    expect(mapInquiryError({ code, message: 'raw database text' })).toBe(message)
  })

  it('falls back for unknown codes and never leaks the raw message', () => {
    const result = mapInquiryError({ code: 'MI999', message: 'raw database text' })
    expect(result).toBe(INQUIRY_GENERIC_ERROR)
    expect(result).not.toContain('raw database text')
  })

  it('falls back for non-object errors', () => {
    expect(mapInquiryError(null)).toBe(INQUIRY_GENERIC_ERROR)
    expect(mapInquiryError(undefined)).toBe(INQUIRY_GENERIC_ERROR)
    expect(mapInquiryError('boom')).toBe(INQUIRY_GENERIC_ERROR)
    expect(mapInquiryError({})).toBe(INQUIRY_GENERIC_ERROR)
  })

  it('falls back for inherited Object prototype keys', () => {
    expect(mapInquiryError({ code: 'toString' })).toBe(INQUIRY_GENERIC_ERROR)
    expect(mapInquiryError({ code: 'constructor' })).toBe(INQUIRY_GENERIC_ERROR)
    expect(mapInquiryError({ code: '__proto__' })).toBe(INQUIRY_GENERIC_ERROR)
  })
})
