// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/properties/api', () => ({
  usePropertyInquiryCount: vi.fn(),
  useDeleteProperty: vi.fn(),
  useRemovePropertyPhotos: vi.fn(),
}))

import type { PropertyDetail } from '@/features/properties/api'
import {
  useDeleteProperty,
  usePropertyInquiryCount,
  useRemovePropertyPhotos,
} from '@/features/properties/api'
import { DELETE_STATUS_ERROR, INQUIRY_COUNT_ERROR } from '@/features/properties/errors'
import { DeleteListingAction } from './delete-listing-action'

type InquiryCountResult = ReturnType<typeof usePropertyInquiryCount>
type DeleteResult = ReturnType<typeof useDeleteProperty>
type RetryResult = ReturnType<typeof useRemovePropertyPhotos>

const mockInquiryCount = vi.mocked(usePropertyInquiryCount)
const mockDeleteProperty = vi.mocked(useDeleteProperty)
const mockRemovePhotos = vi.mocked(useRemovePropertyPhotos)

const property: Pick<PropertyDetail, 'id' | 'title' | 'status' | 'agent_id'> = {
  id: 'property-1',
  title: 'Sea View House',
  status: 'draft',
  agent_id: 'agent-1',
}

const deleteMutateAsync = vi.fn()
const retryMutateAsync = vi.fn()
const countRefetch = vi.fn()

function setInquiryCount(options: {
  data?: number
  isPending?: boolean
  isError?: boolean
}) {
  mockInquiryCount.mockReturnValue({
    data: options.data,
    isPending: options.isPending ?? false,
    isError: options.isError ?? false,
    refetch: countRefetch,
  } as unknown as InquiryCountResult)
}

function setDeletePending(pending = false) {
  mockDeleteProperty.mockReturnValue({
    mutateAsync: deleteMutateAsync,
    isPending: pending,
  } as unknown as DeleteResult)
}

function setRetryPending(pending = false) {
  mockRemovePhotos.mockReturnValue({
    mutateAsync: retryMutateAsync,
    isPending: pending,
  } as unknown as RetryResult)
}

function renderAction(overrides: Partial<typeof property> = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '/admin/properties/:id/edit',
        element: <DeleteListingAction property={{ ...property, ...overrides }} />,
      },
      { path: '/admin/properties', element: <div>Properties list</div> },
    ],
    { initialEntries: [`/admin/properties/${property.id}/edit`] },
  )
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  mockInquiryCount.mockReset()
  mockDeleteProperty.mockReset()
  mockRemovePhotos.mockReset()
  deleteMutateAsync.mockReset()
  retryMutateAsync.mockReset()
  countRefetch.mockReset()
  setInquiryCount({ data: 0 })
  setDeletePending()
  setRetryPending()
})

afterEach(() => {
  cleanup()
})

describe('DeleteListingAction', () => {
  it('tells the owner to archive non-draft and non-archived listings first', () => {
    renderAction({ status: 'active' })

    expect(screen.getByText('Archive this listing before deleting it.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete listing' })).toBeNull()
  })

  it('shows inline confirmation with the listing name, irreversible warning and inquiry count', () => {
    setInquiryCount({ data: 2 })
    renderAction({ status: 'archived' })

    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))

    expect(
      screen.getByText('Delete “Sea View House”? This cannot be undone.'),
    ).toBeTruthy()
    expect(
      screen.getByText(
        '2 inquiries are linked to this listing and will lose their listing link.',
      ),
    ).toBeTruthy()
  })

  it('uses singular and zero inquiry wording', () => {
    setInquiryCount({ data: 1 })
    renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    expect(
      screen.getByText('1 inquiry is linked to this listing and will lose its listing link.'),
    ).toBeTruthy()

    cleanup()
    setInquiryCount({ data: 0 })
    renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    expect(
      screen.getByText(
        '0 inquiries are linked to this listing, so no inquiry will lose its listing link.',
      ),
    ).toBeTruthy()
  })

  it('cancels the confirmation without deleting', () => {
    renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Delete listing' })).toBeTruthy()
    expect(deleteMutateAsync).not.toHaveBeenCalled()
  })

  it('deletes the listing and returns to the properties list', async () => {
    deleteMutateAsync.mockResolvedValue({ status: 'deleted' })
    const router = renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete listing' }))

    await waitFor(() =>
      expect(deleteMutateAsync).toHaveBeenCalledWith({
        id: 'property-1',
        agentId: 'agent-1',
        status: 'draft',
      }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/properties'))
  })

  it('shows a friendly delete error from the database', async () => {
    deleteMutateAsync.mockRejectedValue(new Error(DELETE_STATUS_ERROR))
    renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete listing' }))

    expect(await screen.findByRole('alert')).toHaveProperty('textContent', DELETE_STATUS_ERROR)
  })

  it('shows cleanup failure details and retries remaining files in-session', async () => {
    deleteMutateAsync.mockResolvedValue({
      status: 'cleanup-failed',
      listingId: 'property-1',
      remainingPaths: ['agent-1/property-1/a.webp', 'agent-1/property-1/b.webp'],
    })
    retryMutateAsync.mockResolvedValueOnce(['agent-1/property-1/b.webp'])
    const router = renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete listing' }))

    expect(await screen.findByText('property-1')).toBeTruthy()
    expect(screen.getByText('agent-1/property-1/a.webp')).toBeTruthy()
    expect(screen.getByText('agent-1/property-1/b.webp')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Retry cleanup' }))
    await waitFor(() =>
      expect(retryMutateAsync).toHaveBeenCalledWith({
        agentId: 'agent-1',
        propertyId: 'property-1',
        paths: ['agent-1/property-1/a.webp', 'agent-1/property-1/b.webp'],
      }),
    )
    expect(await screen.findByText('agent-1/property-1/b.webp')).toBeTruthy()
    expect(screen.queryByText('agent-1/property-1/a.webp')).toBeNull()

    retryMutateAsync.mockResolvedValueOnce([])
    fireEvent.click(screen.getByRole('button', { name: 'Retry cleanup' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/properties'))
  })

  it('blocks confirmation and offers retry when the inquiry count fails', () => {
    setInquiryCount({ isError: true })
    renderAction()
    fireEvent.click(screen.getByRole('button', { name: 'Delete listing' }))

    expect(screen.getByText(INQUIRY_COUNT_ERROR)).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Yes, delete listing' }) as HTMLButtonElement).disabled,
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Retry count' }))
    expect(countRefetch).toHaveBeenCalledTimes(1)
  })
})
