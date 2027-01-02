import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import type { PublicPropertyImage } from './api'
import { PhotoLightbox, type LightboxPhoto } from './photo-lightbox'
import { useSignedImageUrls } from '@/features/properties/media/use-signed-image'
import { youtubeEmbedUrl, youtubeThumbnailUrl } from './youtube'

type PropertyGalleryProps = {
  images: PublicPropertyImage[]
  title: string | null
  videoId?: string | null
}

type GallerySlide =
  | { kind: 'video'; key: 'video'; embedUrl: string; thumbnailUrl: string }
  | { kind: 'image'; key: string; image: PublicPropertyImage }

function imageAlt(image: PublicPropertyImage, title: string | null): string {
  return image.alt_text?.trim() || title?.trim() || 'Property photo'
}

function ExpandIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
  )
}

export function PropertyGallery({ images, title, videoId }: PropertyGalleryProps) {
  const [index, setIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const suppressOpenUntilRef = useRef(0)

  const ordered = [...images].sort(
    (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order,
  )
  const urls = useSignedImageUrls(
    ordered.map((image) => image.storage_path),
    'public',
  )

  const embedUrl = youtubeEmbedUrl(videoId)
  const thumbnailUrl = youtubeThumbnailUrl(videoId)
  const photoOffset = embedUrl && thumbnailUrl ? 1 : 0
  const slides: GallerySlide[] = [
    ...(embedUrl && thumbnailUrl
      ? [{ kind: 'video' as const, key: 'video' as const, embedUrl, thumbnailUrl }]
      : []),
    ...ordered.map((image) => ({ kind: 'image' as const, key: image.id, image })),
  ]

  if (slides.length === 0) {
    return (
      <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-slate-100 text-sm text-slate-500">
        No photos available
      </div>
    )
  }

  const activeIndex = Math.min(index, slides.length - 1)
  const active = slides[activeIndex]
  const safeTitle = title?.trim() || 'Property'
  const activeImageUrl = active.kind === 'image' ? urls[active.image.storage_path] : null

  const lightboxPhotos: LightboxPhoto[] = ordered.flatMap((image, imageIndex) => {
    const src = urls[image.storage_path]
    if (!src) return []
    return [
      {
        src,
        alt: imageAlt(image, title),
        slideIndex: imageIndex + photoOffset,
      },
    ]
  })
  const lightboxIndex =
    lightboxOpen && active.kind === 'image'
      ? lightboxPhotos.findIndex((photo) => photo.slideIndex === activeIndex)
      : -1

  const show = (nextIndex: number) => {
    setIndex((nextIndex + slides.length) % slides.length)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (slides.length < 2) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      show(activeIndex - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      show(activeIndex + 1)
    }
  }

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (active.kind !== 'image' || slides.length < 2) return
    const touch = event.touches[0]
    if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || active.kind !== 'image' || slides.length < 2) return
    const touch = event.changedTouches[0]
    if (!touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    suppressOpenUntilRef.current = Date.now() + 350
    show(dx < 0 ? activeIndex + 1 : activeIndex - 1)
  }

  return (
    <div
      role="region"
      aria-label="Photo gallery"
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="space-y-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
    >
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-lg bg-slate-100"
        style={{ touchAction: active.kind === 'image' ? 'pan-y' : undefined }}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          touchStartRef.current = null
        }}
      >
        <div className="image-fade-in absolute inset-0">
          {slides.map((slide, slideIndex) => {
            const isActive = slideIndex === activeIndex
            if (slide.kind === 'video') {
              return (
                <div
                  key={slide.key}
                  aria-hidden={isActive ? undefined : 'true'}
                  className={`absolute inset-0 bg-black transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {isActive ? (
                    <iframe
                      src={slide.embedUrl}
                      title={`${safeTitle} video`}
                      loading="lazy"
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  ) : null}
                </div>
              )
            }
            const url = urls[slide.image.storage_path]
            if (!url) return null
            return (
              <img
                key={slide.key}
                src={url}
                alt={imageAlt(slide.image, title)}
                width={1200}
                height={900}
                loading={slideIndex === photoOffset ? 'eager' : 'lazy'}
                aria-hidden={isActive ? undefined : 'true'}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                  isActive ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )
          })}
          {active.kind === 'image' && !activeImageUrl ? (
            <div className="absolute inset-0 animate-pulse bg-slate-200" aria-hidden="true" />
          ) : null}
        </div>

        {active.kind === 'image' && activeImageUrl ? (
          <button
            type="button"
            onClick={() => {
              if (Date.now() < suppressOpenUntilRef.current) return
              setLightboxOpen(true)
            }}
            aria-label="Open photo full screen"
            className="absolute inset-0 z-10 flex cursor-zoom-in items-start justify-end p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
          >
            <span
              aria-hidden="true"
              className="rounded-full bg-slate-900/70 p-1.5 text-white shadow-sm"
            >
              <ExpandIcon />
            </span>
          </button>
        ) : null}
      </div>

      {slides.length > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => show(activeIndex - 1)}
            aria-label="Previous slide"
            className="motion-button inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-xl font-medium text-slate-900 shadow-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            &lsaquo;
          </button>
          <p aria-live="polite" aria-atomic="true" className="text-sm font-medium text-slate-600">
            {activeIndex + 1} / {slides.length}
          </p>
          <button
            type="button"
            onClick={() => show(activeIndex + 1)}
            aria-label="Next slide"
            className="motion-button inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-xl font-medium text-slate-900 shadow-sm hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            &rsaquo;
          </button>
        </div>
      ) : null}

      {slides.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {slides.map((slide, slideIndex) => {
            const isActive = slideIndex === activeIndex
            const label =
              slide.kind === 'video'
                ? 'Show video'
                : `Show photo ${slideIndex - photoOffset + 1} of ${ordered.length}`
            return (
              <button
                key={slide.key}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-label={label}
                aria-current={isActive ? 'true' : undefined}
                className={`motion-button shrink-0 overflow-hidden rounded-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                  isActive ? 'border-slate-900' : 'border-transparent'
                }`}
              >
                {slide.kind === 'video' ? (
                  <span className="relative block h-16 w-24">
                    <img
                      src={slide.thumbnailUrl}
                      alt=""
                      width={160}
                      height={120}
                      loading="lazy"
                      className="image-fade-in h-16 w-24 object-cover"
                    />
                    <span
                      className="absolute inset-0 flex items-center justify-center bg-black/30"
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 text-white">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </span>
                ) : urls[slide.image.storage_path] ? (
                  <img
                    src={urls[slide.image.storage_path]}
                    alt={imageAlt(slide.image, title)}
                    width={160}
                    height={120}
                    loading="lazy"
                    className="image-fade-in h-16 w-24 object-cover"
                  />
                ) : (
                  <div className="h-16 w-24 bg-slate-200" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </div>
      ) : null}

      {lightboxIndex >= 0 ? (
        <PhotoLightbox
          photos={lightboxPhotos}
          index={lightboxIndex}
          onIndexChange={(nextPhotoIndex) => {
            const next = lightboxPhotos[nextPhotoIndex]
            if (next) setIndex(next.slideIndex)
          }}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </div>
  )
}
