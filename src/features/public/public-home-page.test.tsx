// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/media/api', () => ({
  getPublicImageUrl: vi.fn(),
  getOwnerImageUrl: vi.fn(async (path: string) => `https://cdn.test/owner/${path}`),
}))

vi.mock('./api', () => ({
  usePublicHomeListings: vi.fn(),
  usePublicAgentContact: vi.fn(),
}))

import { getPublicImageUrl } from '@/features/properties/media/api'
import { usePublicAgentContact, usePublicHomeListings } from './api'
import type { PublicAgentContact, PublicHomeListings, PublicPropertyListResult } from './api'
import { PublicHomePage } from './public-home-page'

type PropertyRow = PublicPropertyListResult['items'][number]
type ListingsHookResult = ReturnType<typeof usePublicHomeListings>
type AgentHookResult = ReturnType<typeof usePublicAgentContact>

const mockListings = vi.mocked(usePublicHomeListings)
const mockAgent = vi.mocked(usePublicAgentContact)
const mockImageUrl = vi.mocked(getPublicImageUrl)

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

function makeAgent(overrides: Partial<PublicAgentContact> = {}): PublicAgentContact {
  return {
    id: 'a1',
    full_name: 'Agent Smith',
    phone: '09171234567',
    email: 'agent@example.com',
    whatsapp: '09171234567',
    messenger_username: 'agent.smith',
    facebook_url: null,
    photo_path: null,
    ...overrides,
  }
}

function setListings(result: {
  data?: PublicHomeListings
  isError?: boolean
  isPending?: boolean
  refetch?: ReturnType<typeof vi.fn>
}) {
  mockListings.mockReturnValue({
    data: result.data,
    isError: result.isError ?? false,
    isPending: result.isPending ?? false,
    refetch: result.refetch ?? vi.fn(),
    error: null,
  } as unknown as ListingsHookResult)
}

function setAgent(
  data: PublicAgentContact | null | undefined,
  options: {
    isError?: boolean
    isPending?: boolean
    refetch?: ReturnType<typeof vi.fn>
  } = {},
) {
  mockAgent.mockReturnValue({
    data,
    isError: options.isError ?? false,
    isPending: options.isPending ?? false,
    refetch: options.refetch ?? vi.fn(),
    error: null,
  } as unknown as AgentHookResult)
}

function renderPage(initialEntry = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <PublicHomePage /> },
      { path: '/properties', element: <div>Properties page</div> },
      { path: '/privacy', element: <div>Privacy page</div> },
    ],
    { initialEntries: [initialEntry] },
  )
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  mockListings.mockReset()
  mockAgent.mockReset()
  mockImageUrl.mockReset()
  mockImageUrl.mockImplementation(async (path: string) => `https://cdn.test/${path}`)
  setListings({ data: { mode: 'featured', items: [] } })
  setAgent(makeAgent())
})

afterEach(() => {
  cleanup()
})

describe('PublicHomePage', () => {
  it('renders the hero and sends search filters to /properties', () => {
    const router = renderPage()

    expect(screen.getByRole('heading', { level: 1, name: 'Matea' })).toBeTruthy()
    expect(
      screen.getByText('Find properties for sale and rent across the Philippines.'),
    ).toBeTruthy()

    const keyword = screen.getByLabelText('Keyword')
    expect(keyword.className).toContain('min-h-11')
    expect(keyword.className).toContain('text-base')
    expect(screen.getByLabelText('Listing type').className).toContain('min-h-11')
    fireEvent.change(keyword, { target: { value: '  Makati ' } })
    fireEvent.change(screen.getByLabelText('Listing type'), { target: { value: 'rent' } })
    fireEvent.change(screen.getByLabelText('Property type'), { target: { value: 'condo' } })
    const searchButton = screen.getByRole('button', { name: 'Search properties' })
    expect(searchButton.className).toContain('motion-button')
    expect(searchButton.className).toContain('min-h-11')
    fireEvent.click(searchButton)

    expect(router.state.location.pathname).toBe('/properties')
    expect(router.state.location.search).toBe('?q=Makati&listing_type=rent&property_type=condo')
  })

  it('navigates to /properties without a query string when the search is blank', () => {
    const router = renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Search properties' }))

    expect(router.state.location.pathname).toBe('/properties')
    expect(router.state.location.search).toBe('')
  })

  it('sets the page title and includes a privacy link in the contact section', () => {
    document.title = 'Stale title'
    renderPage()

    expect(document.title).toBe('Matea | Real Estate Listings')
    expect(
      within(screen.getByRole('main'))
        .getByRole('link', { name: 'Privacy Notice' })
        .getAttribute('href'),
    ).toBe('/privacy')
  })

  it('omits the public header on the home page while keeping one main and one h1', () => {
    renderPage()

    expect(screen.queryByRole('banner')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'Primary' })).toBeNull()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('contentinfo')).toBeTruthy()
    expect(screen.getByRole('main').className).toContain('safe-area-inset-top')
  })

  it('shows the decorative logo beside the home heading', () => {
    renderPage()

    const heading = screen.getByRole('heading', { level: 1, name: 'Matea' })
    const logo = heading.querySelector('img')
    expect(logo?.getAttribute('src')).toBe('/matea-logo.png')
    expect(logo?.getAttribute('alt')).toBe('')
    expect(logo?.getAttribute('width')).toBe('278')
    expect(logo?.getAttribute('height')).toBe('256')
    expect(heading.textContent).toBe('Matea')
  })

  it('marks scroll sections for reveal while keeping them visible without observers', () => {
    renderPage()

    expect(
      screen
        .getByRole('heading', { name: 'Featured properties' })
        .closest('section')
        ?.hasAttribute('data-reveal'),
    ).toBe(true)
    expect(
      screen
        .getByRole('heading', { name: 'Contact' })
        .closest('section')
        ?.hasAttribute('data-reveal'),
    ).toBe(true)
    expect(document.querySelector('[data-reveal-state]')).toBeNull()
  })

  it('renders featured listings with the featured heading', () => {
    setListings({
      data: {
        mode: 'featured',
        items: [makeProperty({ slug: 'featured-home', title: 'Featured Home', is_featured: true })],
      },
    })
    renderPage()

    expect(screen.getByRole('heading', { name: 'Featured properties' })).toBeTruthy()
    const card = screen.getByText('Featured Home').closest('a')
    expect(card?.getAttribute('href')).toBe('/properties/featured-home')
    expect(within(card!).getByText('Featured')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'View all properties' }).getAttribute('href')).toBe(
      '/properties',
    )
  })

  it('uses the latest heading when the listing fallback is active', () => {
    setListings({
      data: {
        mode: 'latest',
        items: [makeProperty({ slug: 'latest-home', title: 'Latest Home' })],
      },
    })
    renderPage()

    expect(screen.getByRole('heading', { name: 'Latest properties' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Featured properties' })).toBeNull()
    expect(screen.getByText('Latest Home')).toBeTruthy()
  })

  it('shows card-shaped skeletons in the responsive grid while listings load', () => {
    setListings({ isPending: true })
    renderPage()

    expect(screen.getByText('Loading properties…')).toBeTruthy()
    const grid = Array.from(document.querySelectorAll('div')).find(
      (element) =>
        element.classList.contains('grid-cols-1') &&
        element.classList.contains('sm:grid-cols-2') &&
        element.classList.contains('lg:grid-cols-3'),
    )
    expect(grid).toBeTruthy()
    expect(grid!.children).toHaveLength(3)
    expect(
      Array.from(grid!.children).every((child) =>
        child.firstElementChild?.classList.contains('aspect-[4/3]'),
      ),
    ).toBe(true)
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(12)
  })

  it('shows a shaped agent skeleton while contact details load', () => {
    setAgent(undefined, { isPending: true })
    renderPage()

    expect(screen.getByText('Loading contact details…')).toBeTruthy()
    expect(document.querySelector('.rounded-full.animate-pulse')).toBeTruthy()
    expect(document.querySelectorAll('.h-11.animate-pulse').length).toBeGreaterThanOrEqual(2)
  })

  it('shows a friendly listings error and retries', () => {
    const refetch = vi.fn()
    setListings({ isError: true, refetch })
    renderPage()

    expect(
      screen.getByText("Couldn't load properties. Check your connection and try again."),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('shows a clean empty state when there are no active listings', () => {
    setListings({ data: { mode: 'latest', items: [] } })
    renderPage()

    expect(screen.getByText('No properties are listed right now.')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Featured Home/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'View all properties' }).getAttribute('href')).toBe(
      '/properties',
    )
    expect(
      within(screen.getByRole('contentinfo'))
        .getByRole('link', { name: 'Browse properties' })
        .getAttribute('href'),
    ).toBe('/properties')
  })

  it('renders only the agent contact buttons that are configured', () => {
    setAgent(
      makeAgent({
        phone: '09171234567',
        email: 'agent@example.com',
        whatsapp: null,
        messenger_username: null,
        facebook_url: null,
      }),
    )
    renderPage()

    expect(screen.getByRole('heading', { name: 'Agent' })).toBeTruthy()
    expect(screen.getByText('Agent Smith')).toBeTruthy()
    expect(screen.getByRole('link', { name: '09171234567' }).getAttribute('href')).toBe(
      'tel:+639171234567',
    )
    expect(screen.getByRole('link', { name: 'agent@example.com' }).getAttribute('href')).toBe(
      'mailto:agent@example.com',
    )
    expect(screen.queryByRole('link', { name: 'Call' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Email' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Messenger' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Facebook' })).toBeNull()
  })

  it('keeps the name card when the agent has no configured contacts', () => {
    setAgent(
      makeAgent({
        phone: null,
        email: null,
        whatsapp: null,
        messenger_username: null,
        facebook_url: null,
        photo_path: null,
      }),
    )
    renderPage()

    expect(screen.getByText('Agent Smith')).toBeTruthy()
    expect(screen.getByText('A')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Messenger' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Facebook' })).toBeNull()
  })

  it('shows linked phone and email details and a solid Facebook button', () => {
    const facebookUrl = 'https://www.facebook.com/agent.smith?ref=card'
    setAgent(makeAgent({ facebook_url: facebookUrl }))
    renderPage()

    const phoneLink = screen.getByRole('link', { name: '09171234567' })
    expect(phoneLink.getAttribute('href')).toBe('tel:+639171234567')
    expect(phoneLink.querySelector('svg')).toBeTruthy()

    const emailLink = screen.getByRole('link', { name: 'agent@example.com' })
    expect(emailLink.getAttribute('href')).toBe('mailto:agent@example.com')
    expect(emailLink.querySelector('svg')).toBeTruthy()

    expect(screen.queryByRole('link', { name: 'Call' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Email' })).toBeNull()

    const facebook = screen.getByRole('link', { name: 'Facebook' })
    expect(facebook.getAttribute('href')).toBe(facebookUrl)
    expect(facebook.getAttribute('target')).toBe('_blank')
    expect(facebook.getAttribute('rel')).toBe('noopener noreferrer')
    expect(facebook.querySelector('svg')).toBeTruthy()
    expect(facebook.className).toContain('bg-brand-facebook')
    expect(facebook.className).toContain('text-white')
  })

  it('keeps WhatsApp and Messenger buttons when configured', () => {
    setAgent(makeAgent({ facebook_url: null }))
    renderPage()

    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe(
      'https://wa.me/639171234567',
    )
    expect(screen.getByRole('link', { name: 'Messenger' }).getAttribute('href')).toBe(
      'https://m.me/agent.smith',
    )
  })

  it.each([
    null,
    '',
    'http://facebook.com/agent.smith',
    'https://example.com/agent.smith',
    'https://facebook.com.evil.test/agent.smith',
  ])('hides the Facebook link for unsafe URL %s', (facebookUrl) => {
    setAgent(makeAgent({ facebook_url: facebookUrl }))
    renderPage()

    expect(screen.queryByRole('link', { name: 'Facebook' })).toBeNull()
  })

  it('lets long email addresses wrap on mobile', () => {
    const longEmail = 'a.very.long.agent.email.address.for.mobile.wrapping@example.test'
    setAgent(makeAgent({ email: longEmail }))
    renderPage()

    const emailLink = screen.getByRole('link', { name: longEmail })
    expect(emailLink.querySelector('span')?.className).toContain('break-all')
    expect(screen.getByRole('heading', { name: 'Agent' }).closest('section')?.className).toContain(
      'min-w-0',
    )
  })

  it('shows a clean placeholder when the agent photo fails to load', async () => {
    setAgent(makeAgent({ photo_path: 'agents/agent.webp' }))
    renderPage()

    const image = await screen.findByAltText('Agent Smith photo')
    expect(image.getAttribute('src')).toBe('https://cdn.test/agents/agent.webp')

    fireEvent.error(image)

    expect(screen.queryByAltText('Agent Smith photo')).toBeNull()
    expect(screen.getByText('A')).toBeTruthy()
  })

  it('keeps the placeholder when the agent photo cannot be signed', async () => {
    mockImageUrl.mockRejectedValueOnce(new Error('signing denied'))
    setAgent(makeAgent({ photo_path: 'agents/agent.webp' }))
    renderPage()

    await waitFor(() => {
      expect(mockImageUrl).toHaveBeenCalledWith('agents/agent.webp')
    })
    expect(screen.queryByAltText('Agent Smith photo')).toBeNull()
    expect(screen.getByText('A')).toBeTruthy()
  })

  it('shows a friendly contact error and retries', () => {
    const refetch = vi.fn()
    setAgent(null, { isError: true, refetch })
    renderPage()

    expect(
      screen.getByText("Couldn't load contact details. Check your connection and try again."),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('shows a contact placeholder when no active agent is found', () => {
    setAgent(null)
    renderPage()

    expect(screen.getByText('Contact details are not available right now.')).toBeTruthy()
  })
})
