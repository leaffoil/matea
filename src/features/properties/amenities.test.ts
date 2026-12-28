import { describe, expect, it } from 'vitest'
import { normalizeAmenitiesForForm } from './amenities'

describe('normalizeAmenitiesForForm', () => {
  it('maps known legacy labels to canonical keys', () => {
    expect(
      normalizeAmenitiesForForm(['Clubhouse', 'Playground', 'Swimming pool', '24/7 security']),
    ).toEqual(['clubhouse', 'playground', 'swimming_pool', 'security_24h'])
  })

  it('keeps unrecognized legacy amenities unchanged', () => {
    expect(
      normalizeAmenitiesForForm([
        'Clubhouse',
        'Playground',
        'Swimming pool',
        'Basketball court',
        'Green spaces',
        'Gated entrance',
        '24/7 security',
        'Wide concrete roads',
        'Underground drainage',
      ]),
    ).toEqual([
      'clubhouse',
      'playground',
      'swimming_pool',
      'Basketball court',
      'Green spaces',
      'Gated entrance',
      'security_24h',
      'Wide concrete roads',
      'Underground drainage',
    ])
  })
})
