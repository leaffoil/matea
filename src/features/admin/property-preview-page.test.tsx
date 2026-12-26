// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ session: { user: { id: 'user-1' } }, loading: false }),
}))

vi.mock('@/features/auth/use-current-agent', () => ({
  useCurrentAgent: () => ({
    data: { id: 'agent-1', full_name: 'Agent Smith', is_active: true },
    isPending: false,
  }),
}))

vi.mock('@/features/properties/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/properties/api')>()
  return { ...actual, useProperty: vi.fn() }
})

vi.mock('@/features/properties/media/api', () => ({
  useImages: () => ({ data: [], isPending: false, isError: false }),
}))

vi.mock('@/features/properties/media/use-signed-image', () => ({
  useSignedImageUrls: () => ({}),
}))

vi.mock('./admin-layout', () => ({
  AdminLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}))

import type { PropertyDetail } from '@/features/properties/api'
import { useProperty } from '@/features/properties/api'
import { PropertyPreviewPage } from './property-preview-page'

const mockProperty = vi.mocked(useProperty)

const detail: PropertyDetail = {
  id: 'property-1',
  agent_id: 'agent-1',
  title: 'Sea View House',
  slug: 'sea-view-house',
  status: 'draft',
  listing_type: 'sale',
  property_type: 'house_and_lot',
  price: 1500000,
  price_period: null,
  furnishing: null,
  property_condition: null,
  description: null,
  bedrooms: null,
  bathrooms: null,
  parking_slots: null,
  floor_area_sqm: null,
  lot_area_sqm: null,
  province: null,
  city: 'Makati',
  barangay: null,
  area_name: 'Poblacion',
  latitude: null,
  longitude: null,
  amenities: [],
  youtube_video_id: 'dQw4w9WgXcQ',
  updated_at: '2026-12-23T00:00:00.000Z',
}

function setProperty(overrides: Partial<PropertyDetail> = {}) {
  mockProperty.mockReturnValue({
    data: { ...detail, ...overrides },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useProperty>)
}

function renderPage() {
  const router = createMemoryRouter(
    [{ path: '/admin/properties/:id/preview', element: <PropertyPreviewPage /> }],
    { initialEntries: ['/admin/properties/property-1/preview'] },
  )
  render(<RouterProvider router={router} />)
}

beforeEach(() => {
  mockProperty.mockReset()
  setProperty()
})

afterEach(() => {
  cleanup()
})

describe('PropertyPreviewPage', () => {
  it('embeds the YouTube video and keeps the external link', () => {
    renderPage()

    const iframe = document.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    expect(iframe?.getAttribute('title')).toBe('Sea View House video')
    expect(iframe?.getAttribute('loading')).toBe('lazy')
    expect(iframe?.getAttribute('allow')).toBe(
      'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture',
    )
    expect(iframe?.hasAttribute('allowfullscreen')).toBe(true)
    expect(iframe?.className).toContain('aspect-video')
    expect(screen.getByRole('link', { name: 'Watch on YouTube' }).getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    )
  })

  it('shows nothing extra when there is no video ID', () => {
    setProperty({ youtube_video_id: null })
    renderPage()

    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Video' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Watch on YouTube' })).toBeNull()
  })

  it('does not render an embed for an invalid video ID', () => {
    setProperty({ youtube_video_id: 'not-a-valid-id' })
    renderPage()

    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Video' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Watch on YouTube' })).toBeNull()
  })
})
