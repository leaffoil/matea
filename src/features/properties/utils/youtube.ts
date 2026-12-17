const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null

  let candidate: string | null = null
  const parts = url.pathname.split('/').filter(Boolean)

  if (url.hostname.toLowerCase() === 'youtu.be') {
    candidate = parts[0] ?? null
  } else if (parts[0] === 'watch') {
    candidate = url.searchParams.get('v')
  } else if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
    candidate = parts[1]
  }

  return candidate && YOUTUBE_ID_RE.test(candidate) ? candidate : null
}
