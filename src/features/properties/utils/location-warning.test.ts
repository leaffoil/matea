import { describe, it, expect } from 'vitest'
import { hasHouseLotNumber, maybeWarnHouseLot } from './location-warning'

describe('hasHouseLotNumber', () => {
  it('detects house/lot numbers in various formats', () => {
    expect(hasHouseLotNumber('blk 123')).toBe(true)
    expect(hasHouseLotNumber('block 456')).toBe(true)
    expect(hasHouseLotNumber('lot 789')).toBe(true)
    expect(hasHouseLotNumber('lt 101')).toBe(true)
    expect(hasHouseLotNumber('house 202')).toBe(true)
    expect(hasHouseLotNumber('hse 303')).toBe(true)
    expect(hasHouseLotNumber('unit 404')).toBe(true)
    expect(hasHouseLotNumber('no. 505')).toBe(true)
    expect(hasHouseLotNumber('unit#606')).toBe(true)
  })

  it('returns false for empty string', () => {
    expect(hasHouseLotNumber('')).toBe(false)
  })

  it('returns false for no matches', () => {
    expect(hasHouseLotNumber('normal text without numbers')).toBe(false)
    expect(hasHouseLotNumber('just some description')).toBe(false)
  })

  it('is case-insensitive', () => {
    expect(hasHouseLotNumber('BLOCK 123')).toBe(true)
    expect(hasHouseLotNumber('Block 456')).toBe(true)
    expect(hasHouseLotNumber('LOT 789')).toBe(true)
  })

  it('does not flag "Built 2015"', () => {
    expect(hasHouseLotNumber('Built 2015')).toBe(false)
    expect(maybeWarnHouseLot('Built 2015')).toBeNull()
  })

  it('flags "Blk 5 Lot 3"', () => {
    expect(hasHouseLotNumber('Blk 5 Lot 3')).toBe(true)
    expect(maybeWarnHouseLot('Blk 5 Lot 3')).not.toBeNull()
  })
})

describe('maybeWarnHouseLot', () => {
  it('returns warning message for house/lot numbers', () => {
    const warning = maybeWarnHouseLot('blk 123 main street')
    expect(warning).toBe(
      'This looks like it may contain a house or lot number. The public site must show subdivision-level locations only.',
    )
  })

  it('returns null for normal text', () => {
    const warning = maybeWarnHouseLot('normal description without numbers')
    expect(warning).toBeNull()
  })

  it('returns null for empty string', () => {
    const warning = maybeWarnHouseLot('')
    expect(warning).toBeNull()
  })
})
