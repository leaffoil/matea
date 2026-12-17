import { describe, expect, it } from 'vitest'
import { buildImagePath } from './paths'

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const PATH_PATTERN = new RegExp(`^${UUID}/${UUID}/${UUID}\\.webp$`)

const AGENT = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const PROPERTY = 'a0000000-0000-0000-0000-000000000001'

describe('buildImagePath', () => {
  it('matches the exact UUID/UUID/UUID.webp storage policy pattern', () => {
    expect(buildImagePath(AGENT, PROPERTY)).toMatch(PATH_PATTERN)
  })

  it('uses a fresh random slash-separated filename every call', () => {
    const first = buildImagePath(AGENT, PROPERTY)
    const second = buildImagePath(AGENT, PROPERTY)
    expect(first).not.toBe(second)
    expect(first).not.toContain('original')
    expect(first.startsWith(`${AGENT}/${PROPERTY}/`)).toBe(true)
  })
})
