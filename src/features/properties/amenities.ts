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

export function amenityLabel(key: AmenityKey): string {
  const labels: Record<AmenityKey, string> = {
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
  return labels[key] || key
}
