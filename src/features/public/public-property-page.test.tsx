// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/media/api', () => ({
  getPublicImageUrl: async (path: string) => `https://cdn.test/${path}`,
  getOwnerImageUrl: async (path: string) => `https://cdn.test/owner/${path}`,
}))

vi.mock('./turnstile', async () => {
  const React = await import('react')
  return {
    TurnstileWidget: ({
      onVerify,
      resetKey = 0,
    }: {
      onVerify: (token: string) => void
      resetKey?: number
    }) => {
      React.useEffect(() => {
        onVerify('test-turnstile-token')
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [resetKey])
      return React.createElement('div', { 'data-testid': 'turnstile' })
    },
  }
})

vi.mock('./api', () => ({
  usePublicProperty: vi.fn(),
  useSubmitInquiry: vi.fn(),
}))

import { usePublicProperty, useSubmitInquiry } from './api'
import type { PublicPropertyDetail } from './api'
import { INQUIRY_ERROR_MESSAGES } from './errors'
import { PublicPropertyPage } from './public-property-page'

type PropertyHookResult = ReturnType<typeof usePublicProperty>
type SubmitHookResult = ReturnType<typeof useSubmitInquiry>

const mockProperty = vi.mocked(usePublicProperty)
const mockSubmit = vi.mocked(useSubmitInquiry)
const mutateAsync = vi.fn()

function makeProperty(overrides: Partial<PublicPropertyDetail> = {}): PublicPropertyDetail {
  return {
    id: 'p1',
    agent_id: 'a1',
    slug: 'test-listing',
    title: 'Test Listing',
    description: 'Line one\nLine two',
    listing_type: 'sale',
    property_type: 'condo',
    price: 4500000,
    price_period: null,
    bedrooms: 2,
    bathrooms: 1.5,
    parking_slots: 1,
    floor_area_sqm: 60,
    lot_area_sqm: null,
    province: 'Metro Manila',
    city: 'Makati',
    barangay: 'Poblacion',
    area_name: 'Test Area',
    amenities: ['swimming_pool', 'gym'],
    is_featured: true,
    furnishing: 'fully_furnished',
    youtube_video_id: 'dQw4w9WgXcQ',
    published_at: new Date().toISOString(),
    cover_image_path: 'p1/cover.webp',
    property_condition: 'brand_new',
    images: [
      {
        id: 'i1',
        storage_path: 'p1/cover.webp',
        sort_order: 0,
        alt_text: null,
        is_cover: true,
      },
    ],
    agent: {
      id: 'a1',
      full_name: 'Agent Smith',
      phone: '09171234567',
      email: 'agent@example.com',
      whatsapp: '09171234567',
      messenger_username: 'agent.smith',
      facebook_url: 'https://www.facebook.com/agent.smith',
      photo_path: null,
    },
    ...overrides,
  }
}

function setProperty(
  data: PublicPropertyDetail | null,
  options: {
    isError?: boolean
    isPending?: boolean
    refetch?: ReturnType<typeof vi.fn>
  } = {},
) {
  mockProperty.mockReturnValue({
    data,
    isError: options.isError ?? false,
    isPending: options.isPending ?? false,
    refetch: options.refetch ?? vi.fn(),
    error: null,
  } as unknown as PropertyHookResult)
}

function renderPage(
  initialEntry: string | { pathname: string; state?: unknown } = '/properties/test-listing',
) {
  const router = createMemoryRouter(
    [
      { path: '/properties/:slug', element: <PublicPropertyPage /> },
      { path: '/properties', element: <div>Listing page</div> },
    ],
    { initialEntries: [initialEntry] },
  )
  render(<RouterProvider router={router} />)
  return router
}

function fillContact() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane Buyer' } })
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'jane@example.com' },
  })
  fireEvent.click(screen.getByRole('checkbox', { name: /I agree that my details/ }))
}

beforeEach(() => {
  mockProperty.mockReset()
  mockSubmit.mockReset()
  mutateAsync.mockReset()
  mockSubmit.mockReturnValue({
    mutateAsync,
    isPending: false,
  } as unknown as SubmitHookResult)
  setProperty(makeProperty())
})

afterEach(() => {
  cleanup()
})

describe('PublicPropertyPage', () => {
  it('renders a friendly not-found state', () => {
    setProperty(null)
    renderPage()

    expect(
      screen.getByRole('heading', { name: 'This listing is no longer available' }),
    ).toBeTruthy()
    expect(
      within(screen.getByRole('main'))
        .getByRole('link', { name: 'Browse properties' })
        .getAttribute('href'),
    ).toBe('/properties')
    expect(document.title).toBe('Listing not available | Matea')
  })

  it('shows a shaped detail skeleton while the listing loads', () => {
    setProperty(null, { isPending: true })
    renderPage()

    expect(screen.getByRole('status').textContent).toBe('Loading listing…')
    const main = screen.getByRole('main')
    expect(main.querySelector('.aspect-\\[4\\/3\\]')).toBeTruthy()
    expect(main.querySelector('aside')).toBeTruthy()
    expect(main.querySelectorAll('.animate-pulse').length).toBeGreaterThan(20)
  })

  it('shows the shared header logo on a property detail page', () => {
    renderPage()

    const brandLink = screen.getByRole('link', { name: 'Matea' })
    expect(brandLink.getAttribute('href')).toBe('/')

    const logo = brandLink.querySelector('img')
    expect(logo?.getAttribute('src')).toBe('/matea-logo.png')
    expect(logo?.getAttribute('alt')).toBe('')
  })

  it('renders the listing, gallery, specs, description, amenities, video and agent', async () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Test Listing' })).toBeTruthy()
    expect(screen.getByText('₱4,500,000')).toBeTruthy()
    expect(screen.getByText('Test Area, Poblacion, Makati, Metro Manila')).toBeTruthy()
    expect(screen.getByText('New Listing')).toBeTruthy()
    expect(screen.getByText('Featured')).toBeTruthy()
    expect(screen.getByText('Brand new')).toBeTruthy()
    expect(screen.getByText('For sale')).toBeTruthy()
    expect(screen.getByText('Condo')).toBeTruthy()

    expect(
      screen
        .getByRole('heading', { name: 'Property details' })
        .closest('section')
        ?.hasAttribute('data-reveal'),
    ).toBe(true)
    expect(screen.getByText('Agent Smith').closest('aside')?.hasAttribute('data-reveal')).toBe(true)
    expect(document.querySelector('[data-reveal-state]')).toBeNull()
    const details = screen.getByRole('heading', { name: 'Property details' }).nextElementSibling!
    expect(within(details as HTMLElement).getByText('Bedrooms')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('2')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('Bathrooms')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('1.5')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('1 slot')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('60 sqm')).toBeTruthy()
    expect(within(details as HTMLElement).queryByText('Lot area')).toBeNull()
    expect(details.querySelectorAll('svg')).toHaveLength(4)
    expect(screen.getByText('Fully furnished')).toBeTruthy()

    const description = screen.getByText(/Line one/)
    expect(description.textContent).toContain('Line one\nLine two')
    expect(description.className).toContain('max-w-prose')
    expect(description.className).toContain('whitespace-pre-line')

    const amenities = screen.getByRole('heading', { name: 'Amenities' }).nextElementSibling!
    expect(within(amenities as HTMLElement).getByText('Swimming Pool')).toBeTruthy()
    expect(within(amenities as HTMLElement).getByText('Gym')).toBeTruthy()
    expect(amenities.querySelectorAll('li')).toHaveLength(2)
    expect(amenities.querySelectorAll('li svg')).toHaveLength(2)

    const iframe = document.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    expect(iframe?.getAttribute('loading')).toBe('lazy')

    expect(screen.getByText('Agent Smith')).toBeTruthy()
    expect(screen.getByLabelText('Name').className).toContain('min-h-11')
    expect(screen.getByRole('link', { name: '09171234567' }).getAttribute('href')).toBe(
      'tel:+639171234567',
    )
    expect(screen.getByRole('link', { name: 'agent@example.com' }).getAttribute('href')).toBe(
      'mailto:agent@example.com',
    )
    const agentCard = screen.getByText('Agent Smith').closest('section')!
    expect(within(agentCard).queryByRole('link', { name: 'Call' })).toBeNull()
    expect(within(agentCard).queryByRole('link', { name: 'Email' })).toBeNull()
    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe(
      'https://wa.me/639171234567',
    )
    expect(screen.getByRole('link', { name: 'Messenger' }).getAttribute('href')).toBe(
      'https://m.me/agent.smith',
    )
    const facebook = screen.getByRole('link', { name: 'Facebook' })
    expect(facebook.getAttribute('href')).toBe('https://www.facebook.com/agent.smith')
    expect(facebook.getAttribute('target')).toBe('_blank')
    expect(facebook.getAttribute('rel')).toBe('noopener noreferrer')

    const image = (await screen.findAllByAltText('Test Listing'))[0]
    expect(image.getAttribute('src')).toBe('https://cdn.test/p1/cover.webp')
    expect(image.getAttribute('loading')).toBe('eager')
    expect(image.getAttribute('width')).toBe('1200')
    expect(image.getAttribute('height')).toBe('900')

    expect(document.title).toBe('Test Listing | Matea')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Line one Line two',
    )
  })

  it('shows the mobile contact bar with saved agent actions and an inquiry jump link', () => {
    renderPage()

    const bar = screen.getByRole('navigation', { name: 'Contact actions' })
    expect(bar.className).toContain('mobile-contact-bar')
    expect(within(bar).getByRole('link', { name: 'Call' }).getAttribute('href')).toBe(
      'tel:+639171234567',
    )
    const message = within(bar).getByRole('link', { name: 'Message' })
    expect(message.getAttribute('href')).toBe('https://wa.me/639171234567')
    expect(message.getAttribute('target')).toBe('_blank')
    expect(message.getAttribute('rel')).toBe('noopener noreferrer')
    expect(within(bar).getByRole('link', { name: 'Inquire' }).getAttribute('href')).toBe('#inquiry')
    expect(document.getElementById('inquiry')).toBeTruthy()
    expect(bar.getAttribute('style')).toContain('safe-area-inset-bottom')
    expect(screen.getByRole('contentinfo').className).toContain('safe-area-inset-bottom')
  })

  it('hides contact bar actions without saved agent contact values', () => {
    setProperty(
      makeProperty({
        agent: {
          ...makeProperty().agent!,
          phone: null,
          whatsapp: null,
          messenger_username: null,
          email: 'agent@example.com',
        },
      }),
    )
    renderPage()

    const bar = screen.getByRole('navigation', { name: 'Contact actions' })
    expect(within(bar).queryByRole('link', { name: 'Call' })).toBeNull()
    const message = within(bar).getByRole('link', { name: 'Message' })
    expect(message.getAttribute('href')).toBe('mailto:agent@example.com')
    expect(message.getAttribute('target')).toBeNull()
    expect(within(bar).getByRole('link', { name: 'Inquire' })).toBeTruthy()
  })

  it('keeps only Inquire when the agent has no saved contact details', () => {
    setProperty(makeProperty({ agent: null }))
    renderPage()

    const bar = screen.getByRole('navigation', { name: 'Contact actions' })
    expect(within(bar).queryByRole('link', { name: 'Call' })).toBeNull()
    expect(within(bar).queryByRole('link', { name: 'Message' })).toBeNull()
    expect(within(bar).getByRole('link', { name: 'Inquire' }).getAttribute('href')).toBe('#inquiry')
  })

  it('omits the contact bar when there are no contact actions or inquiry form', () => {
    setProperty(makeProperty({ id: '', agent_id: '', agent: null }))
    renderPage()

    expect(screen.queryByRole('navigation', { name: 'Contact actions' })).toBeNull()
  })

  it('hides the contact bar while the inquiry form has focus', () => {
    renderPage()
    const bar = screen.getByRole('navigation', { name: 'Contact actions' })
    const name = screen.getByLabelText('Name')

    fireEvent.focus(name)
    expect(bar.classList.contains('hidden')).toBe(true)

    fireEvent.blur(name, { relatedTarget: document.body })
    expect(bar.classList.contains('hidden')).toBe(false)
  })

  it('displays canonical amenities and unrecognized legacy amenities', () => {
    setProperty(
      makeProperty({
        amenities: ['swimming_pool', 'Basketball court', 'Green spaces'],
      }),
    )
    renderPage()

    const amenities = screen.getByRole('heading', { name: 'Amenities' }).nextElementSibling!
    expect(within(amenities as HTMLElement).getByText('Swimming Pool')).toBeTruthy()
    expect(within(amenities as HTMLElement).getByText('Basketball court')).toBeTruthy()
    expect(within(amenities as HTMLElement).getByText('Green spaces')).toBeTruthy()
    expect(amenities.querySelectorAll('li')).toHaveLength(3)
  })

  it('shows all five property details and hides empty fields', () => {
    setProperty(makeProperty({ lot_area_sqm: 120 }))
    renderPage()

    const details = screen.getByRole('heading', { name: 'Property details' }).nextElementSibling!
    expect(details.className).toContain('lg:grid-cols-5')
    expect(within(details as HTMLElement).getByText('Lot area')).toBeTruthy()
    expect(within(details as HTMLElement).getByText('120 sqm')).toBeTruthy()
    expect(details.querySelectorAll('svg')).toHaveLength(5)
    expect(details.lastElementChild?.className).toContain('max-md:col-span-2')

    cleanup()
    setProperty(
      makeProperty({
        bedrooms: null,
        bathrooms: null,
        parking_slots: null,
        floor_area_sqm: null,
        lot_area_sqm: null,
      }),
    )
    renderPage()

    expect(screen.getByText('No property details provided.')).toBeTruthy()
  })

  it('puts the cover first and supports gallery buttons and keyboard arrows', async () => {
    setProperty(
      makeProperty({
        youtube_video_id: null,
        images: [
          {
            id: 'i2',
            storage_path: 'p1/second.webp',
            sort_order: 1,
            alt_text: 'Second photo',
            is_cover: false,
          },
          {
            id: 'i1',
            storage_path: 'p1/cover.webp',
            sort_order: 0,
            alt_text: null,
            is_cover: true,
          },
          {
            id: 'i3',
            storage_path: 'p1/third.webp',
            sort_order: 2,
            alt_text: 'Third photo',
            is_cover: false,
          },
        ],
      }),
    )
    renderPage()

    expect((await screen.findAllByAltText('Test Listing'))[0].getAttribute('src')).toBe(
      'https://cdn.test/p1/cover.webp',
    )
    expect(screen.getByRole('button', { name: 'Show photo 1 of 3' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Show photo 3 of 3' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
    expect((await screen.findAllByAltText('Second photo'))[0].getAttribute('src')).toBe(
      'https://cdn.test/p1/second.webp',
    )

    fireEvent.keyDown(screen.getByRole('region', { name: 'Photo gallery' }), {
      key: 'ArrowLeft',
    })
    expect((await screen.findAllByAltText('Test Listing'))[0].getAttribute('src')).toBe(
      'https://cdn.test/p1/cover.webp',
    )
  })

  it('crossfades between gallery photos with opacity only', async () => {
    setProperty(
      makeProperty({
        youtube_video_id: null,
        images: [
          {
            id: 'i1',
            storage_path: 'p1/cover.webp',
            sort_order: 0,
            alt_text: null,
            is_cover: true,
          },
          {
            id: 'i2',
            storage_path: 'p1/second.webp',
            sort_order: 1,
            alt_text: 'Second photo',
            is_cover: false,
          },
        ],
      }),
    )
    renderPage()

    const cover = (await screen.findAllByAltText('Test Listing'))[0]
    const second = (await screen.findAllByAltText('Second photo'))[0]
    expect(cover.className).toContain('opacity-100')
    expect(cover.className).toContain('transition-opacity')
    expect(second.className).toContain('opacity-0')

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
    expect(cover.className).toContain('opacity-0')
    expect(second.className).toContain('opacity-100')
  })

  it('shows a placeholder when there are no photos and no video', () => {
    setProperty(makeProperty({ youtube_video_id: null, images: [] }))
    renderPage()

    expect(screen.getByText('No photos available')).toBeTruthy()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('shows a valid video as the first slide with a play thumbnail and no separate video section', () => {
    setProperty(
      makeProperty({
        images: [
          {
            id: 'i1',
            storage_path: 'p1/cover.webp',
            sort_order: 0,
            alt_text: null,
            is_cover: true,
          },
          {
            id: 'i2',
            storage_path: 'p1/second.webp',
            sort_order: 1,
            alt_text: 'Second photo',
            is_cover: false,
          },
        ],
      }),
    )
    renderPage()

    const iframe = document.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
    expect(iframe?.getAttribute('src')).not.toContain('autoplay=1')
    expect(iframe?.getAttribute('title')).toBe('Test Listing video')
    expect(screen.queryByRole('heading', { name: 'Video' })).toBeNull()

    const thumbnails = screen.getAllByRole('button', { name: /^Show (video|photo)/ })
    expect(thumbnails[0].getAttribute('aria-label')).toBe('Show video')
    expect(thumbnails[0].getAttribute('aria-current')).toBe('true')
    expect(thumbnails[0].querySelector('img')?.getAttribute('src')).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    )
    expect(thumbnails[0].querySelector('svg')).toBeTruthy()
    expect(thumbnails[1].getAttribute('aria-label')).toBe('Show photo 1 of 2')
    expect(thumbnails[2].getAttribute('aria-label')).toBe('Show photo 2 of 2')
  })

  it('stops video playback when leaving the video slide and keeps keyboard navigation', async () => {
    setProperty(
      makeProperty({
        images: [
          {
            id: 'i1',
            storage_path: 'p1/cover.webp',
            sort_order: 0,
            alt_text: null,
            is_cover: true,
          },
          {
            id: 'i2',
            storage_path: 'p1/second.webp',
            sort_order: 1,
            alt_text: 'Second photo',
            is_cover: false,
          },
        ],
      }),
    )
    renderPage()

    expect(document.querySelector('iframe')).toBeTruthy()
    const gallery = screen.getByRole('region', { name: 'Photo gallery' })

    fireEvent.keyDown(gallery, { key: 'ArrowRight' })
    expect(document.querySelector('iframe')).toBeNull()
    expect((await screen.findAllByAltText('Test Listing'))[0].getAttribute('src')).toBe(
      'https://cdn.test/p1/cover.webp',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }))
    expect((await screen.findAllByAltText('Second photo'))[0].className).toContain('opacity-100')

    fireEvent.keyDown(gallery, { key: 'ArrowLeft' })
    fireEvent.keyDown(gallery, { key: 'ArrowLeft' })
    expect(document.querySelector('iframe')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show video' }))
    expect(document.querySelector('iframe')).toBeTruthy()
  })

  it('keeps gallery arrows outside the video stage so player controls are not covered', () => {
    renderPage()

    const iframe = document.querySelector('iframe')
    expect(iframe).toBeTruthy()
    const stage = iframe!.closest('div.relative')
    expect(stage).toBeTruthy()
    expect(stage!.contains(screen.getByRole('button', { name: 'Previous slide' }))).toBe(false)
    expect(stage!.contains(screen.getByRole('button', { name: 'Next slide' }))).toBe(false)
  })

  it('shows a video when there are no photos', () => {
    setProperty(makeProperty({ images: [] }))
    renderPage()

    expect(document.querySelector('iframe')).toBeTruthy()
    expect(screen.queryByText('No photos available')).toBeNull()
  })

  it('ignores an invalid video id and still shows photos', async () => {
    setProperty(makeProperty({ youtube_video_id: 'short' }))
    renderPage()

    expect(document.querySelector('iframe')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Show video' })).toBeNull()
    expect((await screen.findAllByAltText('Test Listing'))[0].getAttribute('src')).toBe(
      'https://cdn.test/p1/cover.webp',
    )
  })

  it('shows a retry action on load errors without exposing raw errors', () => {
    const refetch = vi.fn()
    setProperty(null, { isError: true, refetch })
    renderPage()

    expect(screen.getByRole('alert').textContent).not.toContain('raw database text')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalled()
  })

  it('links back to the previous listing search', () => {
    renderPage({
      pathname: '/properties/test-listing',
      state: { from: '/properties?page=2&city=Makati' },
    })

    expect(screen.getByRole('link', { name: /Back to properties/ }).getAttribute('href')).toBe(
      '/properties?page=2&city=Makati',
    )
  })

  it('falls back to the plain listing page for the back link', () => {
    renderPage()
    expect(screen.getByRole('link', { name: /Back to properties/ }).getAttribute('href')).toBe(
      '/properties',
    )
  })

  it('validates name, message, consent and at least one contact method', async () => {
    renderPage()
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: '' } })

    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }))

    expect(await screen.findByText('Please enter your name.')).toBeTruthy()
    expect(await screen.findByText('Please enter a message.')).toBeTruthy()
    expect(
      await screen.findByText('Please include an email or phone number so the agent can reply.'),
    ).toBeTruthy()
    expect(
      await screen.findByText('Please agree to the Privacy Notice before sending your inquiry.'),
    ).toBeTruthy()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('does not call the RPC when consent is unchecked and links to the privacy notice', async () => {
    renderPage()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane Buyer' } })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'jane@example.com' },
    })

    const consent = screen.getByRole('checkbox', {
      name: /I agree that my details will be shared with the listing agent/,
    }) as HTMLInputElement
    expect(consent.checked).toBe(false)

    const form = screen.getByRole('button', { name: 'Send inquiry' }).closest('form')!
    const privacyLink = within(form).getByRole('link', { name: 'Privacy Notice' })
    expect(privacyLink.getAttribute('href')).toBe('/privacy')
    expect(privacyLink.getAttribute('target')).toBe('_blank')
    expect(privacyLink.getAttribute('rel')).toBe('noopener')

    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }))

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Please agree to the Privacy Notice before sending your inquiry.',
    )
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('renders footer links to browse properties and the privacy notice', () => {
    renderPage()
    const footer = screen.getByRole('contentinfo')

    expect(
      within(footer).getByRole('link', { name: 'Browse properties' }).getAttribute('href'),
    ).toBe('/properties')
    expect(within(footer).getByRole('link', { name: 'Privacy Notice' }).getAttribute('href')).toBe(
      '/privacy',
    )
  })

  it('skips the RPC when the honeypot is filled', async () => {
    renderPage()
    fillContact()
    fireEvent.change(screen.getByLabelText('Website'), {
      target: { value: 'https://spam.example' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }))

    expect(await screen.findByText('Thanks! Your inquiry has been sent to the agent.')).toBeTruthy()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('submits the inquiry and resets the form on success', async () => {
    mutateAsync.mockResolvedValue('inquiry-id')
    renderPage()
    fillContact()

    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }))

    expect(await screen.findByText('Thanks! Your inquiry has been sent to the agent.')).toBeTruthy()
    expect(mutateAsync).toHaveBeenCalledWith({
      agentId: 'a1',
      propertyId: 'p1',
      name: 'Jane Buyer',
      email: 'jane@example.com',
      phone: null,
      message: "Hi, I'm interested in Test Listing.",
      turnstileToken: 'test-turnstile-token',
    })
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('')
  })

  it.each(['MI011', 'MI013', 'TURNSTILE_FAILED'] as const)(
    'shows the friendly %s throttle message on rejection',
    async (code) => {
      mutateAsync.mockRejectedValue(new Error(INQUIRY_ERROR_MESSAGES[code]))
      renderPage()
      fillContact()

      fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }))

      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        INQUIRY_ERROR_MESSAGES[code],
      )
    },
  )

  it('does not submit twice while the first request is pending', async () => {
    let resolve!: (value: string) => void
    const pending = new Promise<string>((resolver) => {
      resolve = resolver
    })
    mutateAsync.mockReturnValue(pending)
    renderPage()
    fillContact()

    const button = screen.getByRole('button', { name: 'Send inquiry' })
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    resolve('inquiry-id')
    expect(await screen.findByText('Thanks! Your inquiry has been sent to the agent.')).toBeTruthy()
  })
})
