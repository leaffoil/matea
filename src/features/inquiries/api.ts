import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import type { PropertyStatus } from '@/features/properties/api'

type InquiryRow = Database['public']['Tables']['inquiries']['Row']
export type InquiryStatus = Database['public']['Enums']['inquiry_status']

export const INQUIRY_STATUSES = [
  'new',
  'contacted',
  'closed',
] as const satisfies readonly InquiryStatus[]
export const INQUIRY_PAGE_SIZE = 20
export const UPDATE_INQUIRY_STATUS_ERROR =
  "Couldn't update the inquiry status. Check your connection and try again."

// The owner can SELECT all inquiry columns and the properties policies allow
// reading their own draft and non-active rows, so the embedded property is
// visible for every inquiry the owner can read.
const INQUIRY_COLUMNS =
  'id,property_id,agent_id,name,email,phone,message,status,created_at,property:properties(title,slug,status)'

export type InquiryProperty = {
  title: string
  slug: string
  status: PropertyStatus
}

export type InquiryListItem = InquiryRow & {
  property: InquiryProperty | null
}

export type InquiryListResult = {
  items: InquiryListItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

function positiveInteger(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(1, Math.trunc(value))
}

export async function fetchInquiries(
  options: {
    status?: InquiryStatus | null
    page?: number
    pageSize?: number
  } = {},
): Promise<InquiryListResult> {
  const status = options.status ?? null
  const page = positiveInteger(options.page ?? 1, 1)
  const pageSize = positiveInteger(options.pageSize ?? INQUIRY_PAGE_SIZE, INQUIRY_PAGE_SIZE)
  const from = (page - 1) * pageSize

  let query = supabase.from('inquiries').select(INQUIRY_COLUMNS, { count: 'exact' })
  if (status) query = query.eq('status', status)

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(from, from + pageSize - 1)

  if (error) throw error

  const items = (data ?? []) as unknown as InquiryListItem[]
  const total = typeof count === 'number' ? count : items.length
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function fetchUnreadInquiryCount(): Promise<number> {
  const { count, error } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new')

  if (error) throw error
  return count ?? 0
}

export async function updateInquiryStatus(input: {
  id: string
  status: InquiryStatus
}): Promise<Pick<InquiryRow, 'id' | 'status'>> {
  const { data, error } = await supabase
    .from('inquiries')
    .update({ status: input.status })
    .eq('id', input.id)
    .select('id,status')
    .single()

  if (error) throw new Error(UPDATE_INQUIRY_STATUS_ERROR)
  return data as Pick<InquiryRow, 'id' | 'status'>
}

export function useInquiries(options: { status?: InquiryStatus | null; page?: number }) {
  const status = options.status ?? null
  const page = positiveInteger(options.page ?? 1, 1)

  return useQuery({
    queryKey: ['inquiries', 'list', status ?? 'all', page],
    queryFn: () => fetchInquiries({ status, page }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })
}

export function useUnreadInquiryCount() {
  return useQuery({
    queryKey: ['inquiries', 'unread-count'],
    queryFn: fetchUnreadInquiryCount,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  })
}

export function useUpdateInquiryStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateInquiryStatus,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['inquiries', 'list'] })
      const previous = queryClient.getQueriesData<InquiryListResult>({
        queryKey: ['inquiries', 'list'],
      })
      queryClient.setQueriesData<InquiryListResult>({ queryKey: ['inquiries', 'list'] }, (old) =>
        old
          ? {
              ...old,
              items: old.items.map((item) =>
                item.id === variables.id ? { ...item, status: variables.status } : item,
              ),
            }
          : old,
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.previous ?? []) {
        queryClient.setQueryData(key, data)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })
}
