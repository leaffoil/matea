import { useState, type KeyboardEvent } from 'react'
import type { PublicPropertyImage } from './api'
import { useSignedImageUrls } from '@/features/properties/media/use-signed-image'

type PropertyGalleryProps = {
  images: PublicPropertyImage[]
  title: string | null
}

function imageAlt(image: PublicPropertyImage, title: string | null): string {
  return image.alt_text?.trim() || title?.trim() || 'Property photo'
}

export function PropertyGallery({ images, title }: PropertyGalleryProps) {
  const [index, setIndex] = useState(0)

  const ordered = [...images].sort(
    (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order,
  )
  const urls = useSignedImageUrls(
    ordered.map((image) => image.storage_path),
    'public',
  )

  if (ordered.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">
        No photos available
      </div>
    )
  }

  const activeIndex = Math.min(index, ordered.length - 1)
  const active = ordered[activeIndex]

  const show = (nextIndex: number) => {
    setIndex((nextIndex + ordered.length) % ordered.length)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (ordered.length < 2) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      show(activeIndex - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      show(activeIndex + 1)
    }
  }

  return (
    <div
      role="region"
      aria-label="Photo gallery"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="space-y-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-slate-100">
        <div className="image-fade-in absolute inset-0">
          {ordered.map((image, imageIndex) => {
            const url = urls[image.storage_path]
            if (!url) return null
            const isActive = imageIndex === activeIndex
            return (
              <img
                key={image.id}
                src={url}
                alt={imageAlt(image, title)}
                width={1200}
                height={900}
                loading={imageIndex === 0 ? 'eager' : 'lazy'}
                aria-hidden={isActive ? undefined : 'true'}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )
          })}
          {!urls[active.storage_path] ? (
            <div className="absolute inset-0 animate-pulse bg-slate-200" aria-hidden="true" />
          ) : null}
        </div>

        {ordered.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => show(activeIndex - 1)}
              aria-label="Previous photo"
              className="motion-button absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 px-3 py-2 text-lg font-medium text-slate-900 shadow hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() => show(activeIndex + 1)}
              aria-label="Next photo"
              className="motion-button absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 px-3 py-2 text-lg font-medium text-slate-900 shadow hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              &rsaquo;
            </button>
          </>
        ) : null}
      </div>

      {ordered.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {ordered.map((image, imageIndex) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(imageIndex)}
              aria-label={`Show photo ${imageIndex + 1} of ${ordered.length}`}
              aria-current={imageIndex === activeIndex ? 'true' : undefined}
              className={`motion-button shrink-0 overflow-hidden rounded-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                imageIndex === activeIndex ? 'border-slate-900' : 'border-transparent'
              }`}
            >
              {urls[image.storage_path] ? (
                <img
                  src={urls[image.storage_path]}
                  alt={imageAlt(image, title)}
                  width={160}
                  height={120}
                  loading="lazy"
                  className="image-fade-in h-16 w-24 object-cover"
                />
              ) : (
                <div className="h-16 w-24 bg-slate-200" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
