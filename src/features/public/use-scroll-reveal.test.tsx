// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useScrollReveal } from './use-scroll-reveal'

const originalMatchMedia = window.matchMedia
const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = []
  observed: Element[] = []
  unobserved: Element[] = []
  disconnected = false
  callback: IntersectionObserverCallback

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback
    FakeIntersectionObserver.instances.push(this)
  }

  observe(element: Element) {
    this.observed.push(element)
  }

  unobserve(element: Element) {
    this.unobserved.push(element)
  }

  disconnect() {
    this.disconnected = true
  }

  takeRecords() {
    return []
  }

  root = null
  rootMargin = ''
  thresholds = []
}

function RevealFixture() {
  useScrollReveal()
  return (
    <>
      <div data-testid="above" data-reveal />
      <div data-testid="below" data-reveal />
    </>
  )
}

beforeEach(() => {
  FakeIntersectionObserver.instances = []
  Object.defineProperty(window, 'IntersectionObserver', {
    configurable: true,
    writable: true,
    value: FakeIntersectionObserver,
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockReturnValue({ matches: false }),
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const top = this.dataset.testid === 'below' ? window.innerHeight + 200 : 0
    return {
      top,
      bottom: top + 100,
      left: 0,
      right: 100,
      width: 100,
      height: 100,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Object.defineProperty(window, 'IntersectionObserver', {
    configurable: true,
    writable: true,
    value: undefined,
  })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  })
  HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect
})

describe('useScrollReveal', () => {
  it('fades below-fold sections once when they scroll into view', () => {
    render(<RevealFixture />)
    const above = screen.getByTestId('above')
    const below = screen.getByTestId('below')
    expect(above.dataset.revealState).toBe('visible')
    expect(below.dataset.revealState).toBe('hidden')

    const observer = FakeIntersectionObserver.instances[0]
    expect(observer.observed).toEqual([below])

    act(() => {
      observer.callback(
        [{ target: below, isIntersecting: true } as unknown as IntersectionObserverEntry],
        observer as unknown as IntersectionObserver,
      )
    })

    expect(below.dataset.revealState).toBe('visible')
    expect(observer.unobserved).toEqual([below])
  })

  it('leaves content visible and skips observation when reduced motion is requested', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    })
    render(<RevealFixture />)

    expect(screen.getByTestId('above').dataset.revealState).toBeUndefined()
    expect(screen.getByTestId('below').dataset.revealState).toBeUndefined()
    expect(FakeIntersectionObserver.instances).toHaveLength(0)
  })

  it('leaves content visible when IntersectionObserver is unavailable', () => {
    Object.defineProperty(window, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: undefined,
    })
    render(<RevealFixture />)

    expect(screen.getByTestId('below').dataset.revealState).toBeUndefined()
  })
})
