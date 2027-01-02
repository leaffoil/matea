import { useCallback, useEffect, useRef, useState, type PointerEvent, type TouchEvent } from 'react'

export type LightboxPhoto = {
  src: string
  alt: string
  slideIndex: number
}

const controlClass =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-white/20 bg-white/10 px-2 text-base font-medium text-white hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'

function isLightboxHistoryEntry(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as { mateaPhotoLightbox?: boolean }).mateaPhotoLightbox === true
  )
}

export function PhotoLightbox({
  photos,
  index,
  onIndexChange,
  onClose,
}: {
  photos: LightboxPhoto[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}) {
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const pushedRef = useRef(false)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const photo = photos[index]

  useEffect(() => {
    onCloseRef.current = onClose
  })

  const close = useCallback(() => {
    if (pushedRef.current) {
      pushedRef.current = false
      window.history.back()
    }
    onCloseRef.current()
  }, [])

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    if (!isLightboxHistoryEntry(window.history.state)) {
      const currentState =
        typeof window.history.state === 'object' && window.history.state !== null
          ? (window.history.state as Record<string, unknown>)
          : {}
      window.history.pushState({ ...currentState, mateaPhotoLightbox: true }, '')
    }
    pushedRef.current = true

    const onPopState = () => {
      if (!pushedRef.current) return
      pushedRef.current = false
      onCloseRef.current()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focusable.length === 0) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('popstate', onPopState)
    document.addEventListener('keydown', onKeyDown)
    closeButtonRef.current?.focus()

    return () => {
      window.removeEventListener('popstate', onPopState)
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [close])

  if (!photo) return null

  const setZoomLevel = (nextZoom: number) => {
    const clamped = Math.min(3, Math.max(1, nextZoom))
    setZoom(clamped)
    setOffset({ x: 0, y: 0 })
    dragRef.current = null
  }

  const resetZoom = () => setZoomLevel(1)

  const navigate = (delta: number) => {
    if (photos.length < 2) return
    onIndexChange((index + delta + photos.length) % photos.length)
    setZoomLevel(1)
  }

  const onPointerDown = (event: PointerEvent<HTMLImageElement>) => {
    if (zoom <= 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLImageElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setOffset({
      x: drag.originX + event.clientX - drag.startX,
      y: drag.originY + event.clientY - drag.startY,
    })
  }

  const endPointerDrag = (event: PointerEvent<HTMLImageElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
  }

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (zoom > 1 || photos.length < 2) return
    const touch = event.touches[0]
    if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY }
  }

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (!start || zoom > 1 || photos.length < 2) return
    const touch = event.changedTouches[0]
    if (!touch) return
    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    navigate(dx < 0 ? 1 : -1)
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${photos.length} full screen`}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 text-white"
    >
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p aria-live="polite" className="text-sm font-medium text-white">
          {index + 1} / {photos.length}
        </p>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={close}
          className={`${controlClass} px-3`}
        >
          Close
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3 sm:p-6"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <img
          key={photo.src}
          src={photo.src}
          alt={photo.alt}
          draggable={false}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointerDrag}
          onPointerCancel={endPointerDrag}
          className={`max-h-full max-w-full select-none object-contain ${
            zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            touchAction: zoom > 1 ? 'none' : 'pan-y',
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Previous photo"
              className={controlClass}
            >
              &lsaquo;
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              aria-label="Next photo"
              className={controlClass}
            >
              &rsaquo;
            </button>
            <span className="mx-1 h-6 w-px bg-white/20" aria-hidden="true" />
          </>
        ) : null}
        <button
          type="button"
          onClick={() => setZoomLevel(zoom - 0.5)}
          disabled={zoom <= 1}
          aria-label="Zoom out"
          className={controlClass}
        >
          &minus;
        </button>
        <span aria-live="polite" className="min-w-12 text-center text-sm font-medium text-white">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoomLevel(zoom + 0.5)}
          disabled={zoom >= 3}
          aria-label="Zoom in"
          className={controlClass}
        >
          +
        </button>
        <button
          type="button"
          onClick={resetZoom}
          disabled={zoom === 1}
          className={`${controlClass} px-3 text-sm`}
        >
          Reset
        </button>
      </div>
    </div>
  )
}
