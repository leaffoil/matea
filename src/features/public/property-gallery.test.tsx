// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/media/api', () => ({
  getPublicImageUrl: async (path: string) => `https://cdn.test/${path}`,
  getOwnerImageUrl: async (path: string) => `https://cdn.test/owner/${path}`,
}))

import type { PublicPropertyImage } from './api'
import { PropertyGallery } from './property-gallery'

function makeImages(count: number): PublicPropertyImage[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `i${index + 1}`,
    storage_path: `p1/photo-${index + 1}.webp`,
    sort_order: index,
    alt_text: `Photo ${index + 1}`,
    is_cover: index === 0,
  }))
}

function stageFor(element: HTMLElement): HTMLElement {
  return element.parentElement!.parentElement!
}

function swipe(target: HTMLElement, fromX: number, fromY: number, toX: number, toY: number) {
  fireEvent.touchStart(target, { touches: [{ clientX: fromX, clientY: fromY }] })
  fireEvent.touchEnd(target, {
    changedTouches: [{ clientX: toX, clientY: toY }],
  })
}

let backSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  backSpy = vi.spyOn(window.history, 'back').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  backSpy.mockRestore()
  window.history.replaceState(null, '')
})

describe('PropertyGallery', () => {
  it('shows a slide counter and swipes horizontally between photos only', async () => {
    render(<PropertyGallery images={makeImages(3)} title="Test Listing" videoId={null} />)
    const first = (await screen.findAllByAltText('Photo 1'))[0]
    const stage = stageFor(first)

    expect(screen.getByText('1 / 3')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
    expect((await screen.findAllByAltText('Photo 2'))[0].className).toContain('opacity-100')
    expect(screen.getByText('2 / 3')).toBeTruthy()

    swipe(stage, 100, 100, 220, 110)
    expect(screen.getByText('1 / 3')).toBeTruthy()
    expect(first.className).toContain('opacity-100')

    swipe(stage, 220, 100, 100, 110)
    expect(screen.getByText('2 / 3')).toBeTruthy()

    swipe(stage, 100, 100, 140, 240)
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })

  it('keeps the video first without autoplay and ignores swipes on its slide', async () => {
    render(<PropertyGallery images={makeImages(2)} title="Test Listing" videoId="dQw4w9WgXcQ" />)
    const iframe = document.querySelector('iframe')!
    expect(iframe.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    expect(iframe.getAttribute('src')).not.toContain('autoplay')
    expect(screen.getByText('1 / 3')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Open photo full screen' })).toBeNull()

    swipe(stageFor(iframe), 220, 100, 60, 105)
    expect(document.querySelector('iframe')).toBeTruthy()
    expect(screen.getByText('1 / 3')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show photo 1 of 2' }))
    expect(await screen.findByRole('button', { name: 'Open photo full screen' })).toBeTruthy()
    expect(screen.getByText('2 / 3')).toBeTruthy()
  })

  it('opens a full-screen photo with zoom, navigates photos and closes with Escape', async () => {
    render(<PropertyGallery images={makeImages(3)} title="Test Listing" videoId={null} />)
    await screen.findAllByAltText('Photo 1')
    const opener = screen.getByRole('button', { name: 'Open photo full screen' })
    opener.focus()
    fireEvent.click(opener)

    const dialog = screen.getByRole('dialog', { name: 'Photo 1 of 3 full screen' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    const close = within(dialog).getByRole('button', { name: 'Close' })
    expect(document.activeElement).toBe(close)

    const image = within(dialog).getByAltText('Photo 1')
    expect(image.style.transform).toContain('scale(1)')
    expect(within(dialog).getByText('100%')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }))
    expect(within(dialog).getByAltText('Photo 1').style.transform).toContain('scale(1.5)')
    expect(within(dialog).getByText('150%')).toBeTruthy()
    fireEvent.click(within(dialog).getByText('Reset'))
    expect(within(dialog).getByAltText('Photo 1').style.transform).toContain('scale(1)')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }))
    expect(screen.getByRole('dialog', { name: 'Photo 2 of 3 full screen' })).toBeTruthy()
    expect(within(dialog).getByAltText('Photo 2')).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect(backSpy).toHaveBeenCalledTimes(1)
  })

  it('closes from the Close button, the Back button and traps Tab focus', async () => {
    render(<PropertyGallery images={makeImages(3)} title="Test Listing" videoId={null} />)
    await screen.findAllByAltText('Photo 1')
    const opener = screen.getByRole('button', { name: 'Open photo full screen' })
    opener.focus()
    const pushSpy = vi.spyOn(window.history, 'pushState')

    fireEvent.click(opener)
    expect(pushSpy).toHaveBeenCalledWith(expect.objectContaining({ mateaPhotoLightbox: true }), '')
    pushSpy.mockRestore()

    let dialog = screen.getByRole('dialog')
    const buttons = within(dialog)
      .getAllByRole('button')
      .filter((button) => !(button as HTMLButtonElement).disabled)
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    expect(document.activeElement).toBe(first)

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(backSpy).toHaveBeenCalledTimes(1)

    opener.focus()
    fireEvent.click(opener)
    dialog = await screen.findByRole('dialog')
    expect(dialog).toBeTruthy()
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(opener)
  })
})
