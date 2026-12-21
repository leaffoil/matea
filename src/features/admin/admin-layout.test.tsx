// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ signOut: vi.fn() }),
}))

vi.mock('@/features/auth/use-current-agent', () => ({
  useCurrentAgent: () => ({ data: { full_name: 'Local Agent' } }),
}))

vi.mock('@/features/inquiries/api', () => ({
  useUnreadInquiryCount: vi.fn(),
}))

import { useUnreadInquiryCount } from '@/features/inquiries/api'
import { AdminLayout } from './admin-layout'

const mockUnread = vi.mocked(useUnreadInquiryCount)

function renderLayout() {
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <AdminLayout>
        <div>Page content</div>
      </AdminLayout>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  mockUnread.mockReset()
})

afterEach(() => {
  cleanup()
})

describe('AdminLayout inquiries nav', () => {
  it('shows the unread inquiry count badge linking to the inbox', () => {
    mockUnread.mockReturnValue({ data: 3 } as unknown as ReturnType<typeof useUnreadInquiryCount>)
    renderLayout()

    const link = screen.getByRole('link', { name: /Inquiries/ })
    expect(link.getAttribute('href')).toBe('/admin/inquiries')
    expect(within(link).getByText('3')).toBeTruthy()
    expect(within(link).getByLabelText('3 unread')).toBeTruthy()
  })

  it('hides the badge when there are no unread inquiries', () => {
    mockUnread.mockReturnValue({ data: 0 } as unknown as ReturnType<typeof useUnreadInquiryCount>)
    renderLayout()

    const link = screen.getByRole('link', { name: 'Inquiries' })
    expect(link.textContent).toContain('Inquiries')
    expect(within(link).queryByText('0')).toBeNull()
  })

  it('caps the visible badge at 99+ while keeping the full count label', () => {
    mockUnread.mockReturnValue({ data: 120 } as unknown as ReturnType<typeof useUnreadInquiryCount>)
    renderLayout()

    const link = screen.getByRole('link', { name: /Inquiries/ })
    expect(within(link).getByText('99+')).toBeTruthy()
    expect(within(link).getByLabelText('120 unread')).toBeTruthy()
  })
})
