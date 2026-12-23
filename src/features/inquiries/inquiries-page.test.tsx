// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./api', () => ({
  INQUIRY_STATUSES: ['new', 'contacted', 'closed'],
  UPDATE_INQUIRY_STATUS_ERROR:
    "Couldn't update the inquiry status. Check your connection and try again.",
  useInquiries: vi.fn(),
  useUpdateInquiryStatus: vi.fn(),
}))

import {
  UPDATE_INQUIRY_STATUS_ERROR,
  useInquiries,
  useUpdateInquiryStatus,
  type InquiryListItem,
} from './api'
import { InquiriesPage } from './inquiries-page'

type InquiriesHookResult = ReturnType<typeof useInquiries>
type UpdateHookResult = ReturnType<typeof useUpdateInquiryStatus>

const mockInquiries = vi.mocked(useInquiries)
const mockUpdateStatus = vi.mocked(useUpdateInquiryStatus)
const mutateAsync = vi.fn()

const receivedAt = new Date(Date.now() - 5 * 60_000).toISOString()

const activeInquiry: InquiryListItem = {
  id: 'i1',
  property_id: 'p1',
  agent_id: 'a1',
  name: 'Jane Buyer',
  email: 'jane@example.test',
  phone: '09171234567',
  message: 'First line\nSecond line',
  status: 'new',
  created_at: receivedAt,
  property: { title: 'Sea View House', slug: 'sea-view-house', status: 'active' },
}

const draftInquiry: InquiryListItem = {
  id: 'i2',
  property_id: 'p2',
  agent_id: 'a1',
  name: 'Ben Santos',
  email: null,
  phone: '09181234567',
  message: 'Still interested in the draft listing.',
  status: 'contacted',
  created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
  property: { title: 'Draft Lot', slug: 'draft-lot', status: 'draft' },
}

function makeResult(
  items: InquiryListItem[],
  options: {
    isPending?: boolean
    isError?: boolean
    refetch?: ReturnType<typeof vi.fn>
    total?: number
    page?: number
    totalPages?: number
  } = {},
) {
  const total = options.total ?? items.length
  return {
    data: options.isError
      ? undefined
      : {
          items,
          total,
          page: options.page ?? 1,
          pageSize: 20,
          totalPages: options.totalPages ?? Math.max(1, Math.ceil(total / 20)),
        },
    isPending: options.isPending ?? false,
    isError: options.isError ?? false,
    refetch: options.refetch ?? vi.fn(),
  } as unknown as InquiriesHookResult
}

function renderPage(initialEntry = '/admin/inquiries') {
  const router = createMemoryRouter([{ path: '/admin/inquiries', element: <InquiriesPage /> }], {
    initialEntries: [initialEntry],
  })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  mockInquiries.mockReset()
  mockUpdateStatus.mockReset()
  mutateAsync.mockReset()
  mockInquiries.mockReturnValue(makeResult([activeInquiry, draftInquiry]))
  mockUpdateStatus.mockReturnValue({
    mutateAsync,
    isPending: false,
  } as unknown as UpdateHookResult)
})

afterEach(() => {
  cleanup()
})

describe('InquiriesPage', () => {
  it('renders inquiry rows with listing links, status and received time', () => {
    renderPage()

    const list = screen.getByRole('list', { name: 'Inquiries' })
    expect(within(list).getByText('Jane Buyer')).toBeTruthy()
    expect(within(list).getByText('First line Second line')).toBeTruthy()
    expect(within(list).getAllByText('New')).toHaveLength(1)
    expect(within(list).getAllByText('Contacted')).toHaveLength(1)

    const editLink = within(list).getByRole('link', { name: 'Sea View House' })
    expect(editLink.getAttribute('href')).toBe('/admin/properties/p1/edit')
    expect(within(list).getByRole('link', { name: 'Draft Lot' }).getAttribute('href')).toBe(
      '/admin/properties/p2/edit',
    )

    const publicLinks = within(list).getAllByRole('link', { name: 'View public page' })
    expect(publicLinks).toHaveLength(1)
    expect(publicLinks[0].getAttribute('href')).toBe('/properties/sea-view-house')

    const times = list.querySelectorAll('time')
    expect(times).toHaveLength(2)
    expect(times[0].getAttribute('datetime')).toBe(receivedAt)
    expect(times[0].getAttribute('title')).toBeTruthy()
    expect(times[0].textContent).toMatch(/minutes? ago|just now/)
  })

  it('keeps an inquiry visible when its linked listing was deleted', () => {
    mockInquiries.mockReturnValue(
      makeResult([
        {
          ...activeInquiry,
          property_id: null,
          property: null,
        },
      ]),
    )
    renderPage()

    expect(screen.getByText('Jane Buyer')).toBeTruthy()
    expect(screen.getByText('Listing unavailable')).toBeTruthy()
  })

  it('filters inquiries by status tabs through the URL', async () => {
    mockInquiries.mockImplementation(({ status }) =>
      makeResult(status === 'contacted' ? [draftInquiry] : [activeInquiry, draftInquiry]),
    )
    const router = renderPage()

    fireEvent.click(screen.getByRole('tab', { name: 'Contacted' }))

    await waitFor(() =>
      expect(mockInquiries).toHaveBeenLastCalledWith({ status: 'contacted', page: 1 }),
    )
    expect(router.state.location.search).toBe('?status=contacted')
    expect(screen.getByRole('tab', { name: 'Contacted' }).getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(screen.getByText('Ben Santos')).toBeTruthy()
    expect(screen.queryByText('Jane Buyer')).toBeNull()
  })

  it('paginates through the URL', async () => {
    mockInquiries.mockReturnValue(makeResult([activeInquiry], { total: 45, totalPages: 3 }))
    const router = renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => expect(mockInquiries).toHaveBeenLastCalledWith({ status: null, page: 2 }))
    expect(router.state.location.search).toBe('?page=2')
  })

  it('opens the detail panel with the full message, contact links and status update', async () => {
    mutateAsync.mockResolvedValue({ id: 'i1', status: 'contacted' })
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'View inquiry from Jane Buyer' }))
    const panel = screen.getByRole('complementary', { name: 'Inquiry details' })
    expect(within(panel).getByRole('heading', { name: 'Jane Buyer' })).toBeTruthy()

    const fullMessage = panel.querySelector('p.whitespace-pre-line')
    expect(fullMessage?.textContent).toBe('First line\nSecond line')

    expect(within(panel).getByRole('link', { name: 'Call' }).getAttribute('href')).toBe(
      'tel:+639171234567',
    )
    expect(within(panel).getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe(
      'https://wa.me/639171234567',
    )
    expect(within(panel).getByRole('link', { name: 'Email' }).getAttribute('href')).toBe(
      'mailto:jane@example.test',
    )

    fireEvent.change(within(panel).getByLabelText('Status'), {
      target: { value: 'contacted' },
    })

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith({ id: 'i1', status: 'contacted' }))
    expect(await within(panel).findByText('Status updated.')).toBeTruthy()
  })

  it('hides contact buttons that have no usable details', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'View inquiry from Ben Santos' }))

    const panel = screen.getByRole('complementary', { name: 'Inquiry details' })
    expect(within(panel).getByRole('link', { name: 'Call' }).getAttribute('href')).toBe(
      'tel:+639181234567',
    )
    expect(within(panel).getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe(
      'https://wa.me/639181234567',
    )
    expect(within(panel).queryByRole('link', { name: 'Email' })).toBeNull()
  })

  it('shows a friendly error and keeps the old status when an update fails', async () => {
    mutateAsync.mockRejectedValue(new Error('raw database text'))
    renderPage()

    fireEvent.click(screen.getByRole('button', { name: 'View inquiry from Jane Buyer' }))
    const panel = screen.getByRole('complementary', { name: 'Inquiry details' })
    const select = within(panel).getByLabelText('Status') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'closed' } })

    const alert = await within(panel).findByRole('alert')
    expect(alert.textContent).toBe(UPDATE_INQUIRY_STATUS_ERROR)
    expect(alert.textContent).not.toContain('raw database text')
    expect(select.value).toBe('new')
  })

  it('shows an empty state for all and filtered tabs', () => {
    mockInquiries.mockReturnValue(makeResult([]))
    renderPage()
    expect(screen.getByText('No inquiries yet.')).toBeTruthy()

    cleanup()
    mockInquiries.mockReturnValue(makeResult([]))
    renderPage('/admin/inquiries?status=closed')
    expect(screen.getByText('No closed inquiries.')).toBeTruthy()
  })

  it('shows a friendly error state with retry', () => {
    const refetch = vi.fn()
    mockInquiries.mockReturnValue(makeResult([], { isError: true, refetch }))
    renderPage()

    expect(
      screen.getByText("Couldn't load inquiries. Check your connection and try again."),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(refetch).toHaveBeenCalled()
  })
})
