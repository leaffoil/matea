const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/

export function isValidYoutubeId(value: string | null | undefined): value is string {
  return typeof value === 'string' && YOUTUBE_ID_RE.test(value.trim())
}

export function youtubeEmbedUrl(value: string | null | undefined): string | null {
  if (!isValidYoutubeId(value)) return null
  return `https://www.youtube-nocookie.com/embed/${value.trim()}`
}

export function youtubeThumbnailUrl(value: string | null | undefined): string | null {
  if (!isValidYoutubeId(value)) return null
  return `https://i.ytimg.com/vi/${value.trim()}/hqdefault.jpg`
}
