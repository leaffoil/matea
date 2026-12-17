import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import { slugify } from './utils/slug'
import { roundCoord } from './utils/location-warning'
import { extractYoutubeId } from './utils/youtube'
import type { PropertyFormValues } from './schema'

type FurnishingType = 'unfurnished' | 'semi_furnished' | 'fully_furnished'

type BasePropertyTable = Database['public']['Tables']['properties']

// The generated types predate the brief-schema columns used by this feature.
type BriefPropertyTable = {
  Row: Omit<BasePropertyTable['Row'], 'street_address'> & {
    area_name: string | null
    furnishing: FurnishingType | null
    youtube_video_id: string | null
  }
  Insert: Omit<BasePropertyTable['Insert'], 'street_address'> & {
    area_name?: string | null
    furnishing?: FurnishingType | null
    youtube_video_id?: string | null
  }
  Update: Omit<BasePropertyTable['Update'], 'street_address'> & {
    area_name?: string | null
    furnishing?: FurnishingType | null
    youtube_video_id?: string | null
  }
  ComputedFields: BasePropertyTable['ComputedFields']
  Relationships: BasePropertyTable['Relationships']
}

type BriefDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Tables' | 'Enums'> & {
    Tables: Omit<Database['public']['Tables'], 'properties'> & {
      properties: BriefPropertyTable
    }
    Enums: Database['public']['Enums'] & { furnishing_type: FurnishingType }
  }
}

const db = supabase as unknown as SupabaseClient<BriefDatabase>

type PropertyRow = BriefDatabase['public']['Tables']['properties']['Row']
type PropertyStatus = BriefDatabase['public']['Enums']['property_status']
type PropertyInsert = BriefDatabase['public']['Tables']['properties']['Insert']

const LIST_COLUMNS =
  'id,title,slug,status,listing_type,property_type,price,price_period,city,area_name,updated_at'

export const DETAIL_COLUMNS =
  'id,title,slug,status,listing_type,property_type,price,price_period,furnishing,description,bedrooms,bathrooms,parking_slots,floor_area_sqm,lot_area_sqm,province,city,barangay,area_name,latitude,longitude,amenities,youtube_video_id,updated_at'

const SAVE_ERROR = "Couldn't save. Check your connection and try again."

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

export type PropertyDetail = Pick<
  PropertyRow,
  | 'id'
  | 'title'
  | 'slug'
  | 'status'
  | 'listing_type'
  | 'property_type'
  | 'price'
  | 'price_period'
  | 'furnishing'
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
      let query = db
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

export function useProperty(id: string | undefined) {
  return useQuery({
    queryKey: ['property', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await db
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

export function useCreateProperty(agentId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: PropertyFormValues) => {
      if (!agentId) throw new Error(SAVE_ERROR)

      const buildInsert = (): PropertyInsert => ({
        ...toRowPayload(values),
        agent_id: agentId,
        slug: slugify(values.title),
        published_at: values.status === 'active' ? new Date().toISOString() : null,
      })

      let { data, error } = await db
        .from('properties')
        .insert(buildInsert())
        .select(LIST_COLUMNS)
        .single()

      // Duplicate slug: retry once with a fresh random suffix.
      if (error?.code === '23505') {
        ;({ data, error } = await db
          .from('properties')
          .insert(buildInsert())
          .select(LIST_COLUMNS)
          .single())
      }

      if (error) throw new Error(SAVE_ERROR)
      return data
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
      if (!id) throw new Error(SAVE_ERROR)

      // slug and agent_id are intentionally omitted so neither can change.
      const { data, error } = await db
        .from('properties')
        .update(toRowPayload(values))
        .eq('id', id)
        .select(LIST_COLUMNS)
        .single()
      if (error) throw new Error(SAVE_ERROR)

      // Set published_at once, the first time the listing becomes active.
      if (values.status === 'active') {
        const { error: publishError } = await db
          .from('properties')
          .update({ published_at: new Date().toISOString() })
          .eq('id', id)
          .is('published_at', null)
        if (publishError) throw new Error(SAVE_ERROR)
      }

      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void queryClient.invalidateQueries({ queryKey: ['property', id] })
    },
  })
}
