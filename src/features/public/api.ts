import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { publicSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import { PUBLIC_PROPERTY_COLUMNS } from '@/features/properties/api'
import { DEFAULT_PAGE_SIZE, HOME_LISTING_LIMIT, MAX_PAGE_SIZE } from './constants'
import {
  escapeLikePattern,
  keywordToLikePattern,
  normalizePriceRange,
  pickFurnishingType,
  pickListingType,
  pickPropertyCondition,
  pickPropertyType,
  toNonNegativeNumber,
  type PublicPropertyFilters,
} from './filters'
import { INQUIRY_GENERIC_ERROR, mapInquiryError } from './errors'

type ActivePropertyRow = Database['public']['Views']['active_properties']['Row']
type AgentContactRow = Database['public']['Views']['agent_contacts']['Row']
type PropertyImageRow = Database['public']['Tables']['property_images']['Row']

export type PublicAgentContact = AgentContactRow

type RequiredActiveColumn =
  | 'id'
  | 'agent_id'
  | 'slug'
  | 'title'
  | 'listing_type'
  | 'property_type'
  | 'price'
  | 'amenities'
  | 'is_featured'

export type PublicPropertyRow = Omit<ActivePropertyRow, RequiredActiveColumn> & {
  [K in RequiredActiveColumn]: NonNullable<ActivePropertyRow[K]>
}

export type PublicPropertyImage = Pick<
  PropertyImageRow,
  'id' | 'storage_path' | 'sort_order' | 'alt_text' | 'is_cover'
>

export type PublicPropertyDetail = PublicPropertyRow & {
  images: PublicPropertyImage[]
  agent: AgentContactRow | null
}

export type PublicPropertyListResult = {
  items: PublicPropertyRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type PublicHomeListings = {
  mode: 'featured' | 'latest'
  items: PublicPropertyRow[]
}

export type InquiryInput = {
  agentId: string
  propertyId: string
  name: string
  email?: string | null
  phone?: string | null
  message: string
  turnstileToken: string
}

const AGENT_CONTACT_COLUMNS =
  'id,full_name,phone,email,whatsapp,messenger_username,photo_path,facebook_url'
const PROPERTY_IMAGE_COLUMNS = 'id,storage_path,sort_order,alt_text,is_cover'

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(Math.max(Math.trunc(value), min), max)
}

function clampPage(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.max(Math.trunc(value), 1)
}

function isRangeNotSatisfiable(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const { code, status } = error as { code?: unknown; status?: unknown }
  return code === 'PGRST103' || status === 416
}

function buildPublicPropertiesQuery(filters: PublicPropertyFilters, head = false) {
  let query = publicSupabase
    .from('active_properties')
    .select(PUBLIC_PROPERTY_COLUMNS, { count: 'exact', head })

  const pattern = keywordToLikePattern(filters.q)
  if (pattern) {
    query = query.or(
      `title.ilike.${pattern},city.ilike.${pattern},area_name.ilike.${pattern}`,
    )
  }

  const listingType = pickListingType(filters.listing_type)
  if (listingType) query = query.eq('listing_type', listingType)

  const propertyType = pickPropertyType(filters.property_type)
  if (propertyType) query = query.eq('property_type', propertyType)

  const city = typeof filters.city === 'string' ? filters.city.trim() : ''
  if (city) query = query.ilike('city', escapeLikePattern(city))

  const province = typeof filters.province === 'string' ? filters.province.trim() : ''
  if (province) query = query.ilike('province', escapeLikePattern(province))

  const priceRange = normalizePriceRange(filters.min_price, filters.max_price)
  if (priceRange.minPrice !== undefined) query = query.gte('price', priceRange.minPrice)
  if (priceRange.maxPrice !== undefined) query = query.lte('price', priceRange.maxPrice)

  const bedrooms = toNonNegativeNumber(filters.bedrooms)
  if (bedrooms !== undefined) query = query.gte('bedrooms', bedrooms)

  const bathrooms = toNonNegativeNumber(filters.bathrooms)
  if (bathrooms !== undefined) query = query.gte('bathrooms', bathrooms)

  const furnishing = pickFurnishingType(filters.furnishing)
  if (furnishing) query = query.eq('furnishing', furnishing)

  const propertyCondition = pickPropertyCondition(filters.property_condition)
  if (propertyCondition) query = query.eq('property_condition', propertyCondition)

  if (typeof filters.is_featured === 'boolean') {
    query = query.eq('is_featured', filters.is_featured)
  }

  return query
}

// Page numbers below 1 are clamped to 1; there is no upper page cap.
// A request past the last real page returns an empty page after PostgREST
// answers 416/PGRST103, with total fetched by a head-only count query.
export async function fetchPublicProperties(
  filters: PublicPropertyFilters = {},
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
): Promise<PublicPropertyListResult> {
  const safePageSize = clamp(pageSize, 1, MAX_PAGE_SIZE)
  const safePage = clampPage(page)
  const from = (safePage - 1) * safePageSize
  const to = from + safePageSize - 1

  let query = buildPublicPropertiesQuery(filters)

  switch (filters.sort) {
    case 'price_asc':
      query = query
        .order('price', { ascending: true, nullsFirst: false })
        .order('id', { ascending: true })
      break
    case 'price_desc':
      query = query
        .order('price', { ascending: false, nullsFirst: false })
        .order('id', { ascending: true })
      break
    case 'newest':
    default:
      query = query
        .order('published_at', { ascending: false, nullsFirst: false })
        .order('id', { ascending: true })
  }

  const { data, error, count } = await query.range(from, to)
  if (error) {
    if (!isRangeNotSatisfiable(error)) throw error
    const countResult = await buildPublicPropertiesQuery(filters, true)
    if (countResult.error) throw countResult.error
    const total = typeof countResult.count === 'number' ? countResult.count : 0
    return {
      items: [],
      total,
      page: safePage,
      pageSize: safePageSize,
      totalPages: Math.ceil(total / safePageSize),
    }
  }

  const items = (data ?? []) as PublicPropertyRow[]
  const total = typeof count === 'number' ? count : items.length
  const totalPages = Math.ceil(total / safePageSize)

  return { items, total, page: safePage, pageSize: safePageSize, totalPages }
}

export async function fetchPublicHomeListings(): Promise<PublicHomeListings> {
  const featured = await fetchPublicProperties(
    { is_featured: true, sort: 'newest' },
    1,
    HOME_LISTING_LIMIT,
  )
  if (featured.items.length > 0) {
    return { mode: 'featured', items: featured.items }
  }

  const latest = await fetchPublicProperties({ sort: 'newest' }, 1, HOME_LISTING_LIMIT)
  return { mode: 'latest', items: latest.items }
}

export async function fetchPublicAgentContact(): Promise<PublicAgentContact | null> {
  const { data, error } = await publicSupabase
    .from('agent_contacts')
    .select(AGENT_CONTACT_COLUMNS)
    .order('full_name', { ascending: true })
    .order('id', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return (data ?? null) as PublicAgentContact | null
}

export async function fetchPublicPropertyBySlug(
  slug: string,
): Promise<PublicPropertyDetail | null> {
  const { data, error } = await publicSupabase
    .from('active_properties')
    .select(PUBLIC_PROPERTY_COLUMNS)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  if (!data) return null

  const property = data as PublicPropertyRow

  const { data: imageRows, error: imagesError } = await publicSupabase
    .from('property_images')
    .select(PROPERTY_IMAGE_COLUMNS)
    .eq('property_id', property.id)
    .order('sort_order', { ascending: true })
  if (imagesError) throw imagesError
  const images = (imageRows ?? []) as PublicPropertyImage[]

  const { data: agentRow, error: agentError } = await publicSupabase
    .from('agent_contacts')
    .select(AGENT_CONTACT_COLUMNS)
    .eq('id', property.agent_id)
    .maybeSingle()
  if (agentError) throw agentError
  const agent = (agentRow ?? null) as AgentContactRow | null

  return { ...property, images, agent }
}

async function functionErrorCode(error: unknown): Promise<unknown> {
  if (typeof error !== 'object' || error === null) return undefined
  const direct = (error as { code?: unknown }).code
  if (typeof direct === 'string') return direct

  const context = (error as { context?: unknown }).context
  if (context && typeof context === 'object' && 'json' in context) {
    try {
      const response = context as Response
      const body = await (typeof response.clone === 'function' ? response.clone() : response).json()
      if (body && typeof body === 'object' && 'code' in body) {
        return (body as { code?: unknown }).code
      }
    } catch {
      return undefined
    }
  }
  return undefined
}

export async function submitInquiry(input: InquiryInput): Promise<string> {
  const { data, error } = await publicSupabase.functions.invoke<{ id?: unknown }>('submit-inquiry', {
    body: {
      agentId: input.agentId,
      propertyId: input.propertyId,
      name: input.name,
      email: input.email ?? '',
      phone: input.phone ?? '',
      message: input.message,
      turnstileToken: input.turnstileToken,
    },
  })
  if (error) {
    const code = await functionErrorCode(error)
    throw new Error(mapInquiryError({ code }))
  }
  const id = data?.id
  if (typeof id !== 'string' || !id) throw new Error(INQUIRY_GENERIC_ERROR)
  return id
}

export async function fetchPublicCities(): Promise<string[]> {
  const { data, error } = await publicSupabase.from('active_properties').select('city')
  if (error) throw error
  const rows = (data ?? []) as Array<{ city: string | null }>
  return Array.from(
    new Set(
      rows
        .map((row) => row.city?.trim())
        .filter((city): city is string => Boolean(city)),
    ),
  ).sort((a, b) => a.localeCompare(b))
}

export function usePublicCities() {
  return useQuery({
    queryKey: ['public-property-cities'],
    queryFn: fetchPublicCities,
    staleTime: 5 * 60_000,
  })
}

export function usePublicProperties(
  filters: PublicPropertyFilters = {},
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
) {
  return useQuery({
    queryKey: ['public-properties', filters, page, pageSize],
    queryFn: () => fetchPublicProperties(filters, page, pageSize),
    placeholderData: keepPreviousData,
  })
}

export function usePublicHomeListings() {
  return useQuery({
    queryKey: ['public-home-listings'],
    queryFn: fetchPublicHomeListings,
  })
}

export function usePublicAgentContact() {
  return useQuery({
    queryKey: ['public-agent-contact'],
    queryFn: fetchPublicAgentContact,
    staleTime: 5 * 60_000,
  })
}

export function usePublicProperty(slug: string | undefined) {
  return useQuery({
    queryKey: ['public-property', slug],
    enabled: Boolean(slug),
    queryFn: () => fetchPublicPropertyBySlug(slug as string),
  })
}

export function useSubmitInquiry() {
  return useMutation({ mutationFn: submitInquiry })
}
