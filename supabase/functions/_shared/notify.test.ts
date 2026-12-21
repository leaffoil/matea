import { describe, expect, it } from 'vitest'
import {
  buildEmail,
  constantTimeEqual,
  isInquiryInsertEvent,
  sanitizeHeaderText,
  type InquiryInsertRecord,
} from './notify'

function makeInquiry(overrides: Partial<InquiryInsertRecord> = {}): InquiryInsertRecord {
  return {
    id: 'inquiry-1',
    name: 'Jane Doe',
    message: 'I would like to view this property.',
    property_id: 'property-1',
    email: 'jane@example.com',
    phone: '09171234567',
    ...overrides,
  }
}

describe('sanitizeHeaderText', () => {
  it('strips newlines, carriage returns and control characters', () => {
    expect(sanitizeHeaderText('Jane\r\nDoe\u0000\u0007')).toBe('Jane Doe')
    expect(sanitizeHeaderText('Line one\nLine two')).toBe('Line one Line two')
  })

  it('collapses whitespace', () => {
    expect(sanitizeHeaderText('  Jane \t  Doe  ')).toBe('Jane Doe')
  })

  it('caps long names at 100 characters', () => {
    const result = sanitizeHeaderText('a'.repeat(150))
    expect(result).toHaveLength(100)
    expect(result).toBe('a'.repeat(100))
  })
})

describe('buildEmail', () => {
  it('builds a plain-text subject and body with the listing and inbox link', () => {
    const email = buildEmail({
      inquiry: makeInquiry(),
      propertyTitle: 'Test Listing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.subject).toBe('New inquiry: Jane Doe - Test Listing')
    expect(email.text).toContain('Listing: Test Listing')
    expect(email.text).toContain('From: Jane Doe')
    expect(email.text).toContain('I would like to view this property.')
    expect(email.text).toContain('https://admin.example.test/admin/inquiries')
  })

  it('sanitizes header injection attempts in the subject', () => {
    const email = buildEmail({
      inquiry: makeInquiry({ name: 'Jane\r\nBcc: evil@example.test' }),
      propertyTitle: 'Test\r\nListing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.subject).toBe('New inquiry: Jane Bcc: evil@example.test - Test Listing')
    expect(email.subject).not.toContain('\n')
    expect(email.subject).not.toContain('\r')
  })

  it('caps the sender name in the subject at 100 characters', () => {
    const email = buildEmail({
      inquiry: makeInquiry({ name: 'n'.repeat(150) }),
      propertyTitle: 'Test Listing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.subject).toBe(`New inquiry: ${'n'.repeat(100)} - Test Listing`)
  })

  it('keeps exactly 200 message characters without an ellipsis', () => {
    const message = 'a'.repeat(200)
    const email = buildEmail({
      inquiry: makeInquiry({ message }),
      propertyTitle: 'Test Listing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.text).toContain(message)
    expect(email.text).not.toContain('…')
  })

  it('truncates a 201-character message to 200 characters plus an ellipsis', () => {
    const email = buildEmail({
      inquiry: makeInquiry({ message: 'b'.repeat(201) }),
      propertyTitle: 'Test Listing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.text).toContain(`${'b'.repeat(200)}…`)
    expect(email.text).not.toContain('b'.repeat(201))
  })

  it('falls back when there is no listing', () => {
    const email = buildEmail({
      inquiry: makeInquiry({ property_id: null }),
      propertyTitle: null,
      adminUrl: 'https://admin.example.test',
    })

    expect(email.subject).toBe('New inquiry: Jane Doe - general inquiry')
    expect(email.text).toContain('Listing: No listing')
  })

  it('never includes the sender email or phone', () => {
    const email = buildEmail({
      inquiry: makeInquiry(),
      propertyTitle: 'Test Listing',
      adminUrl: 'https://admin.example.test',
    })

    expect(email.subject).not.toContain('jane@example.com')
    expect(email.subject).not.toContain('09171234567')
    expect(email.text).not.toContain('jane@example.com')
    expect(email.text).not.toContain('09171234567')
  })
})

describe('isInquiryInsertEvent', () => {
  const payload = {
    type: 'INSERT',
    table: 'inquiries',
    schema: 'public',
    record: makeInquiry(),
  }

  it('accepts an inquiries INSERT in the public schema with a record id', () => {
    expect(isInquiryInsertEvent(payload)).toBe(true)
  })

  it.each([
    ['UPDATE', { ...payload, type: 'UPDATE' }],
    ['DELETE', { ...payload, type: 'DELETE' }],
    ['another table', { ...payload, table: 'properties' }],
    ['another schema', { ...payload, schema: 'private' }],
    ['missing record', { ...payload, record: undefined }],
    ['missing record id', { ...payload, record: { name: 'Jane Doe' } }],
  ])('rejects %s events', (_label, value) => {
    expect(isInquiryInsertEvent(value)).toBe(false)
  })
})

describe('constantTimeEqual', () => {
  it('returns true for equal strings', () => {
    expect(constantTimeEqual('local-test-secret', 'local-test-secret')).toBe(true)
  })

  it('returns false for different strings of the same length', () => {
    expect(constantTimeEqual('local-test-secret', 'local-test-secreu')).toBe(false)
  })

  it('returns false for different-length strings', () => {
    expect(constantTimeEqual('local-test-secret', 'local-test')).toBe(false)
  })
})
