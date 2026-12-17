export function isPhilippineCoord(lat: number, lng: number): boolean {
  return lat >= 4.5 && lat <= 21.5 && lng >= 116 && lng <= 127
}

export function roundCoord(val: number): number {
  return Math.round(val * 1000) / 1000
}

export function hasHouseLotNumber(text: string): boolean {
  const lower = text.toLowerCase()
  const patterns = [
    /(\d+)\s*[a-z]\s*lot/i,
    /lot\s*\d+/i,
    /horizontal/i,
    /parcel/i,
    /blk\s*\d+/i,
    /block\s*\d+/i,
    /hse\s*\d+/i,
    /house\s*\d+/i,
    /unit\s*\d+/i,
    /unit#\d+/i,
    /lt\s*\d+/i,
    /no\.\s*\d+/i,
  ]
  for (const p of patterns) {
    if (p.test(lower)) return true
  }
  return false
}

export function maybeWarnHouseLot(areaName?: string, description?: string): string | null {
  const text = [areaName, description].filter(Boolean).join(' ').toLowerCase()
  const patterns = [
    /(\d+)\s*[a-z]\s*lot/i,
    /lot\s*\d+/i,
    /horizontal/i,
    /parcel/i,
    /blk\s*\d+/i,
    /block\s*\d+/i,
    /hse\s*\d+/i,
    /house\s*\d+/i,
    /unit\s*\d+/i,
    /unit#\d+/i,
    /lt\s*\d+/i,
    /no\.\s*\d+/i,
  ]
  for (const p of patterns) {
    if (p.test(text)) {
      return 'This looks like it may contain a house or lot number. The public site must show subdivision-level locations only.'
    }
  }
  return null
}
