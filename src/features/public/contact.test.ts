import { describe, expect, it } from 'vitest'
import {
  facebookHref,
  hasContactActions,
  isValidEmail,
  mailtoHref,
  messageHref,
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

  it('picks the first saved messaging channel for the Message action', () => {
    expect(
      messageHref({
        whatsapp: '09171234567',
        messenger_username: 'agent.smith',
        email: 'agent@example.com',
      }),
    ).toBe('https://wa.me/639171234567')
    expect(
      messageHref({
        whatsapp: null,
        messenger_username: 'agent.smith',
        email: 'agent@example.com',
      }),
    ).toBe('https://m.me/agent.smith')
    expect(messageHref({ whatsapp: '', email: 'agent@example.com' })).toBe(
      'mailto:agent@example.com',
    )
    expect(messageHref({})).toBeNull()
    expect(messageHref(null)).toBeNull()
  })

  it('reports whether any contact action is available', () => {
    expect(hasContactActions({ phone: '09171234567' }, false)).toBe(true)
    expect(hasContactActions({ email: 'agent@example.com' }, false)).toBe(true)
    expect(hasContactActions({}, true)).toBe(true)
    expect(hasContactActions({}, false)).toBe(false)
    expect(hasContactActions(null, false)).toBe(false)
  })
})

describe('facebookHref', () => {
  it('accepts https facebook.com URLs', () => {
    expect(facebookHref('https://facebook.com/agent')).toBe('https://facebook.com/agent')
    expect(facebookHref(' https://www.facebook.com/agent ')).toBe('https://www.facebook.com/agent')
    expect(facebookHref('https://m.facebook.com/agent')).toBe('https://m.facebook.com/agent')
    expect(facebookHref('https://www.Facebook.com/agent?ref=Card')).toBe(
      'https://www.Facebook.com/agent?ref=Card',
    )
  })

  it('rejects empty, insecure and non-facebook URLs', () => {
    expect(facebookHref(null)).toBeNull()
    expect(facebookHref('')).toBeNull()
    expect(facebookHref('http://facebook.com/agent')).toBeNull()
    expect(facebookHref('javascript:alert(1)')).toBeNull()
    expect(facebookHref('https://facebook.com.evil.test/agent')).toBeNull()
    expect(facebookHref('https://evilfacebook.com/agent')).toBeNull()
    expect(facebookHref('https://facebook.com@evil.test/agent')).toBeNull()
    expect(facebookHref('not a url')).toBeNull()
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
