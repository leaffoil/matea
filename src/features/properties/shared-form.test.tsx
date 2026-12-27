// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SavedPropertyRow } from './api'
import { SAVE_ERROR_MESSAGE, VIDEO_SAVE_ERROR_MESSAGE } from './errors'
import type { PropertyFormValues } from './schema'
import { SharedForm } from './shared-form'

const VIDEO_ID = 'dQw4w9WgXcQ'
const VIDEO_URL = `https://www.youtube.com/watch?v=${VIDEO_ID}`

function fillTitle() {
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Sea View House' } })
}

function youtubeInput() {
  return screen.getByLabelText('YouTube link or video ID') as HTMLInputElement
}

afterEach(() => {
  cleanup()
})

describe('SharedForm video section', () => {
  it('shows nothing extra when the video field is empty', () => {
    render(
      <SharedForm onSave={vi.fn(async () => ({ id: 'property-1', youtube_video_id: null }))} />,
    )

    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByText('Video link recognized')).toBeNull()
    expect(screen.queryByText('Saved')).toBeNull()
    expect(screen.queryByText('Not saved yet')).toBeNull()
    expect(screen.queryByText("This doesn't look like a YouTube link")).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove video' })).toBeNull()
  })

  it('recognizes a valid link or ID and embeds the player', () => {
    render(
      <SharedForm onSave={vi.fn(async () => ({ id: 'property-1', youtube_video_id: VIDEO_ID }))} />,
    )

    fireEvent.change(youtubeInput(), { target: { value: VIDEO_URL } })

    expect(screen.getByText('Video link recognized')).toBeTruthy()
    expect(screen.getByText('Not saved yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove video' })).toBeTruthy()
    const iframe = document.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toBe(`https://www.youtube-nocookie.com/embed/${VIDEO_ID}`)
    expect(iframe?.getAttribute('loading')).toBe('lazy')
    expect(iframe?.hasAttribute('allowfullscreen')).toBe(true)
  })

  it('accepts a bare 11-character video ID', () => {
    render(
      <SharedForm onSave={vi.fn(async () => ({ id: 'property-1', youtube_video_id: VIDEO_ID }))} />,
    )

    fireEvent.change(youtubeInput(), { target: { value: VIDEO_ID } })

    expect(document.querySelector('iframe')?.getAttribute('src')).toBe(
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
    )
  })

  it('shows an inline error for an invalid link', () => {
    render(
      <SharedForm onSave={vi.fn(async () => ({ id: 'property-1', youtube_video_id: null }))} />,
    )

    fireEvent.change(youtubeInput(), { target: { value: 'not-a-youtube-link' } })

    expect(screen.getByText("This doesn't look like a YouTube link")).toBeTruthy()
    expect(youtubeInput().getAttribute('aria-invalid')).toBe('true')
    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByText('Video link recognized')).toBeNull()
  })

  it('shows a reopened saved video as Saved', () => {
    render(
      <SharedForm
        defaultValues={{ youtube_video_id: `https://youtu.be/${VIDEO_ID}` }}
        onSave={vi.fn(async () => ({ id: 'property-1', youtube_video_id: VIDEO_ID }))}
      />,
    )

    expect(screen.getByText('Video link recognized')).toBeTruthy()
    expect(screen.getByText('Saved')).toBeTruthy()
    expect(screen.queryByText('Not saved yet')).toBeNull()
    expect(document.querySelector('iframe')?.getAttribute('src')).toBe(
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
    )
  })

  it('saves without a video and shows Changes saved', async () => {
    const onSave = vi.fn<(values: PropertyFormValues) => Promise<SavedPropertyRow>>(async () => ({
      id: 'property-1',
      youtube_video_id: null,
    }))

    render(<SharedForm onSave={onSave} />)

    fillTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(await screen.findByText('Changes saved')).toBeTruthy()
    expect(screen.queryByText('Video saved')).toBeNull()
    expect(screen.queryByText('Video removed')).toBeNull()
  })

  it('removes the video field, saves the cleared value, and shows Video removed', async () => {
    const onSave = vi.fn<(values: PropertyFormValues) => Promise<SavedPropertyRow>>(async () => ({
      id: 'property-1',
      youtube_video_id: null,
    }))

    render(
      <SharedForm
        defaultValues={{ youtube_video_id: `https://youtu.be/${VIDEO_ID}` }}
        onSave={onSave}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Remove video' }))

    expect(youtubeInput().value).toBe('')
    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Remove video' })).toBeNull()

    fillTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(await screen.findByText('Video removed')).toBeTruthy()
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0].youtube_video_id).toBe('')
    expect(screen.queryByText('Video saved')).toBeNull()
    expect(screen.queryByText('Changes saved')).toBeNull()
  })

  it('shows Video saved after a successful save returns the expected ID', async () => {
    const onSave = vi.fn(async () => ({ id: 'property-1', youtube_video_id: VIDEO_ID }))
    const onSaved = vi.fn()

    render(<SharedForm onSave={onSave} onSaved={onSaved} />)

    fillTitle()
    fireEvent.change(youtubeInput(), { target: { value: VIDEO_URL } })
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(await screen.findByText('Video saved')).toBeTruthy()
    expect(screen.queryByText('Changes saved')).toBeNull()
    expect(screen.queryByText('Video removed')).toBeNull()
    expect(screen.getByText('Saved')).toBeTruthy()
    expect(onSaved).toHaveBeenCalledWith({ id: 'property-1', youtube_video_id: VIDEO_ID }, VIDEO_ID)
  })

  it('clears the saved message when any field changes', async () => {
    const onSave = vi.fn(async () => ({ id: 'property-1', youtube_video_id: null }))
    const onFieldChange = vi.fn()

    render(<SharedForm onSave={onSave} onFieldChange={onFieldChange} />)

    fillTitle()
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))
    expect(await screen.findByText('Changes saved')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New title' } })

    expect(screen.queryByText('Changes saved')).toBeNull()
    expect(onFieldChange).toHaveBeenCalled()
  })

  it('shows an error and keeps the typed value when save fails', async () => {
    const onSave = vi.fn(async () => {
      throw new Error('network down')
    })

    render(<SharedForm onSave={onSave} />)

    fillTitle()
    fireEvent.change(youtubeInput(), { target: { value: VIDEO_URL } })
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(await screen.findByText(SAVE_ERROR_MESSAGE)).toBeTruthy()
    expect(youtubeInput().value).toBe(VIDEO_URL)
    expect(screen.queryByText('Video saved')).toBeNull()
    expect(screen.getByText('Not saved yet')).toBeTruthy()
  })

  it('shows an error and keeps the typed value when the returned ID does not match', async () => {
    const onSave = vi.fn(async () => ({
      id: 'property-1',
      youtube_video_id: 'abcdefghijk',
    }))
    const onSaved = vi.fn()

    render(<SharedForm onSave={onSave} onSaved={onSaved} />)

    fillTitle()
    fireEvent.change(youtubeInput(), { target: { value: VIDEO_URL } })
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(await screen.findByText(VIDEO_SAVE_ERROR_MESSAGE)).toBeTruthy()
    expect(youtubeInput().value).toBe(VIDEO_URL)
    expect(screen.queryByText('Video saved')).toBeNull()
    expect(screen.getByText('Not saved yet')).toBeTruthy()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
