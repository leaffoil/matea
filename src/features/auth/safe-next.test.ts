import { describe, it, expect } from 'vitest'
import { safeNext } from './safe-next'

describe('safeNext', () => {
  it('never returns the login page or off-site URLs as a return path', () => {
    expect(safeNext('/admin/login')).toBe('/admin')
    expect(safeNext('/admin/login?next=/admin/login')).toBe('/admin')
    expect(safeNext('/admin/login/')).toBe('/admin')
    expect(safeNext('https://evil.example')).toBe('/admin')
    expect(safeNext('//evil.example')).toBe('/admin')
    expect(safeNext('/admin/properties')).toBe('/admin/properties')
  })
})
