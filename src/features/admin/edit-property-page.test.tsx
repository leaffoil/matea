// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/api', () => ({
  useProperty: vi.fn(),
  useUpdateProperty: vi.fn(),
  useSetPropertyStatus: vi.fn(),
}))

vi.mock('@/features/properties/media/photos-section', () => ({
  PhotosSection: () => <div>Photos section</div>,
}))

vi.mock('@/features/properties/shared-form', () => ({
  SharedForm: vi.fn(() => <div>Property form</div>),
}))

vi.mock('./delete-listing-action', () => ({
  DeleteListingAction: ({ property }: { property: { title: string } }) => (
    <div>Delete action for {property.title}</div>
  ),
}))

import type { PropertyDetail } from '@/features/properties/api'
import { useProperty, useSetPropertyStatus, useUpdateProperty } from '@/features/properties/api'
import { SharedForm } from '@/features/properties/shared-form'
import { EditPropertyPage } from './edit-property-page'

const mockProperty = vi.mocked(useProperty)
const mockUpdateProperty = vi.mocked(useUpdateProperty)
const mockSetStatus = vi.mocked(useSetPropertyStatus)
const mockSharedForm = vi.mocked(SharedForm)

const detail: PropertyDetail = {
  id: 'property-1',
  agent_id: 'agent-1',
  title: 'Sea View House',
  slug: 'sea-view-house',
  status: 'archived',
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

beforeEach(() => {
  mockProperty.mockReset()
  mockUpdateProperty.mockReset()
  mockSetStatus.mockReset()
  mockSharedForm.mockClear()
  mockProperty.mockReturnValue({
    data: detail,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useProperty>)
  mockUpdateProperty.mockReturnValue({
    mutateAsync: vi.fn(),
  } as unknown as ReturnType<typeof useUpdateProperty>)
  mockSetStatus.mockReturnValue({
    mutateAsync: vi.fn(),
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useSetPropertyStatus>)
})

afterEach(() => {
  cleanup()
})

describe('EditPropertyPage', () => {
  it('renders the delete action with the loaded listing', () => {
    const router = createMemoryRouter(
      [{ path: '/admin/properties/:id/edit', element: <EditPropertyPage /> }],
      { initialEntries: ['/admin/properties/property-1/edit'] },
    )
    render(<RouterProvider router={router} />)

    expect(screen.getByText('Delete action for Sea View House')).toBeTruthy()
  })

  it('maps known legacy amenities and keeps unrecognized ones when loading the form', () => {
    mockProperty.mockReturnValue({
      data: {
        ...detail,
        amenities: [
          'Clubhouse',
          'Playground',
          'Swimming pool',
          'Basketball court',
          'Green spaces',
          '24/7 security',
          'Wide concrete roads',
          'Underground drainage',
        ],
      },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useProperty>)
    const router = createMemoryRouter(
      [{ path: '/admin/properties/:id/edit', element: <EditPropertyPage /> }],
      { initialEntries: ['/admin/properties/property-1/edit'] },
    )
    render(<RouterProvider router={router} />)

    const props = mockSharedForm.mock.calls[0]?.[0]
    expect(props?.defaultValues?.amenities).toEqual([
      'clubhouse',
      'playground',
      'swimming_pool',
      'Basketball court',
      'Green spaces',
      'security_24h',
      'Wide concrete roads',
      'Underground drainage',
    ])
  })
})
