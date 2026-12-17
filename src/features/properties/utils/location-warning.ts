export const PHILIPPINES_BOUNDS = {
  minLat: 4.5,
  maxLat: 21.5,
  minLng: 116,
  maxLng: 127,
} as const

export function isPhilippineCoord(lat: number, lng: number): boolean {
  return (
    lat >= PHILIPPINES_BOUNDS.minLat &&
    lat <= PHILIPPINES_BOUNDS.maxLat &&
    lng >= PHILIPPINES_BOUNDS.minLng &&
    lng <= PHILIPPINES_BOUNDS.maxLng
  )
}

export function roundCoord(val: number): number {
  return Math.round(val * 1000) / 1000
}

const HOUSE_LOT_PATTERNS = [
  /(\d+)\s*[a-z]\s*lot/i,
  /lot\s*\d+/i,
  /\bblk\.?\s*\d+/i,
  /\bblock\.?\s*\d+/i,
  /\bhse\.?\s*\d+/i,
  /\bhouse\.?\s*\d+/i,
  /\bunit\s*#?\s*\d+/i,
  /\blt\.?\s*\d+/i,
  /\bno\.\s*\d+/i,
]

export function hasHouseLotNumber(text: string): boolean {
  return HOUSE_LOT_PATTERNS.some((pattern) => pattern.test(text))
}

export function maybeWarnHouseLot(areaName?: string, description?: string): string | null {
  const text = [areaName, description].filter(Boolean).join(' ')
  if (!hasHouseLotNumber(text)) return null
  return 'This looks like it may contain a house or lot number. The public site must show subdivision-level locations only.'
}
