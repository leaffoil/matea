import { describe, expect, it, vi } from 'vitest'

const { useQuery } = vi.hoisted(() => ({ useQuery: vi.fn() }))

vi.mock('@tanstack/react-query', () => ({
  useQuery,
  useMutation: vi.fn(),
  useQueryClient: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { from: vi.fn() },
}))

import { useInquiries, useUnreadInquiryCount } from './api'

const freshness = {
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: true,
}

describe('inquiry hooks freshness', () => {
  it('refreshes the unread count on focus and every 60 seconds while visible', () => {
    useQuery.mockClear()
    useUnreadInquiryCount()

    expect(useQuery).toHaveBeenCalledWith(expect.objectContaining(freshness))
  })

  it('refreshes the inquiry list on focus and every 60 seconds while visible', () => {
    useQuery.mockClear()
    useInquiries({})

    expect(useQuery).toHaveBeenCalledWith(expect.objectContaining(freshness))
  })
})
