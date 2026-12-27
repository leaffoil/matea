import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import { slugify } from './utils/slug'
import { roundCoord } from './utils/location-warning'
import { extractYoutubeId } from './utils/youtube'
import type { PropertyFormValues } from './schema'
import {
  DELETE_ERROR,
  DELETE_STATUS_ERROR,
  propertyErrorMessage,
  SAVE_ERROR_MESSAGE,
  STATUS_ERROR_MESSAGE,
} from './errors'

type PropertyRow = Database['public']['Tables']['properties']['Row']
export type PropertyStatus = Database['public']['Enums']['property_status']
type PropertyInsert = Database['public']['Tables']['properties']['Insert']

const LIST_COLUMNS =
  'id,title,slug,status,listing_type,property_type,price,price_period,city,area_name,updated_at'
const SAVE_RETURNING_COLUMNS = `${LIST_COLUMNS},youtube_video_id`

export const DETAIL_COLUMNS =
  'id,agent_id,title,slug,status,listing_type,property_type,price,price_period,furnishing,property_condition,description,bedrooms,bathrooms,parking_slots,floor_area_sqm,lot_area_sqm,province,city,barangay,area_name,latitude,longitude,amenities,youtube_video_id,updated_at'

// Never use DETAIL_COLUMNS for anon queries: it includes columns anon cannot SELECT.
export const PUBLIC_PROPERTY_COLUMNS =
  'id,agent_id,slug,title,description,listing_type,property_type,price,price_period,bedrooms,bathrooms,parking_slots,floor_area_sqm,lot_area_sqm,province,city,barangay,area_name,amenities,is_featured,furnishing,youtube_video_id,published_at,cover_image_path,property_condition'

export type PropertyListItem = Pick<
  PropertyRow,
  | 'id'
  | 'title'
  | 'slug'
  | 'status'
  | 'listing_type'
  | 'property_type'
  | 'price'
  | 'price_period'
  | 'city'
  | 'area_name'
  | 'updated_at'
>

export type SavedPropertyRow = Pick<PropertyRow, 'id' | 'youtube_video_id'>

export type PropertyDetail = Pick<
  PropertyRow,
  | 'id'
  | 'agent_id'
  | 'title'
  | 'slug'
  | 'status'
  | 'listing_type'
  | 'property_type'
  | 'price'
  | 'price_period'
  | 'furnishing'
  | 'property_condition'
  | 'description'
  | 'bedrooms'
  | 'bathrooms'
  | 'parking_slots'
  | 'floor_area_sqm'
  | 'lot_area_sqm'
  | 'province'
  | 'city'
  | 'barangay'
  | 'area_name'
  | 'latitude'
  | 'longitude'
  | 'amenities'
  | 'youtube_video_id'
  | 'updated_at'
>

export function useProperties(statusFilter?: PropertyStatus) {
  return useQuery({
    queryKey: ['properties', statusFilter ?? 'all'],
    queryFn: async () => {
      let query = supabase
        .from('properties')
        .select(LIST_COLUMNS)
        .order('updated_at', { ascending: false })
        .limit(100)
      if (statusFilter) query = query.eq('status', statusFilter)
      const { data, error } = await query
      if (error) throw error
      return data as PropertyListItem[]
    },
  })
}

export function canPreviewProperty(
  property: Pick<PropertyDetail, 'agent_id'> | null | undefined,
  agentId: string | null | undefined,
): boolean {
  return Boolean(property && agentId && property.agent_id === agentId)
}

export function useProperty(id: string | undefined) {
  return useQuery({
    queryKey: ['property', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('properties')
        .select(DETAIL_COLUMNS)
        .eq('id', id as string)
        .maybeSingle()
      if (error) throw error
      return data as PropertyDetail | null
    },
  })
}

export function toRowPayload(values: PropertyFormValues) {
  return {
    title: values.title.trim(),
    description: values.description?.trim() || null,
    listing_type: values.listing_type,
    property_type: values.property_type,
    status: values.status,
    price: values.price ?? 0,
    price_period: values.listing_type === 'rent' ? (values.price_period ?? null) : null,
    furnishing: values.furnishing ?? null,
    property_condition: values.property_condition ?? null,
    bedrooms: values.bedrooms ?? null,
    bathrooms: values.bathrooms ?? null,
    parking_slots: values.parking_slots ?? null,
    floor_area_sqm: values.floor_area_sqm ?? null,
    lot_area_sqm: values.lot_area_sqm ?? null,
    province: values.province?.trim() || null,
    city: values.city?.trim() || null,
    barangay: values.barangay?.trim() || null,
    area_name: values.area_name?.trim() || null,
    latitude: values.latitude == null ? null : roundCoord(values.latitude),
    longitude: values.longitude == null ? null : roundCoord(values.longitude),
    amenities: values.amenities ?? [],
    youtube_video_id: values.youtube_video_id ? extractYoutubeId(values.youtube_video_id) : null,
  }
}

export function toInsertPayload(values: PropertyFormValues, agentId: string): PropertyInsert {
  return {
    ...toRowPayload(values),
    agent_id: agentId,
    slug: slugify(values.title),
  }
}

export function useCreateProperty(agentId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: PropertyFormValues) => {
      if (!agentId) throw new Error(SAVE_ERROR_MESSAGE)

      const buildInsert = (): PropertyInsert => toInsertPayload(values, agentId)

      let { data, error } = await supabase
        .from('properties')
        .insert(buildInsert())
        .select(SAVE_RETURNING_COLUMNS)
        .single()

      // Duplicate slug: retry once with a fresh random suffix.
      if (error?.code === '23505') {
        ;({ data, error } = await supabase
          .from('properties')
          .insert(buildInsert())
          .select(SAVE_RETURNING_COLUMNS)
          .single())
      }

      if (error) throw new Error(propertyErrorMessage(error, SAVE_ERROR_MESSAGE))
      return data as SavedPropertyRow
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
    },
  })
}

export function useUpdateProperty(id: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: PropertyFormValues) => {
      if (!id) throw new Error(SAVE_ERROR_MESSAGE)

      // slug and agent_id are intentionally omitted so neither can change.
      const { data, error } = await supabase
        .from('properties')
        .update(toRowPayload(values))
        .eq('id', id)
        .select(SAVE_RETURNING_COLUMNS)
        .single()
      if (error) throw new Error(propertyErrorMessage(error, SAVE_ERROR_MESSAGE))

      return data as SavedPropertyRow
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void queryClient.invalidateQueries({ queryKey: ['property', id] })
    },
  })
}

export function useSetPropertyStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PropertyStatus }) => {
      if (!id) throw new Error(STATUS_ERROR_MESSAGE)

      const { data, error } = await supabase
        .from('properties')
        .update({ status })
        .eq('id', id)
        .select(LIST_COLUMNS)
        .single()
      if (error) throw new Error(propertyErrorMessage(error, STATUS_ERROR_MESSAGE))
      return data
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void queryClient.invalidateQueries({ queryKey: ['property', variables.id] })
    },
  })
}

const PROPERTY_IMAGES_BUCKET = 'property-images'
const STORAGE_LIST_PAGE_SIZE = 100

async function fetchStoredPhotoPaths(propertyId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('property_images')
    .select('storage_path')
    .eq('property_id', propertyId)
  if (error) throw error
  return ((data ?? []) as Array<{ storage_path: string }>).map((image) => image.storage_path)
}

async function listStoredPhotoPaths(agentId: string, propertyId: string): Promise<string[]> {
  const folder = `${agentId}/${propertyId}`
  const paths: string[] = []

  for (let offset = 0; ; offset += STORAGE_LIST_PAGE_SIZE) {
    const { data, error } = await supabase.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .list(folder, { limit: STORAGE_LIST_PAGE_SIZE, offset })
    if (error) throw error

    const entries = data ?? []
    for (const entry of entries) {
      if (entry.id !== null) paths.push(`${folder}/${entry.name}`)
    }
    if (entries.length < STORAGE_LIST_PAGE_SIZE) break
  }

  return paths
}

export async function removePropertyPhotos(
  agentId: string,
  propertyId: string,
  fallbackPaths: string[] = [],
): Promise<string[]> {
  let folderPaths: string[]
  try {
    folderPaths = await listStoredPhotoPaths(agentId, propertyId)
  } catch {
    return Array.from(new Set(fallbackPaths))
  }

  const paths = Array.from(new Set([...folderPaths, ...fallbackPaths]))
  if (paths.length > 0) {
    const { error } = await supabase.storage.from(PROPERTY_IMAGES_BUCKET).remove(paths)
    if (error) {
      try {
        return Array.from(new Set(await listStoredPhotoPaths(agentId, propertyId)))
      } catch {
        return paths
      }
    }
  }

  try {
    return Array.from(new Set(await listStoredPhotoPaths(agentId, propertyId)))
  } catch {
    return paths
  }
}

export type DeletePropertyResult =
  { status: 'deleted' } | { status: 'cleanup-failed'; listingId: string; remainingPaths: string[] }

export async function deleteProperty(input: {
  id: string
  agentId: string
  status: PropertyStatus
}): Promise<DeletePropertyResult> {
  if (input.status !== 'draft' && input.status !== 'archived') {
    throw new Error(DELETE_STATUS_ERROR)
  }

  let storedPaths: string[]
  let folderPaths: string[]
  try {
    ;[storedPaths, folderPaths] = await Promise.all([
      fetchStoredPhotoPaths(input.id),
      listStoredPhotoPaths(input.agentId, input.id),
    ])
  } catch {
    throw new Error(DELETE_ERROR)
  }

  const paths = Array.from(new Set([...storedPaths, ...folderPaths]))
  const { data, error } = await supabase.from('properties').delete().eq('id', input.id).select('id')
  if (error) throw new Error(DELETE_ERROR)
  if (!data || data.length !== 1) throw new Error(DELETE_STATUS_ERROR)

  if (paths.length === 0) return { status: 'deleted' }

  const remainingPaths = await removePropertyPhotos(input.agentId, input.id, paths)
  if (remainingPaths.length > 0) {
    return { status: 'cleanup-failed', listingId: input.id, remainingPaths }
  }
  return { status: 'deleted' }
}

export async function fetchPropertyInquiryCount(propertyId: string): Promise<number> {
  const { count, error } = await supabase
    .from('inquiries')
    .select('id', { count: 'exact', head: true })
    .eq('property_id', propertyId)
  if (error) throw error
  return count ?? 0
}

export function usePropertyInquiryCount(propertyId: string | undefined) {
  return useQuery({
    queryKey: ['property-inquiry-count', propertyId],
    enabled: Boolean(propertyId),
    queryFn: () => fetchPropertyInquiryCount(propertyId as string),
  })
}

export function useDeleteProperty() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteProperty,
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void queryClient.invalidateQueries({ queryKey: ['property-images', variables.id] })
      void queryClient.invalidateQueries({ queryKey: ['inquiries'] })
      void queryClient.invalidateQueries({ queryKey: ['property-inquiry-count', variables.id] })
    },
  })
}

export function useRemovePropertyPhotos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { agentId: string; propertyId: string; paths: string[] }) =>
      removePropertyPhotos(input.agentId, input.propertyId, input.paths),
    onSuccess: (remainingPaths, variables) => {
      if (remainingPaths.length === 0) {
        void queryClient.invalidateQueries({
          queryKey: ['property-images', variables.propertyId],
        })
      }
    },
  })
}
