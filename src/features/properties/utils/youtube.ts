export function extractYoutubeId(url: string): string | null {
  if (!url) return null

  // youtu.be/ format
  const match1 = url.match(/youtu\.be\/([a-zA-Z0-9_-]+)/)
  if (match1) {
    const id = match1[1]
    return id.length === 11 ? id : null
  }

  // /v/ format (old style)
  const match2 = url.match(/\/v\/([a-zA-Z0-9_-]+)/)
  if (match2) {
    const id = match2[1]
    return id.length === 11 ? id : null
  }

  // /shorts/ format
  const match3 = url.match(/\/shorts\/([a-zA-Z0-9_-]+)/)
  if (match3) {
    const id = match3[1]
    return id.length === 11 ? id : null
  }

  // /embed/ format
  const match4 = url.match(/\/embed\/([a-zA-Z0-9_-]+)/)
  if (match4) {
    const id = match4[1]
    return id.length === 11 ? id : null
  }

  // /live/ format
  const match5 = url.match(/\/live\/([a-zA-Z0-9_-]+)/)
  if (match5) {
    const id = match5[1]
    return id.length === 11 ? id : null
  }

  // Standard watch format on youtube.com: ?v=
  // Match both www and non-www
  const match6 = url.match(/https?:\/\/(www\.)?youtube\.com\/watch\?[^#]*v=([a-zA-Z0-9_-]+)/)
  if (match6) {
    const id = match6[2]
    return id.length === 11 ? id : null
  }

  // Bare 11-char ID (possibly with surrounding whitespace)
  const bareMatch = url.trim().match(/^[a-zA-Z0-9_-]{11}$/)
  if (bareMatch) return url.trim()

  return null
}
