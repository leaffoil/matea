import { describe, expect, it } from 'vitest'
import {
  isValidEmail,
  mailtoHref,
  messengerHref,
  normalizePhilippinePhone,
  telHref,
  whatsappHref,
} from './contact'

describe('normalizePhilippinePhone', () => {
  it.each([
    ['09171234567', '639171234567'],
    ['0917 123 4567', '639171234567'],
    ['+63 917 123 4567', '639171234567'],
    ['639171234567', '639171234567'],
    ['9171234567', '639171234567'],
    ['(02) 8123-4567', '63281234567'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizePhilippinePhone(input)).toBe(expected)
  })

  it('returns null when there are no digits', () => {
    expect(normalizePhilippinePhone(null)).toBeNull()
    expect(normalizePhilippinePhone(undefined)).toBeNull()
    expect(normalizePhilippinePhone('')).toBeNull()
    expect(normalizePhilippinePhone('call me')).toBeNull()
  })
})

describe('contact links', () => {
  it('builds tel and WhatsApp links from the normalized number', () => {
    expect(telHref('09171234567')).toBe('tel:+639171234567')
    expect(whatsappHref('09171234567')).toBe('https://wa.me/639171234567')
  })

  it('returns null links for missing values', () => {
    expect(telHref(null)).toBeNull()
    expect(whatsappHref('')).toBeNull()
    expect(messengerHref(null)).toBeNull()
    expect(mailtoHref(undefined)).toBeNull()
  })

  it('builds Messenger and email links', () => {
    expect(messengerHref('@local.seed.active')).toBe('https://m.me/local.seed.active')
    expect(messengerHref('agent name')).toBe('https://m.me/agent%20name')
    expect(mailtoHref(' agent@example.com ')).toBe('mailto:agent@example.com')
  })
})

describe('isValidEmail', () => {
  it('matches the RPC email format', () => {
    expect(isValidEmail('agent@example.com')).toBe(true)
    expect(isValidEmail('agent@example')).toBe(false)
    expect(isValidEmail('agent example.com')).toBe(false)
    expect(isValidEmail('@example.com')).toBe(false)
  })
})
