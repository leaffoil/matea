import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  invoke: vi.fn(),
}))

vi.mock('@/lib/supabase', () => {
  const client = {
    from: mocks.from,
    rpc: mocks.rpc,
    functions: { invoke: mocks.invoke },
    storage: {
      from: () => ({
        createSignedUrl: async (path: string) => ({
          data: { signedUrl: `https://cdn.test/${path}` },
          error: null,
        }),
      }),
    },
  }
  return { supabase: client, publicSupabase: client }
})

import { PUBLIC_PROPERTY_COLUMNS } from '@/features/properties/api'
import {
  fetchPublicAgentContact,
  fetchPublicCities,
  fetchPublicHomeListings,
  fetchPublicProperties,
  fetchPublicPropertyBySlug,
  submitInquiry,
} from './api'
import type { ListingType, PublicPropertyFilters } from './filters'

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
  ilike(...args: unknown[]) {
    return this.record('ilike', args)
  }
  gte(...args: unknown[]) {
    return this.record('gte', args)
  }
  lte(...args: unknown[]) {
    return this.record('lte', args)
  }
  or(...args: unknown[]) {
    return this.record('or', args)
  }
  order(...args: unknown[]) {
    return this.record('order', args)
  }
  range(...args: unknown[]) {
    return this.record('range', args)
  }
  limit(...args: unknown[]) {
    return this.record('limit', args)
  }
  maybeSingle(...args: unknown[]) {
    return this.record('maybeSingle', args)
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
  mocks.rpc.mockReset()
  mocks.invoke.mockReset()
})

describe('fetchPublicProperties pagination', () => {
  it('clamps pageSize to 1..MAX_PAGE_SIZE but allows pages above 10', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    const result = await fetchPublicProperties({}, 99, 999)

    expect(result.page).toBe(99)
    expect(result.pageSize).toBe(24)
    expect(opArgs(query, 'range')).toEqual([2352, 2375])
  })

  it('clamps non-positive values up to 1', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    const result = await fetchPublicProperties({}, 0, 0)

    expect(result.page).toBe(1)
    expect(result.pageSize).toBe(1)
    expect(opArgs(query, 'range')).toEqual([0, 0])
  })

  it('does not cap totalPages', async () => {
    mockQuery({ data: [], error: null, count: 1000 })
    const result = await fetchPublicProperties({}, 1, 12)

    expect(result.total).toBe(1000)
    expect(result.totalPages).toBe(84)
  })

  it('returns an empty page with the real total on a PGRST103/416 out-of-range page', async () => {
    const outOfRange = new MockQuery({
      data: null,
      error: { code: 'PGRST103', status: 416, message: 'Requested range not satisfiable' },
      count: null,
    })
    const countQuery = new MockQuery({ data: null, error: null, count: 1 })
    mocks.from.mockReturnValueOnce(outOfRange).mockReturnValueOnce(countQuery)

    const result = await fetchPublicProperties({}, 300, 12)

    expect(result).toEqual({ items: [], total: 1, page: 300, pageSize: 12, totalPages: 1 })
    expect(opArgs(countQuery, 'select')).toEqual([
      PUBLIC_PROPERTY_COLUMNS,
      { count: 'exact', head: true },
    ])
  })
})

describe('fetchPublicProperties keyword escaping', () => {
  async function orClause(q: string): Promise<string> {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ q })
    return (opArgs(query, 'or')?.[0] as string) ?? ''
  }

  it('replaces a comma so it cannot split the filter', async () => {
    const clause = await orClause('a,b')
    expect(clause).toContain('title.ilike.%a b%')
    expect(clause).toContain('city.ilike.%a b%')
    expect(clause).toContain('area_name.ilike.%a b%')
  })

  it('escapes the %, _, * and backslash LIKE wildcards', async () => {
    expect(await orClause('50%')).toContain('%50\\%%')
    expect(await orClause('a_b')).toContain('%a\\_b%')
    expect(await orClause('*')).toContain('%\\*%')
    expect(await orClause('\\')).toContain('%\\\\%')
  })

  it('strips parentheses so it cannot inject an extra filter', async () => {
    const clause = await orClause('x)or(id.eq.1')
    expect(clause).not.toContain('(')
    expect(clause).not.toContain(')')
    expect(clause).toContain('%x or id.eq.1%')
  })

  it("strips the apostrophe in O'Brien", async () => {
    const clause = await orClause("O'Brien")
    expect(clause).not.toContain("'")
    expect(clause).toContain('%O Brien%')
  })

  it('ignores empty keywords', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ q: '   ' })
    expect(opArgs(query, 'or')).toBeUndefined()
  })
})

describe('fetchPublicProperties filters', () => {
  it('ignores unknown enum values', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    const filters = {
      listing_type: 'bogus' as unknown as ListingType,
      property_type: 'nope',
    } as unknown as PublicPropertyFilters
    await fetchPublicProperties(filters)

    expect(query.ops.some((op) => op.method === 'eq' && op.args[0] === 'listing_type')).toBe(false)
    expect(query.ops.some((op) => op.method === 'eq' && op.args[0] === 'property_type')).toBe(false)
  })

  it('swaps reversed min and max price bounds', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ min_price: 5000000, max_price: 1000000 })

    expect(query.ops.filter((op) => op.method === 'gte').map((op) => op.args)).toEqual([
      ['price', 1000000],
    ])
    expect(query.ops.filter((op) => op.method === 'lte').map((op) => op.args)).toEqual([
      ['price', 5000000],
    ])
  })

  it('applies known filters and numeric minimums', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({
      listing_type: 'rent',
      property_type: 'condo',
      city: ' Cebu City ',
      province: 'Cebu',
      min_price: 1000,
      max_price: 5000,
      bedrooms: 2,
      bathrooms: 1.5,
      furnishing: 'fully_furnished',
      property_condition: 'resale',
      is_featured: true,
    })

    const eqs = query.ops.filter((op) => op.method === 'eq').map((op) => op.args)
    expect(eqs).toEqual([
      ['listing_type', 'rent'],
      ['property_type', 'condo'],
      ['furnishing', 'fully_furnished'],
      ['property_condition', 'resale'],
      ['is_featured', true],
    ])
    expect(query.ops.filter((op) => op.method === 'ilike').map((op) => op.args)).toEqual([
      ['city', 'Cebu City'],
      ['province', 'Cebu'],
    ])
    expect(opArgs(query, 'gte')).toEqual(['price', 1000])
    const gtes = query.ops.filter((op) => op.method === 'gte').map((op) => op.args)
    expect(gtes).toEqual([
      ['price', 1000],
      ['bedrooms', 2],
      ['bathrooms', 1.5],
    ])
    expect(query.ops.filter((op) => op.method === 'lte').map((op) => op.args)).toEqual([
      ['price', 5000],
    ])
  })
})

describe('fetchPublicProperties location filters', () => {
  it('matches city and province case-insensitively with escaped wildcards', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ city: 'Cebu*', province: '50%_\\' })

    expect(query.ops.filter((op) => op.method === 'ilike').map((op) => op.args)).toEqual([
      ['city', 'Cebu\\*'],
      ['province', '50\\%\\_\\\\'],
    ])
  })
})

describe('fetchPublicProperties sorting', () => {
  it('defaults to newest with an id tiebreak', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({})

    expect(query.ops.filter((op) => op.method === 'order').map((op) => op.args)).toEqual([
      ['published_at', { ascending: false, nullsFirst: false }],
      ['id', { ascending: true }],
    ])
  })

  it('sorts price ascending with an id tiebreak', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ sort: 'price_asc' })

    expect(query.ops.filter((op) => op.method === 'order').map((op) => op.args)).toEqual([
      ['price', { ascending: true, nullsFirst: false }],
      ['id', { ascending: true }],
    ])
  })

  it('sorts price descending with an id tiebreak', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({ sort: 'price_desc' })

    expect(query.ops.filter((op) => op.method === 'order').map((op) => op.args)).toEqual([
      ['price', { ascending: false, nullsFirst: false }],
      ['id', { ascending: true }],
    ])
  })
})

describe('fetchPublicProperties view access', () => {
  it('queries only active_properties and never selects latitude or longitude', async () => {
    const query = mockQuery({ data: [], error: null, count: 0 })
    await fetchPublicProperties({})

    expect(mocks.from).toHaveBeenCalledWith('active_properties')
    expect(mocks.from).not.toHaveBeenCalledWith('properties')
    const select = opArgs(query, 'select')?.[0] as string
    expect(select).not.toMatch(/latitude|longitude/)
  })
})

describe('fetchPublicCities', () => {
  it('reads active_properties city values, deduplicates and sorts them', async () => {
    const query = mockQuery({
      data: [
        { city: 'Makati' },
        { city: 'Cebu City' },
        { city: ' Makati ' },
        { city: null },
        { city: '   ' },
      ],
      error: null,
    })

    await expect(fetchPublicCities()).resolves.toEqual(['Cebu City', 'Makati'])
    expect(mocks.from).toHaveBeenCalledWith('active_properties')
    expect(opArgs(query, 'select')).toEqual(['city'])
  })
})

describe('fetchPublicHomeListings', () => {
  it('returns up to 3 featured listings without a fallback query', async () => {
    const item = { id: 'p1', slug: 'featured-home', is_featured: true }
    const query = mockQuery({ data: [item], error: null, count: 1 })

    await expect(fetchPublicHomeListings()).resolves.toEqual({
      mode: 'featured',
      items: [item],
    })

    expect(mocks.from).toHaveBeenCalledTimes(1)
    expect(mocks.from).toHaveBeenCalledWith('active_properties')
    expect(opArgs(query, 'select')?.[0]).toBe(PUBLIC_PROPERTY_COLUMNS)
    expect(query.ops.filter((op) => op.method === 'eq').map((op) => op.args)).toEqual([
      ['is_featured', true],
    ])
    expect(opArgs(query, 'range')).toEqual([0, 2])
  })

  it('falls back to newest active listings only when featured is empty', async () => {
    const featured = new MockQuery({ data: [], error: null, count: 0 })
    const latest = new MockQuery({
      data: [{ id: 'p2', slug: 'latest-home', is_featured: false }],
      error: null,
      count: 1,
    })
    mocks.from.mockReturnValueOnce(featured).mockReturnValueOnce(latest)

    const result = await fetchPublicHomeListings()

    expect(result.mode).toBe('latest')
    expect(result.items.map((item) => item.id)).toEqual(['p2'])
    expect(featured.ops.some((op) => op.method === 'eq' && op.args[0] === 'is_featured')).toBe(
      true,
    )
    expect(latest.ops.some((op) => op.method === 'eq' && op.args[0] === 'is_featured')).toBe(
      false,
    )
    expect(opArgs(latest, 'range')).toEqual([0, 2])
  })
})

describe('fetchPublicAgentContact', () => {
  it('queries agent_contacts with explicit columns and limit 1', async () => {
    const agent = { id: 'a1', full_name: 'Agent' }
    const query = mockQuery({ data: agent, error: null })

    await expect(fetchPublicAgentContact()).resolves.toEqual(agent)

    expect(mocks.from).toHaveBeenCalledWith('agent_contacts')
    expect(opArgs(query, 'select')).toEqual([
      'id,full_name,phone,email,whatsapp,messenger_username,photo_path,facebook_url',
    ])
    expect(query.ops.filter((op) => op.method === 'order').map((op) => op.args)).toEqual([
      ['full_name', { ascending: true }],
      ['id', { ascending: true }],
    ])
    expect(opArgs(query, 'limit')).toEqual([1])
  })

  it('returns null when there is no active agent', async () => {
    mockQuery({ data: null, error: null })
    await expect(fetchPublicAgentContact()).resolves.toBeNull()
  })

  it('throws query errors', async () => {
    const error = new Error('agent query failed')
    mockQuery({ data: null, error })
    await expect(fetchPublicAgentContact()).rejects.toBe(error)
  })
})

describe('fetchPublicPropertyBySlug', () => {
  it('returns null when the slug is not found', async () => {
    mocks.from.mockReturnValueOnce(new MockQuery({ data: null, error: null }))
    await expect(fetchPublicPropertyBySlug('missing')).resolves.toBeNull()
  })

  it('loads the view row, ordered images and agent contact', async () => {
    const propertyQuery = new MockQuery({
      data: { id: 'p1', agent_id: 'a1', slug: 'x' },
      error: null,
    })
    const imagesQuery = new MockQuery({
      data: [{ id: 'i1', storage_path: 'a/p/i1.webp', sort_order: 0, alt_text: null, is_cover: true }],
      error: null,
    })
    const agentQuery = new MockQuery({ data: { id: 'a1', full_name: 'Agent' }, error: null })
    mocks.from
      .mockReturnValueOnce(propertyQuery)
      .mockReturnValueOnce(imagesQuery)
      .mockReturnValueOnce(agentQuery)

    const result = await fetchPublicPropertyBySlug('x')

    expect(mocks.from.mock.calls.map((call) => call[0])).toEqual([
      'active_properties',
      'property_images',
      'agent_contacts',
    ])
    expect(result?.images).toHaveLength(1)
    expect(result?.agent?.id).toBe('a1')
    expect(opArgs(imagesQuery, 'order')).toEqual(['sort_order', { ascending: true }])
    const select = opArgs(propertyQuery, 'select')?.[0] as string
    expect(select).not.toMatch(/latitude|longitude/)
  })
})

describe('submitInquiry', () => {
  it('calls the submit-inquiry function with the Turnstile token and no status field', async () => {
    mocks.invoke.mockResolvedValue({ data: { id: 'inquiry-1' }, error: null })

    const id = await submitInquiry({
      agentId: 'a1',
      propertyId: 'p1',
      name: 'Jane',
      email: 'jane@example.test',
      phone: null,
      message: 'Hello',
      turnstileToken: 'turnstile-token',
    })

    expect(id).toBe('inquiry-1')
    const [fn, options] = mocks.invoke.mock.calls[0] as [
      string,
      { body: Record<string, unknown> },
    ]
    expect(fn).toBe('submit-inquiry')
    expect(options.body).not.toHaveProperty('status')
    expect(options.body).toEqual({
      agentId: 'a1',
      propertyId: 'p1',
      name: 'Jane',
      email: 'jane@example.test',
      phone: '',
      message: 'Hello',
      turnstileToken: 'turnstile-token',
    })
  })

  it('throws a friendly message for a known function error code', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: {
        context: new Response(JSON.stringify({ code: 'MI004' }), { status: 400 }),
      },
    })

    await expect(
      submitInquiry({
        agentId: 'a1',
        propertyId: 'p1',
        name: 'Jane',
        message: 'Hi',
        turnstileToken: 'turnstile-token',
      }),
    ).rejects.toThrow('Please enter a valid email address.')
  })

  it('surfaces a friendly verification failure', async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: { code: 'TURNSTILE_FAILED' },
    })

    await expect(
      submitInquiry({
        agentId: 'a1',
        propertyId: 'p1',
        name: 'Jane',
        message: 'Hi',
        turnstileToken: 'bad-token',
      }),
    ).rejects.toThrow("We couldn't verify you're human. Please try again.")
  })

  it('throws the generic message when the function returns unexpected data', async () => {
    mocks.invoke.mockResolvedValue({ data: {}, error: null })

    await expect(
      submitInquiry({
        agentId: 'a1',
        propertyId: 'p1',
        name: 'Jane',
        message: 'Hi',
        turnstileToken: 'turnstile-token',
      }),
    ).rejects.toThrow("Couldn't send your inquiry. Please try again.")
  })
})
