import { useEffect, useState } from 'react'
import { getOwnerImageUrl, getPublicImageUrl } from './api'

export type ImageAudience = 'public' | 'owner'

export function useSignedImageUrls(
  paths: Array<string | null | undefined>,
  audience: ImageAudience = 'public',
): Record<string, string> {
  const pathsKey = paths.filter((path): path is string => Boolean(path)).join('\n')
  const [urls, setUrls] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!pathsKey) return
    const list = Array.from(new Set(pathsKey.split('\n')))

    let cancelled = false
    const load = audience === 'public' ? getPublicImageUrl : getOwnerImageUrl
    void Promise.all(
      list.map(async (path) => [path, await load(path)] as const),
    )
      .then((entries) => {
        if (cancelled) return
        const next: Record<string, string> = {}
        for (const [path, url] of entries) {
          if (url) next[path] = url
        }
        setUrls(next)
      })
      .catch(() => {
        if (!cancelled) setUrls({})
      })

    return () => {
      cancelled = true
    }
  }, [pathsKey, audience])

  return urls
}

export function useSignedImageUrl(
  path: string | null | undefined,
  audience: ImageAudience = 'public',
): string | null {
  const urls = useSignedImageUrls(path ? [path] : [], audience)
  return path ? (urls[path] ?? null) : null
}
