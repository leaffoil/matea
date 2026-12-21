import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: mocks.from,
  },
}))

import {
  fetchInquiries,
  fetchUnreadInquiryCount,
  updateInquiryStatus,
  UPDATE_INQUIRY_STATUS_ERROR,
} from './api'

type QueryResult = { data?: unknown; error?: unknown; count?: number | null }

class MockQuery implements PromiseLike<QueryResult> {
  ops: Array<{ method: string; args: unknown[] }> = []
  private readonly result: QueryResult

  constructor(result: QueryResult) {
    this.result = result
  }

  private record(method: string, args: unknown[]) {
    this.ops.push({ method, args })
    return this
  }

  select(...args: unknown[]) {
    return this.record('select', args)
  }
  eq(...args: unknown[]) {
    return this.record('eq', args)
  }
  order(...args: unknown[]) {
    return this.record('order', args)
  }
  range(...args: unknown[]) {
    return this.record('range', args)
  }
  update(...args: unknown[]) {
    return this.record('update', args)
  }
  single(...args: unknown[]) {
    this.record('single', args)
    return Promise.resolve(this.result)
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.result).then(onfulfilled, onrejected)
  }
}

function mockQuery(result: QueryResult): MockQuery {
  const query = new MockQuery(result)
  mocks.from.mockReturnValue(query)
  return query
}

function opArgs(query: MockQuery, method: string): unknown[] | undefined {
  return query.ops.find((op) => op.method === method)?.args
}

beforeEach(() => {
  mocks.from.mockReset()
})

describe('fetchInquiries', () => {
  it('selects owner-readable columns with the embedded property and orders newest first', async () => {
    const query = mockQuery({
      data: [
        {
          id: 'i1',
          property_id: 'p1',
          agent_id: 'a1',
          name: 'Jane',
          email: 'jane@example.test',
          phone: null,
          message: 'Hello',
          status: 'new',
          created_at: '2026-12-20T00:00:00.000Z',
          property: { title: 'Sea View House', slug: 'sea-view-house', status: 'active' },
        },
      ],
      error: null,
      count: 1,
    })

    const result = await fetchInquiries()

    expect(mocks.from).toHaveBeenCalledWith('inquiries')
    const selected = opArgs(query, 'select')?.[0] as string
    expect(selected).toBe(
      'id,property_id,agent_id,name,email,phone,message,status,created_at,property:properties(title,slug,status)',
    )
    expect(selected).not.toContain('active_properties')
    expect(opArgs(query, 'select')?.[1]).toEqual({ count: 'exact' })
    expect(opArgs(query, 'eq')).toBeUndefined()
    expect(query.ops.filter((op) => op.method === 'order').map((op) => op.args)).toEqual([
      ['created_at', { ascending: false }],
      ['id', { ascending: true }],
    ])
    expect(opArgs(query, 'range')).toEqual([0, 19])
    expect(result).toMatchObject({
      total: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
      items: [{ id: 'i1' }],
    })
    expect(result.items[0].property).toEqual({
      title: 'Sea View House',
      slug: 'sea-view-house',
      status: 'active',
    })
  })

  it('filters by status and paginates 20 rows per page', async () => {
    const query = mockQuery({ data: [], error: null, count: 45 })

    const result = await fetchInquiries({ status: 'contacted', page: 2 })

    expect(opArgs(query, 'eq')).toEqual(['status', 'contacted'])
    expect(opArgs(query, 'range')).toEqual([20, 39])
    expect(result).toMatchObject({ total: 45, page: 2, pageSize: 20, totalPages: 3 })
  })

  it('clamps invalid page and pageSize values', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })

    const result = await fetchInquiries({ page: -3, pageSize: 0 })

    expect(opArgs(query, 'range')).toEqual([0, 0])
    expect(result).toMatchObject({ page: 1, pageSize: 1, total: 0, totalPages: 1 })
  })

  it('falls back to the item count when the total is missing', async () => {
    mockQuery({ data: [{ id: 'i1' }, { id: 'i2' }], error: null, count: null })

    const result = await fetchInquiries({ status: 'new' })

    expect(result.total).toBe(2)
  })

  it('throws query errors without rewriting them', async () => {
    const error = { message: 'query failed' }
    mockQuery({ data: null, error, count: null })

    await expect(fetchInquiries()).rejects.toBe(error)
  })
})

describe('fetchUnreadInquiryCount', () => {
  it('counts only new inquiries with a head-only query', async () => {
    const query = mockQuery({ data: null, error: null, count: 3 })

    await expect(fetchUnreadInquiryCount()).resolves.toBe(3)

    expect(mocks.from).toHaveBeenCalledWith('inquiries')
    expect(opArgs(query, 'select')).toEqual(['id', { count: 'exact', head: true }])
    expect(opArgs(query, 'eq')).toEqual(['status', 'new'])
  })

  it('defaults to zero when count is missing and throws query errors', async () => {
    mockQuery({ data: null, error: null, count: null })
    await expect(fetchUnreadInquiryCount()).resolves.toBe(0)

    const error = { message: 'raw error' }
    mockQuery({ data: null, error, count: null })
    await expect(fetchUnreadInquiryCount()).rejects.toBe(error)
  })
})

describe('updateInquiryStatus', () => {
  it('updates only the status column and returns the updated id and status', async () => {
    const query = mockQuery({ data: { id: 'i1', status: 'contacted' }, error: null })

    const result = await updateInquiryStatus({ id: 'i1', status: 'contacted' })

    expect(mocks.from).toHaveBeenCalledWith('inquiries')
    expect(opArgs(query, 'update')).toEqual([{ status: 'contacted' }])
    expect(opArgs(query, 'eq')).toEqual(['id', 'i1'])
    expect(opArgs(query, 'select')).toEqual(['id,status'])
    expect(opArgs(query, 'single')).toEqual([])
    expect(result).toEqual({ id: 'i1', status: 'contacted' })
  })

  it('hides raw update errors behind a friendly message', async () => {
    mockQuery({ data: null, error: { message: 'raw database text' } })

    const caught = await updateInquiryStatus({ id: 'i1', status: 'closed' }).catch(
      (error: unknown) => error,
    )
    expect(caught).toBeInstanceOf(Error)
    expect((caught as Error).message).toBe(UPDATE_INQUIRY_STATUS_ERROR)
    expect((caught as Error).message).not.toContain('raw database text')
  })
})
