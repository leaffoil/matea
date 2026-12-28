export const AMENITY_KEYS = [
  'security_24h',
  'gated_community',
  'swimming_pool',
  'clubhouse',
  'gym',
  'playground',
  'covered_parking',
  'garage',
  'garden',
  'balcony',
  'air_conditioning',
  'fenced',
  'near_school',
  'near_market',
  'near_church',
] as const

export type AmenityKey = (typeof AMENITY_KEYS)[number]

const AMENITY_LABELS: Record<AmenityKey, string> = {
  security_24h: '24h Security',
  gated_community: 'Gated Community',
  swimming_pool: 'Swimming Pool',
  clubhouse: 'Clubhouse',
  gym: 'Gym',
  playground: 'Playground',
  covered_parking: 'Covered Parking',
  garage: 'Garage',
  garden: 'Garden',
  balcony: 'Balcony',
  air_conditioning: 'Air Conditioning',
  fenced: 'Fenced',
  near_school: 'Near School',
  near_market: 'Near Market',
  near_church: 'Near Church',
}

// Human-readable labels stored by older listings, keyed by lowercase label.
const LEGACY_AMENITY_LABEL_MAP: Record<string, AmenityKey> = {
  '24h security': 'security_24h',
  '24/7 security': 'security_24h',
  'gated community': 'gated_community',
  'swimming pool': 'swimming_pool',
  clubhouse: 'clubhouse',
  gym: 'gym',
  playground: 'playground',
  'covered parking': 'covered_parking',
  garage: 'garage',
  garden: 'garden',
  balcony: 'balcony',
  'air conditioning': 'air_conditioning',
  fenced: 'fenced',
  'near school': 'near_school',
  'near market': 'near_market',
  'near church': 'near_church',
}

export function amenityLabel(key: AmenityKey): string {
  return AMENITY_LABELS[key] || key
}

export function isAmenityKey(value: string): value is AmenityKey {
  return (AMENITY_KEYS as readonly string[]).includes(value)
}

export function normalizeAmenityForForm(value: string): string {
  if (isAmenityKey(value)) return value
  return LEGACY_AMENITY_LABEL_MAP[value.trim().toLowerCase()] ?? value
}

export function normalizeAmenitiesForForm(
  amenities: readonly string[] | null | undefined,
): string[] {
  return (amenities ?? []).map(normalizeAmenityForForm)
}
