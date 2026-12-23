import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  storageFrom: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: mocks.from,
    storage: { from: mocks.storageFrom },
  },
}))

import {
  DELETE_ERROR,
  DELETE_STATUS_ERROR,
} from './errors'
import {
  deleteProperty,
  fetchPropertyInquiryCount,
  removePropertyPhotos,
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
  delete(...args: unknown[]) {
    return this.record('delete', args)
  }
  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve(this.result).then(onfulfilled, onrejected)
  }
}

function opArgs(query: MockQuery, method: string): unknown[] | undefined {
  return query.ops.find((op) => op.method === method)?.args
}

const agentId = 'agent-1'
const propertyId = 'property-1'

function storageMock() {
  const list = vi.fn().mockResolvedValue({ data: [], error: null })
  const remove = vi.fn().mockResolvedValue({ error: null })
  mocks.storageFrom.mockReturnValue({ list, remove })
  return { list, remove }
}

beforeEach(() => {
  mocks.from.mockReset()
  mocks.storageFrom.mockReset()
})

describe('deleteProperty', () => {
  it.each(['active', 'reserved', 'sold', 'rented'] as const)(
    'rejects a %s listing before touching the database or storage',
    async (status) => {
      await expect(
        deleteProperty({ id: propertyId, agentId, status }),
      ).rejects.toThrow(DELETE_STATUS_ERROR)
      expect(mocks.from).not.toHaveBeenCalled()
      expect(mocks.storageFrom).not.toHaveBeenCalled()
    },
  )

  it('reads image rows and lists the folder before deleting, then removes all paths', async () => {
    const images = new MockQuery({
      data: [
        { storage_path: `${agentId}/${propertyId}/row.webp` },
        { storage_path: `${agentId}/${propertyId}/shared.webp` },
      ],
      error: null,
    })
    const deleted = new MockQuery({ data: [{ id: propertyId }], error: null })
    mocks.from.mockReturnValueOnce(images).mockReturnValueOnce(deleted)
    const { list, remove } = storageMock()
    list
      .mockResolvedValueOnce({
        data: [
          { name: 'shared.webp', id: 'shared-id' },
          { name: 'stray.webp', id: 'stray-id' },
          { name: 'nested', id: null },
        ],
        error: null,
      })
      .mockResolvedValueOnce({ data: [], error: null })

    await expect(deleteProperty({ id: propertyId, agentId, status: 'draft' })).resolves.toEqual({
      status: 'deleted',
    })

    expect(images.ops.map((op) => op.method)).toEqual(['select', 'eq'])
    expect(opArgs(images, 'eq')).toEqual(['property_id', propertyId])
    expect(deleted.ops.map((op) => op.method)).toEqual(['delete', 'eq', 'select'])
    expect(opArgs(deleted, 'eq')).toEqual(['id', propertyId])
    expect(opArgs(deleted, 'select')).toEqual(['id'])
    expect(list).toHaveBeenNthCalledWith(1, `${agentId}/${propertyId}`, {
      limit: 100,
      offset: 0,
    })
    expect(remove).toHaveBeenCalledWith([
      `${agentId}/${propertyId}/row.webp`,
      `${agentId}/${propertyId}/shared.webp`,
      `${agentId}/${propertyId}/stray.webp`,
    ])
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('never lists the agent root or removes the agent profile photo', async () => {
    const images = new MockQuery({
      data: [{ storage_path: `${agentId}/${propertyId}/photo.webp` }],
      error: null,
    })
    const deleted = new MockQuery({ data: [{ id: propertyId }], error: null })
    mocks.from.mockReturnValueOnce(images).mockReturnValueOnce(deleted)
    const { list, remove } = storageMock()
    list
      .mockResolvedValueOnce({
        data: [{ name: 'photo.webp', id: 'photo-id' }],
        error: null,
      })
      .mockResolvedValueOnce({ data: [], error: null })

    await expect(
      deleteProperty({ id: propertyId, agentId, status: 'draft' }),
    ).resolves.toEqual({ status: 'deleted' })

    for (const [folder] of list.mock.calls) {
      expect(folder).toBe(`${agentId}/${propertyId}`)
    }
    expect(list).not.toHaveBeenCalledWith(agentId, expect.anything())
    expect(remove).toHaveBeenCalledWith([`${agentId}/${propertyId}/photo.webp`])
    expect(remove.mock.calls.flatMap(([paths]) => paths as string[])).not.toContain(
      `${agentId}/profile.webp`,
    )
  })

  it('reads the image rows and folder before deleting the row', async () => {
    const callOrder: string[] = []
    const images = new MockQuery({ data: [], error: null })
    images.then = ((resolve, reject) => {
      callOrder.push('images')
      return Promise.resolve({ data: [], error: null }).then(resolve, reject)
    }) as MockQuery['then']
    const deleted = new MockQuery({ data: [{ id: propertyId }], error: null })
    deleted.then = ((resolve, reject) => {
      callOrder.push('delete')
      return Promise.resolve({ data: [{ id: propertyId }], error: null }).then(resolve, reject)
    }) as MockQuery['then']
    mocks.from.mockReturnValueOnce(images).mockReturnValueOnce(deleted)
    const { list } = storageMock()
    list.mockImplementationOnce(async () => {
      callOrder.push('list')
      return { data: [], error: null }
    })

    await deleteProperty({ id: propertyId, agentId, status: 'archived' })

    expect(callOrder.slice(0, 2).sort()).toEqual(['images', 'list'])
    expect(callOrder[2]).toBe('delete')
  })

  it('aborts before deleting when reading image paths or listing the folder fails', async () => {
    const images = new MockQuery({ data: null, error: new Error('read failed') })
    mocks.from.mockReturnValueOnce(images)
    const { list } = storageMock()
    list.mockResolvedValue({ data: [], error: null })

    await expect(
      deleteProperty({ id: propertyId, agentId, status: 'draft' }),
    ).rejects.toThrow(DELETE_ERROR)
    expect(mocks.from).toHaveBeenCalledTimes(1)
    expect(mocks.storageFrom).toHaveBeenCalledTimes(1)
    expect(list).toHaveBeenCalledTimes(1)

    mocks.from.mockReset()
    mocks.storageFrom.mockReset()
    const imagesAgain = new MockQuery({ data: [], error: null })
    mocks.from.mockReturnValueOnce(imagesAgain)
    const storageAgain = storageMock()
    storageAgain.list.mockResolvedValue({ data: null, error: new Error('list failed') })

    await expect(
      deleteProperty({ id: propertyId, agentId, status: 'draft' }),
    ).rejects.toThrow(DELETE_ERROR)
    expect(mocks.from).toHaveBeenCalledTimes(1)
    expect(storageAgain.remove).not.toHaveBeenCalled()
  })

  it('treats a zero-row delete as not allowed and keeps storage untouched', async () => {
    const images = new MockQuery({ data: [], error: null })
    const deleted = new MockQuery({ data: [], error: null })
    mocks.from.mockReturnValueOnce(images).mockReturnValueOnce(deleted)
    const { list, remove } = storageMock()
    list.mockResolvedValue({ data: [], error: null })

    await expect(
      deleteProperty({ id: propertyId, agentId, status: 'draft' }),
    ).rejects.toThrow(DELETE_STATUS_ERROR)
    expect(remove).not.toHaveBeenCalled()
  })

  it('returns cleanup failure details when storage removal fails', async () => {
    const images = new MockQuery({
      data: [{ storage_path: `${agentId}/${propertyId}/row.webp` }],
      error: null,
    })
    const deleted = new MockQuery({ data: [{ id: propertyId }], error: null })
    mocks.from.mockReturnValueOnce(images).mockReturnValueOnce(deleted)
    const { list, remove } = storageMock()
    list
      .mockResolvedValueOnce({
        data: [{ name: 'stray.webp', id: 'stray-id' }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ name: 'stray.webp', id: 'stray-id' }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ name: 'row.webp', id: 'row-id' }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ name: 'row.webp', id: 'row-id' }],
        error: null,
      })
      .mockResolvedValueOnce({ data: [], error: null })
    remove.mockResolvedValue({ data: null, error: new Error('partial failure') })

    await expect(
      deleteProperty({ id: propertyId, agentId, status: 'draft' }),
    ).resolves.toEqual({
      status: 'cleanup-failed',
      listingId: propertyId,
      remainingPaths: [`${agentId}/${propertyId}/row.webp`],
    })

    remove.mockResolvedValue({ error: null })

    await expect(
      removePropertyPhotos(agentId, propertyId, [`${agentId}/${propertyId}/row.webp`]),
    ).resolves.toEqual([])
    expect(remove).toHaveBeenLastCalledWith([`${agentId}/${propertyId}/row.webp`])
  })
})

describe('fetchPropertyInquiryCount', () => {
  it('counts linked inquiries with a head-only owner query', async () => {
    const query = new MockQuery({ data: null, error: null, count: 2 })
    mocks.from.mockReturnValue(query)

    await expect(fetchPropertyInquiryCount(propertyId)).resolves.toBe(2)

    expect(mocks.from).toHaveBeenCalledWith('inquiries')
    expect(opArgs(query, 'select')).toEqual(['id', { count: 'exact', head: true }])
    expect(opArgs(query, 'eq')).toEqual(['property_id', propertyId])
  })

  it('throws query errors', async () => {
    const error = new Error('count failed')
    mocks.from.mockReturnValue(new MockQuery({ data: null, error, count: null }))

    await expect(fetchPropertyInquiryCount(propertyId)).rejects.toBe(error)
  })
})
