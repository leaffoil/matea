// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { createMutateAsync, updateMutateAsync } = vi.hoisted(() => ({
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
}))

vi.mock('@/features/auth/use-current-agent', () => ({
  useCurrentAgent: () => ({
    data: { id: 'agent-1', full_name: 'Agent Smith', is_active: true },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))

vi.mock('@/features/properties/api', () => ({
  useCreateProperty: () => ({ mutateAsync: createMutateAsync }),
  useUpdateProperty: () => ({ mutateAsync: updateMutateAsync }),
  useProperty: vi.fn(),
  useSetPropertyStatus: vi.fn(),
}))

vi.mock('@/features/properties/media/photos-section', () => ({
  PhotosSection: () => <div>Photos section</div>,
}))

vi.mock('./delete-listing-action', () => ({
  DeleteListingAction: () => <div>Delete action</div>,
}))

import type { PropertyDetail } from '@/features/properties/api'
import { useProperty, useSetPropertyStatus } from '@/features/properties/api'
import { VIDEO_SAVE_ERROR_MESSAGE } from '@/features/properties/errors'
import { CreatePropertyPage } from './create-property-page'
import { EditPropertyPage } from './edit-property-page'

const mockProperty = vi.mocked(useProperty)
const mockSetStatus = vi.mocked(useSetPropertyStatus)

const VIDEO_ID = 'dQw4w9WgXcQ'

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
  youtube_video_id: null,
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

beforeEach(() => {
  createMutateAsync.mockReset()
  updateMutateAsync.mockReset()
  mockProperty.mockReset()
  mockSetStatus.mockReset()
  setProperty()
  mockSetStatus.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useSetPropertyStatus>)
})

afterEach(() => {
  cleanup()
})

describe('CreatePropertyPage video save', () => {
  it('navigates to the edit page with a video error when the inserted row ID mismatches', async () => {
    createMutateAsync.mockResolvedValue({ id: 'created-1', youtube_video_id: 'abcdefghijk' })
    setProperty({ id: 'created-1' })

    const router = createMemoryRouter(
      [
        { path: '/admin/properties/new', element: <CreatePropertyPage /> },
        { path: '/admin/properties/:id/edit', element: <EditPropertyPage /> },
      ],
      { initialEntries: ['/admin/properties/new'] },
    )
    render(<RouterProvider router={router} />)

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Sea View House' } })
    fireEvent.change(screen.getByLabelText('YouTube link or video ID'), {
      target: { value: `https://www.youtube.com/watch?v=${VIDEO_ID}` },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save property' }))

    expect(
      await screen.findByRole('heading', { name: 'Edit property' }, { timeout: 5000 }),
    ).toBeTruthy()
    await waitFor(
      () => expect(router.state.location.pathname).toBe('/admin/properties/created-1/edit'),
      { timeout: 5000 },
    )
    expect(router.state.location.search).toBe('?new=1')
    expect(screen.getByText(VIDEO_SAVE_ERROR_MESSAGE)).toBeTruthy()
    expect(createMutateAsync).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Save property' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy()
  })

  it('clears the top-of-page Video saved state after the video field changes', async () => {
    setProperty({ id: 'property-1', youtube_video_id: VIDEO_ID })

    const router = createMemoryRouter(
      [{ path: '/admin/properties/:id/edit', element: <EditPropertyPage /> }],
      {
        initialEntries: [
          {
            pathname: '/admin/properties/property-1/edit',
            state: { videoSaved: true },
          },
        ],
      },
    )
    render(<RouterProvider router={router} />)

    expect(screen.getByText('Video saved')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('YouTube link or video ID'), {
      target: { value: 'https://youtu.be/abcdefghijk' },
    })

    await waitFor(() => expect(screen.queryByText('Video saved')).toBeNull())
  })
})
