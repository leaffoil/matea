// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useImages: vi.fn(),
  useUploadImage: vi.fn(),
  useDeleteImage: vi.fn(),
  useReorderImages: vi.fn(),
  useUpdateAltText: vi.fn(),
  useCurrentAgent: vi.fn(),
}))

vi.mock('@/features/auth/use-current-agent', () => ({
  useCurrentAgent: mocks.useCurrentAgent,
}))

vi.mock('./use-signed-image', () => ({
  useSignedImageUrl: () => null,
}))

vi.mock('./api', () => ({
  useImages: mocks.useImages,
  useUploadImage: mocks.useUploadImage,
  useDeleteImage: mocks.useDeleteImage,
  useReorderImages: mocks.useReorderImages,
  useUpdateAltText: mocks.useUpdateAltText,
}))

import { PhotosSection } from './photos-section'

const uploadMutateAsync = vi.fn()
const createImageBitmapMock = vi.fn()

function imageFile(name = 'photo.png', type = 'image/png') {
  return new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, { type })
}

function fileTransfer(files: File[]) {
  return {
    files,
    items: files.map((file) => ({
      kind: 'file',
      type: file.type,
      getAsFile: () => file,
    })),
    types: files.length > 0 ? ['Files'] : [],
    getData: () => '',
  }
}

function linkTransfer(types: string[], text = '') {
  return {
    files: [],
    items: [],
    types,
    getData: (type: string) => (type === 'text/plain' ? text : ''),
  }
}

function dispatchPaste(clipboardData: unknown) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: clipboardData })
  act(() => {
    document.body.dispatchEvent(event)
  })
  return event
}

const sampleImage = {
  id: 'image-1',
  property_id: 'property-1',
  storage_path: 'agent-1/property-1/photo.webp',
  alt_text: null,
  sort_order: 0,
  is_cover: true,
}

function setImages(images: unknown[]) {
  mocks.useImages.mockReturnValue({
    data: images,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  })
}

function renderSection() {
  const { container } = render(<PhotosSection propertyId="property-1" />)
  const section = container.querySelector('section')
  if (!section) throw new Error('Photos section did not render')
  return { section }
}

beforeEach(() => {
  vi.clearAllMocks()
  uploadMutateAsync.mockReset()
  uploadMutateAsync.mockResolvedValue('uploaded-path')
  mocks.useCurrentAgent.mockReturnValue({ data: { id: 'agent-1' } })
  setImages([])
  mocks.useUploadImage.mockReturnValue({
    mutateAsync: uploadMutateAsync,
    isPending: false,
  })
  mocks.useDeleteImage.mockReturnValue({ mutate: vi.fn(), isPending: false, error: null })
  mocks.useReorderImages.mockReturnValue({ mutate: vi.fn(), isPending: false, error: null })
  mocks.useUpdateAltText.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    error: null,
  })
  createImageBitmapMock.mockReset()
  createImageBitmapMock.mockResolvedValue({
    width: 1600,
    height: 1200,
    close: vi.fn(),
  })
  vi.stubGlobal('createImageBitmap', createImageBitmapMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('PhotosSection paste and drop uploads', () => {
  it('shows the drag and paste hint and keeps the file picker', async () => {
    renderSection()
    expect(screen.getByText('Drag photos here, or paste an image (Ctrl+V)')).toBeTruthy()

    const input = screen.getByLabelText('Upload photos')
    fireEvent.change(input, { target: { files: [imageFile('picker.png')] } })
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    expect((uploadMutateAsync.mock.calls[0][0] as File).name).toBe('picker.png')
  })

  it('uploads a pasted image with a safe unique name', async () => {
    renderSection()

    const first = dispatchPaste(fileTransfer([imageFile('image.png')]))
    expect(first.defaultPrevented).toBe(true)
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.getByText(/Uploaded/)).toBeTruthy())

    dispatchPaste(fileTransfer([imageFile('image.png')]))
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(2))

    const firstName = (uploadMutateAsync.mock.calls[0][0] as File).name
    const secondName = (uploadMutateAsync.mock.calls[1][0] as File).name
    expect(firstName).not.toBe('image.png')
    expect(firstName).not.toBe(secondName)
    expect(firstName).toMatch(/^pasted-[0-9a-f-]+\.png$/)
    expect(secondName).toMatch(/^pasted-[0-9a-f-]+\.png$/)
  })

  it('uploads multiple dropped images', async () => {
    const { section } = renderSection()
    const files = [imageFile('a.png'), imageFile('b.jpg', 'image/jpeg')]

    const notPrevented = fireEvent.drop(section, { dataTransfer: fileTransfer(files) })
    expect(notPrevented).toBe(false)
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(2))
    expect(uploadMutateAsync.mock.calls.map(([file]) => (file as File).name)).toEqual([
      'a.png',
      'b.jpg',
    ])
  })

  it('uploads a pasted image even when an input has focus', async () => {
    setImages([sampleImage])
    renderSection()
    const input = screen.getByLabelText('Alt text')
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: fileTransfer([imageFile('image.png')]),
    })

    await act(async () => {
      input.dispatchEvent(event)
    })

    expect(event.defaultPrevented).toBe(true)
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
  })

  it('highlights the section while dragging photos over it', () => {
    const { section } = renderSection()
    fireEvent.dragEnter(section, {
      dataTransfer: { files: [], items: [], types: ['Files'], getData: () => '' },
    })

    expect(section.className).toContain('ring-2')
    expect(screen.getByText('Drop photos here to upload.')).toBeTruthy()

    fireEvent.dragLeave(section, {
      dataTransfer: { files: [], items: [], types: ['Files'], getData: () => '' },
    })
    expect(section.className).not.toContain('ring-2')
  })

  it('shows a paste message for HTML or URL without fetching it', () => {
    renderSection()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const event = dispatchPaste(linkTransfer(['text/html']))
    expect(event.defaultPrevented).toBe(true)
    expect(screen.getByText('Copy the image itself, not its link.')).toBeTruthy()
    expect(uploadMutateAsync).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()

    fetchSpy.mockRestore()
  })

  it('shows a drop message for a URL or HTML without a file', () => {
    const { section } = renderSection()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const notPrevented = fireEvent.drop(section, {
      dataTransfer: linkTransfer(['text/uri-list'], 'https://example.com/photo.png'),
    })
    expect(notPrevented).toBe(false)
    expect(
      screen.getByText("Couldn't get the image. Use Copy image and press Ctrl+V instead."),
    ).toBeTruthy()
    expect(uploadMutateAsync).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()

    fetchSpy.mockRestore()
  })

  it('shows the upload error for non-image files', async () => {
    uploadMutateAsync.mockRejectedValueOnce(new Error("That file isn't a JPEG, PNG or WebP photo."))
    const { section } = renderSection()
    const notes = new File(['not an image'], 'notes.txt', { type: 'text/plain' })

    fireEvent.drop(section, { dataTransfer: fileTransfer([notes]) })
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(screen.getByText(/That file isn't a JPEG, PNG or WebP photo/)).toBeTruthy(),
    )
  })

  it('does not intercept text paste in inputs or textareas', () => {
    setImages([sampleImage])
    renderSection()
    const input = screen.getByLabelText('Alt text') as HTMLInputElement
    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)

    const inputEvent = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(inputEvent, 'clipboardData', {
      value: linkTransfer(['text/plain'], 'plain text'),
    })
    input.dispatchEvent(inputEvent)

    const textareaEvent = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(textareaEvent, 'clipboardData', {
      value: linkTransfer(['text/plain'], 'plain text'),
    })
    textarea.dispatchEvent(textareaEvent)

    expect(inputEvent.defaultPrevented).toBe(false)
    expect(textareaEvent.defaultPrevented).toBe(false)
    expect(uploadMutateAsync).not.toHaveBeenCalled()
    expect(screen.queryByText('Copy the image itself, not its link.')).toBeNull()

    textarea.remove()
  })

  it('prevents overlapping uploads while one is in progress', async () => {
    let resolveUpload: (value: string) => void = () => {}
    uploadMutateAsync.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve
        }),
    )
    renderSection()

    dispatchPaste(fileTransfer([imageFile('image.png')]))
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    dispatchPaste(fileTransfer([imageFile('image.png')]))

    expect(uploadMutateAsync).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Please wait for the current upload to finish.')).toBeTruthy()

    resolveUpload('uploaded-path')
    await waitFor(() => expect(screen.getByText(/Uploaded/)).toBeTruthy())
  })

  it('warns for a low-resolution picked photo and uploads only after confirmation', async () => {
    createImageBitmapMock.mockResolvedValueOnce({ width: 640, height: 480, close: vi.fn() })
    renderSection()

    fireEvent.change(screen.getByLabelText('Upload photos'), {
      target: { files: [imageFile('small.png')] },
    })

    const warning = await screen.findByRole('alert')
    expect(warning.textContent).toContain('small.png: 640 × 480 px')
    expect(uploadMutateAsync).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Upload anyway' }))
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    expect((uploadMutateAsync.mock.calls[0][0] as File).name).toBe('small.png')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lets a low-resolution dropped photo be canceled', async () => {
    createImageBitmapMock.mockResolvedValueOnce({ width: 500, height: 375, close: vi.fn() })
    const { section } = renderSection()

    fireEvent.drop(section, { dataTransfer: fileTransfer([imageFile('tiny.png')]) })

    const warning = await screen.findByRole('alert')
    expect(warning.textContent).toContain('tiny.png: 500 × 375 px')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(uploadMutateAsync).not.toHaveBeenCalled()
  })

  it('warns for a low-resolution pasted photo with its original file name', async () => {
    createImageBitmapMock.mockResolvedValueOnce({ width: 320, height: 240, close: vi.fn() })
    renderSection()

    const event = dispatchPaste(fileTransfer([imageFile('clip.png')]))
    expect(event.defaultPrevented).toBe(true)

    const warning = await screen.findByRole('alert')
    expect(warning.textContent).toContain('clip.png: 320 × 240 px')
    expect(uploadMutateAsync).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Upload anyway' }))
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    expect((uploadMutateAsync.mock.calls[0][0] as File).name).toMatch(/^pasted-[0-9a-f-]+\.png$/)
  })

  it('does not warn when the longest edge is exactly 1000px', async () => {
    createImageBitmapMock.mockResolvedValueOnce({ width: 1000, height: 600, close: vi.fn() })
    renderSection()

    fireEvent.change(screen.getByLabelText('Upload photos'), {
      target: { files: [imageFile('ok.png')] },
    })

    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('respects the 20-photo limit for dropped files', async () => {
    const existing = Array.from({ length: 19 }, (_, index) => ({
      ...sampleImage,
      id: `image-${index}`,
      storage_path: `agent-1/property-1/photo-${index}.webp`,
      sort_order: index,
      is_cover: index === 0,
    }))
    setImages(existing)
    const { section } = renderSection()

    fireEvent.drop(section, {
      dataTransfer: fileTransfer([imageFile('a.png'), imageFile('b.png')]),
    })
    await waitFor(() => expect(uploadMutateAsync).toHaveBeenCalledTimes(1))
    expect(screen.getByText('A listing can have at most 20 photos.')).toBeTruthy()
  })
})
