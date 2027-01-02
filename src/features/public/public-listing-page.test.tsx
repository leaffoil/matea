// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/media/api', () => ({
  getPublicImageUrl: async (path: string) => `https://cdn.test/${path}`,
  getOwnerImageUrl: async (path: string) => `https://cdn.test/owner/${path}`,
}))

vi.mock('./api', () => ({
  usePublicProperties: vi.fn(),
  usePublicCities: vi.fn(),
}))

import { usePublicCities, usePublicProperties } from './api'
import type { PublicPropertyListResult } from './api'
import { PublicListingPage } from './public-listing-page'

type PropertyRow = PublicPropertyListResult['items'][number]
type PropertiesHookResult = ReturnType<typeof usePublicProperties>
type CitiesHookResult = ReturnType<typeof usePublicCities>

const mockProperties = vi.mocked(usePublicProperties)
const mockCities = vi.mocked(usePublicCities)

function makeProperty(overrides: Partial<PropertyRow> = {}): PropertyRow {
  return {
    id: 'p1',
    agent_id: 'a1',
    slug: 'p1',
    title: 'Default Property',
    description: null,
    listing_type: 'sale',
    property_type: 'condo',
    price: 1500000,
    price_period: null,
    bedrooms: 2,
    bathrooms: 1,
    parking_slots: 1,
    floor_area_sqm: 65,
    lot_area_sqm: null,
    province: 'Metro Manila',
    city: 'Makati',
    barangay: 'Poblacion',
    area_name: 'Poblacion',
    amenities: [],
    is_featured: false,
    furnishing: null,
    youtube_video_id: null,
    published_at: '2024-01-01T00:00:00.000Z',
    cover_image_path: null,
    property_condition: null,
    ...overrides,
  }
}

function makeResult(
  items: PropertyRow[],
  overrides: Partial<PublicPropertyListResult> = {},
): PublicPropertyListResult {
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: 12,
    totalPages: items.length > 0 ? Math.ceil(items.length / 12) : 0,
    ...overrides,
  }
}

function setPropertiesResult(result: {
  data?: PublicPropertyListResult
  isError?: boolean
  isPending?: boolean
  isFetching?: boolean
  refetch?: ReturnType<typeof vi.fn>
  error?: Error | null
}) {
  mockProperties.mockReturnValue({
    data: result.data,
    isError: result.isError ?? false,
    isPending: result.isPending ?? false,
    isFetching: result.isFetching ?? false,
    refetch: result.refetch ?? vi.fn(),
    error: result.error ?? null,
  } as unknown as PropertiesHookResult)
}

function setCities(cities: string[] = ['Cebu City', 'Makati']) {
  mockCities.mockReturnValue({
    data: cities,
    isPending: false,
    isError: false,
  } as unknown as CitiesHookResult)
}

function renderPage(initialEntry = '/properties') {
  const router = createMemoryRouter([{ path: '/properties', element: <PublicListingPage /> }], {
    initialEntries: [initialEntry],
  })
  render(<RouterProvider router={router} />)
  return router
}

const scrollToMock = vi.fn()

beforeEach(() => {
  mockProperties.mockReset()
  mockCities.mockReset()
  scrollToMock.mockReset()
  window.scrollTo = scrollToMock as unknown as typeof window.scrollTo
  setCities()
})

afterEach(() => {
  cleanup()
})

describe('PublicListingPage', () => {
  it('keeps the public header and its browse link on non-home pages', () => {
    setPropertiesResult({ data: makeResult([]) })
    renderPage()

    const header = screen.getByRole('banner')
    expect(
      within(header).getByRole('link', { name: 'Browse properties' }).getAttribute('href'),
    ).toBe('/properties')
    const brandLink = within(header).getByRole('link', { name: 'Matea' })
    expect(brandLink.getAttribute('href')).toBe('/')
    expect(brandLink.className).toContain('gap-2')

    const logo = brandLink.querySelector('img')
    expect(logo?.getAttribute('src')).toBe('/matea-logo.png')
    expect(logo?.getAttribute('alt')).toBe('')
    expect(logo?.getAttribute('width')).toBe('278')
    expect(logo?.getAttribute('height')).toBe('256')
    expect(logo?.className).toContain('h-8')
    expect(logo?.className).toContain('w-auto')
  })

  it('renders property cards with prices, badges and links from mocked data', async () => {
    const recent = new Date().toISOString()
    setPropertiesResult({
      data: makeResult([
        makeProperty({
          id: 'p1',
          slug: 'makati-condo',
          title: 'Makati Condo',
          city: 'Makati',
          area_name: 'Poblacion',
          price: 2500000,
          is_featured: true,
          property_condition: 'brand_new',
          published_at: recent,
          cover_image_path: 'p1/cover.webp',
        }),
        makeProperty({
          id: 'p2',
          slug: 'cebu-rental',
          title: 'Cebu Rental',
          listing_type: 'rent',
          price: 50000,
          price_period: 'monthly',
          city: 'Cebu City',
          area_name: 'Lahug',
          bedrooms: 1,
          bathrooms: 1,
          floor_area_sqm: 32,
          property_condition: 'resale',
          published_at: '2024-01-01T00:00:00.000Z',
          cover_image_path: null,
        }),
      ]),
    })

    renderPage()

    expect(screen.getByText('2 properties').textContent).toBe('2 properties')
    const condoLink = screen.getByText('Makati Condo').closest('a')
    const rentalLink = screen.getByText('Cebu Rental').closest('a')
    expect(condoLink?.getAttribute('href')).toBe('/properties/makati-condo')
    expect(rentalLink?.getAttribute('href')).toBe('/properties/cebu-rental')
    expect(within(condoLink!).getByText('₱2,500,000')).toBeTruthy()
    expect(within(rentalLink!).getByText('₱50,000/month')).toBeTruthy()
    expect(within(condoLink!).getByText('Poblacion, Makati')).toBeTruthy()
    expect(within(condoLink!).getByText('2 beds · 1 bath · 65 sqm')).toBeTruthy()
    expect(within(condoLink!).getByText('New Listing')).toBeTruthy()
    expect(within(condoLink!).getByText('Featured')).toBeTruthy()
    expect(within(condoLink!).getByText('Brand new')).toBeTruthy()
    expect(within(rentalLink!).getByText('Resale')).toBeTruthy()
    expect(within(rentalLink!).getByText('No photo available')).toBeTruthy()

    const image = await screen.findByAltText('Makati Condo cover photo')
    expect(image.getAttribute('src')).toBe('https://cdn.test/p1/cover.webp')
    expect(image.getAttribute('loading')).toBe('lazy')
    expect(image.className).toContain('image-fade-in')
    expect(image.className).toContain('motion-safe:group-hover:scale-[1.03]')
    expect(condoLink?.className).toContain('motion-safe:hover:-translate-y-0.5')
    expect(condoLink?.className).toContain('motion-safe:active:scale-[0.99]')
    expect(document.title).toBe('Properties | Matea')
  })

  it('shows the empty state and clears filters', () => {
    setPropertiesResult({ data: makeResult([]) })
    const router = renderPage('/properties?city=Makati')

    expect(screen.getByText('No properties match your filters.')).toBeTruthy()
    const clearButton = screen.getByRole('button', { name: 'Clear filters' })
    expect(clearButton).toBeTruthy()

    fireEvent.click(clearButton)
    expect(router.state.location.search).toBe('')
  })

  it('updates the URL and scrolls to the top when a page is selected', () => {
    setPropertiesResult({
      data: makeResult([makeProperty()], { total: 41, page: 1, totalPages: 4 }),
    })
    const router = renderPage('/properties')

    fireEvent.click(screen.getByRole('button', { name: '2' }))

    expect(router.state.location.search).toBe('?page=2')
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
  })

  it('scrolls instantly to the top when reduced motion is requested', () => {
    const originalMatchMedia = window.matchMedia
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    })
    setPropertiesResult({
      data: makeResult([makeProperty()], { total: 41, page: 1, totalPages: 4 }),
    })
    try {
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: '2' }))
      expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      })
    }
  })

  it('shows a message when min price is greater than max price', () => {
    setPropertiesResult({ data: makeResult([makeProperty()]) })
    renderPage('/properties?min_price=5000000&max_price=1000000')

    expect(
      screen.getByText(
        'Min price is greater than max price. Showing listings between the two values.',
      ),
    ).toBeTruthy()
  })

  it('offers a way back when the page number is beyond the last page', () => {
    setPropertiesResult({
      data: makeResult([], { total: 41, page: 99, totalPages: 4 }),
    })
    const router = renderPage('/properties?page=99')

    expect(screen.getByText('No listings on this page.')).toBeTruthy()
    expect(screen.queryByText('No properties match your filters.')).toBeNull()
    expect(mockProperties.mock.calls.at(-1)?.[1]).toBe(99)

    fireEvent.click(screen.getByRole('button', { name: 'Go to page 1' }))
    expect(router.state.location.search).toBe('')
    expect(mockProperties.mock.calls.at(-1)?.[1]).toBe(1)
  })

  it('renders pagination beyond page 10 and does not show the old cap notice', () => {
    setPropertiesResult({
      data: makeResult([makeProperty()], { total: 1000, page: 1, totalPages: 84 }),
    })
    renderPage('/properties')

    expect(screen.getByRole('button', { name: '12' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '84' })).toBeTruthy()
    expect(screen.queryByText(/Showing the first 120 results/)).toBeNull()
  })

  it('shows a friendly error state with a working retry button', () => {
    const refetch = vi.fn()
    setPropertiesResult({
      isError: true,
      error: new Error('secret raw database error'),
      refetch,
    })
    renderPage()

    expect(
      screen.getByText("Couldn't load properties. Check your connection and try again."),
    ).toBeTruthy()
    expect(screen.queryByText(/secret raw database error/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('uses one, two and three column card grids and shaped loading skeletons', () => {
    setPropertiesResult({ isPending: true })
    renderPage()

    const loadingGrid = Array.from(document.querySelectorAll('div')).find(
      (element) =>
        element.classList.contains('grid-cols-1') &&
        element.classList.contains('sm:grid-cols-2') &&
        element.classList.contains('lg:grid-cols-3'),
    )
    expect(loadingGrid).toBeTruthy()
    expect(loadingGrid!.children).toHaveLength(12)
    expect(
      Array.from(loadingGrid!.children).every((child) =>
        child.firstElementChild?.classList.contains('aspect-[4/3]'),
      ),
    ).toBe(true)

    cleanup()
    setPropertiesResult({ data: makeResult([makeProperty(), makeProperty({ id: 'p2' })]) })
    renderPage()
    const loadedGrid = Array.from(document.querySelectorAll('div')).find(
      (element) =>
        element.classList.contains('grid-cols-1') &&
        element.classList.contains('sm:grid-cols-2') &&
        element.classList.contains('lg:grid-cols-3'),
    )
    expect(loadedGrid).toBeTruthy()
    expect(loadedGrid!.children).toHaveLength(2)
  })

  it('toggles the mobile filter panel with 44px controls and a Show results button', () => {
    setPropertiesResult({ data: makeResult([makeProperty()]) })
    renderPage()

    const toggle = screen.getByRole('button', { name: 'Filters' })
    expect(toggle.className).toContain('min-h-11')
    expect(toggle.className).toContain('w-full')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    const form = screen.getByRole('form', { name: 'Property filters' })
    expect(form.className).toContain('hidden')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.textContent).toBe('Hide filters')
    expect(form.className).toContain('block')
    expect(form.className).toContain('filter-panel-enter')
    expect(form.className).not.toContain('hidden')

    const keyword = screen.getByLabelText('Keyword')
    expect(keyword.className).toContain('min-h-11')
    expect(keyword.className).toContain('text-base')
    expect(screen.getByLabelText('Listing type').className).toContain('min-h-11')
    expect(screen.getByLabelText('Min price').className).toContain('min-h-11')
    expect(screen.getByLabelText('Featured only').closest('label')?.className).toContain('min-h-11')
    expect(screen.getByRole('button', { name: 'Clear all' }).className).toContain('min-h-11')

    const showResults = screen.getByRole('button', { name: 'Show results' })
    expect(showResults.className).toContain('min-h-11')
    fireEvent.click(showResults)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(form.className).toContain('hidden')
  })

  it('gives active filter chips a 44px remove target', () => {
    setPropertiesResult({ data: makeResult([makeProperty()]) })
    renderPage('/properties?city=Makati')

    const remove = screen.getByRole('button', { name: 'Remove City: Makati' })
    expect(remove.className).toContain('h-11')
    expect(remove.className).toContain('w-11')
  })

  it('updates the URL and resets the page when a filter changes', () => {
    setPropertiesResult({ data: makeResult([makeProperty()]) })
    const router = renderPage('/properties?page=3')

    expect(mockProperties.mock.calls.at(-1)?.[1]).toBe(3)

    fireEvent.change(screen.getByLabelText('Listing type'), { target: { value: 'rent' } })

    expect(router.state.location.search).toBe('?listing_type=rent')
    const lastCall = mockProperties.mock.calls.at(-1)
    expect(lastCall?.[0]).toMatchObject({ listing_type: 'rent', sort: 'newest' })
    expect(lastCall?.[1]).toBe(1)
  })
})
