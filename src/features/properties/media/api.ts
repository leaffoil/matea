import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { publicSupabase, supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import { buildImagePath } from './paths'
import { processImage } from './process-image'

type ImageRow = Database['public']['Tables']['property_images']['Row']

const IMAGE_COLUMNS = 'id,property_id,storage_path,alt_text,sort_order,is_cover'

const UPLOAD_ERROR = "Couldn't upload photo. Check your connection and try again."
const DELETE_ERROR = "Couldn't delete photo. Check your connection and try again."
const REORDER_ERROR = "Couldn't reorder photos. Check your connection and try again."
const ALT_ERROR = "Couldn't save alt text. Check your connection and try again."

type ReorderPropertyImagesRpc = (
  fn: 'reorder_property_images',
  args: { p_property_id: string; p_image_ids: string[] },
) => PromiseLike<{ error: { message?: string; code?: string } | null }>

// Generated types gain this RPC after migration 20261217012800 is applied and gen:types runs.
const reorderPropertyImagesRpc = supabase.rpc as ReorderPropertyImagesRpc

export function useImages(propertyId: string | undefined) {
  return useQuery({
    queryKey: ['property-images', propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('property_images')
        .select(IMAGE_COLUMNS)
        .eq('property_id', propertyId as string)
        .order('sort_order', { ascending: true })
        .limit(20)
      if (error) throw error
      return data as ImageRow[]
    },
  })
}

export function useUploadImage(propertyId: string | undefined, agentId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (file: File) => {
      if (!propertyId || !agentId) throw new Error(UPLOAD_ERROR)

      const { count, error: countError } = await supabase
        .from('property_images')
        .select('id', { count: 'exact', head: true })
        .eq('property_id', propertyId)
      if (countError || count === null) throw new Error(UPLOAD_ERROR)
      if (count >= 20) throw new Error('A listing can have at most 20 photos.')

      const blob = await processImage(file)
      const path = buildImagePath(agentId, propertyId)

      const { error: uploadError } = await supabase.storage
        .from('property-images')
        .upload(path, blob, {
          contentType: 'image/webp',
          cacheControl: '31536000',
          upsert: false,
        })
      if (uploadError) throw new Error(UPLOAD_ERROR)

      const { error: insertError } = await supabase.from('property_images').insert({
        property_id: propertyId,
        storage_path: path,
        sort_order: count,
        is_cover: count === 0,
      })

      if (insertError) {
        await supabase.storage.from('property-images').remove([path])
        throw new Error(UPLOAD_ERROR)
      }

      return path
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['property-images', propertyId] })
    },
  })
}

function isNotFound(error: { message?: string; statusCode?: string }): boolean {
  const message = (error.message ?? '').toLowerCase()
  return (
    error.statusCode === '404' ||
    message.includes('not found') ||
    message.includes('does not exist')
  )
}

export function useDeleteImage(propertyId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (image: { id: string; storage_path: string }) => {
      if (!propertyId) throw new Error(DELETE_ERROR)

      const { error: removeError } = await supabase.storage
        .from('property-images')
        .remove([image.storage_path])
      if (removeError && !isNotFound(removeError)) throw new Error(DELETE_ERROR)

      const { error: deleteError } = await supabase
        .from('property_images')
        .delete()
        .eq('id', image.id)
        .eq('property_id', propertyId)
      if (deleteError) throw new Error(DELETE_ERROR)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['property-images', propertyId] })
    },
  })
}

export function useReorderImages(propertyId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (imageIds: string[]) => {
      if (!propertyId) throw new Error(REORDER_ERROR)

      const { error } = await reorderPropertyImagesRpc('reorder_property_images', {
        p_property_id: propertyId,
        p_image_ids: imageIds,
      })
      if (error) throw new Error(REORDER_ERROR)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['property-images', propertyId] })
    },
  })
}

export function useUpdateAltText(propertyId: string | undefined) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: { id: string; altText: string }) => {
      if (!propertyId) throw new Error(ALT_ERROR)
      const altText = input.altText.trim()
      if (altText.length > 200) throw new Error('Alt text must be 200 characters or fewer.')

      const { error } = await supabase
        .from('property_images')
        .update({ alt_text: altText || null })
        .eq('id', input.id)
        .eq('property_id', propertyId)
      if (error) throw new Error(ALT_ERROR)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['property-images', propertyId] })
    },
  })
}

const IMAGE_URL_TTL_SECONDS = 3600
const IMAGE_URL_CACHE_MS = (IMAGE_URL_TTL_SECONDS - 300) * 1000

const signedImageUrlCache = new Map<string, { url: string; expiresAt: number }>()

async function createSignedImageUrl(
  storagePath: string,
  audience: 'public' | 'owner',
): Promise<string | null> {
  const cacheKey = `${audience}:${storagePath}`
  const cached = signedImageUrlCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.url

  const client = audience === 'public' ? publicSupabase : supabase
  const { data, error } = await client.storage
    .from('property-images')
    .createSignedUrl(storagePath, IMAGE_URL_TTL_SECONDS)
  if (error || !data?.signedUrl) return null

  signedImageUrlCache.set(cacheKey, {
    url: data.signedUrl,
    expiresAt: Date.now() + IMAGE_URL_CACHE_MS,
  })
  return data.signedUrl
}

export function getPublicImageUrl(storagePath: string): Promise<string | null> {
  return createSignedImageUrl(storagePath, 'public')
}

export function getOwnerImageUrl(storagePath: string): Promise<string | null> {
  return createSignedImageUrl(storagePath, 'owner')
}
