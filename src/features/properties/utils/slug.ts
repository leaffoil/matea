export const SLUG_MAX = 60
export const RANDOM_LEN = 4
const BASE_MAX = SLUG_MAX - RANDOM_LEN - 1

export function slugify(title: string): string {
  const base = toBase(title)
  if (!base) return 'listing'
  return base + '-' + randomBase36(RANDOM_LEN)
}

export function isValidSlug(slug: string): boolean {
  if (!slug) return false
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)
}

export function computeSlug(title: string, existingSlugs: Set<string>): string {
  const base = toBase(title)
  if (!base) return 'listing'
  for (let attempt = 0; attempt < 2; attempt++) {
    const candidate = base + '-' + randomBase36(RANDOM_LEN)
    if (!existingSlugs.has(candidate)) {
      existingSlugs.add(candidate)
      return candidate
    }
  }
  return base
}

function toBase(title: string): string {
  if (!title) return ''
  // NFD strips diacritics (ñ → n, é → e) before lowercasing.
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BASE_MAX)
    .replace(/-+$/g, '')
  return base
}

// 4-char base36 suffix from crypto randomness.
function randomBase36(len: number): string {
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < len; i++) out += (bytes[i] % 36).toString(36)
  return out
}
