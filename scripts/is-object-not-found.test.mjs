import { describe, expect, it } from 'vitest'
import { isObjectNotFound } from './is-object-not-found.mjs'

const response = (status) => ({ status })

describe('isObjectNotFound', () => {
  it('accepts NoSuchKey and statusCode 404 on HTTP 400 or 404', () => {
    expect(
      isObjectNotFound(
        response(400),
        JSON.stringify({ code: 'NoSuchKey', statusCode: '404' }),
      ),
    ).toBe(true)
    expect(isObjectNotFound(response(404), JSON.stringify({ code: 'NoSuchKey' }))).toBe(true)
    expect(isObjectNotFound(response(400), JSON.stringify({ statusCode: 404 }))).toBe(true)
  })

  it('rejects a bare 400/404 or any other body', () => {
    expect(isObjectNotFound(response(400), '')).toBe(false)
    expect(isObjectNotFound(response(404), 'not json')).toBe(false)
    expect(isObjectNotFound(response(400), JSON.stringify({ code: 'Other' }))).toBe(false)
    expect(isObjectNotFound(response(404), JSON.stringify({ statusCode: 200 }))).toBe(false)
    expect(isObjectNotFound(response(500), JSON.stringify({ code: 'NoSuchKey' }))).toBe(false)
    expect(isObjectNotFound(response(200), JSON.stringify({ code: 'NoSuchKey' }))).toBe(false)
  })
})
