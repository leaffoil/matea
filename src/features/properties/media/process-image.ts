import { assertNoMetadata } from './webp-metadata'
import { sniffImageType } from './sniff'

const MAX_INPUT_BYTES = 25 * 1024 * 1024
const MAX_OUTPUT_BYTES = 2_000_000
const MAX_EDGE = 1920
const FALLBACK_EDGE = 1600
const WEBP_QUALITY = 0.82
const CONVERT_ERROR = "This browser can't convert photos to WebP. Use Chrome, Edge or Firefox."

const NOT_AN_IMAGE = "That file isn't a JPEG, PNG or WebP photo."
const HEIC_HINT =
  ' If this is an iPhone HEIC photo, change the camera format to Most Compatible or export it as JPEG.'

export type Dimensions = { width: number; height: number }

export function fitWithin(width: number, height: number, max: number): Dimensions {
  const longest = Math.max(width, height)
  if (longest <= max) return { width, height }

  const scale = max / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

async function encodeWebp(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  quality: number,
): Promise<Blob> {
  if ('convertToBlob' in canvas) {
    return canvas.convertToBlob({ type: 'image/webp', quality })
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob: Blob | null) => {
        if (blob) resolve(blob)
        else reject(new Error(CONVERT_ERROR))
      },
      'image/webp',
      quality,
    )
  })
}

type PreparedCanvas =
  | { canvas: OffscreenCanvas; context: OffscreenCanvasRenderingContext2D }
  | { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D }

function createCanvas(width: number, height: number): PreparedCanvas {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d')
    if (!context) throw new Error(CONVERT_ERROR)
    return { canvas, context }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error(CONVERT_ERROR)
  return { canvas, context }
}

export async function readImageDimensions(file: File): Promise<Dimensions | null> {
  if (typeof createImageBitmap !== 'function') return null
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    try {
      return { width: bitmap.width, height: bitmap.height }
    } finally {
      bitmap.close()
    }
  } catch {
    return null
  }
}

export async function processImage(file: File): Promise<Blob> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error(NOT_AN_IMAGE)
  }

  const inputBytes = new Uint8Array(await file.arrayBuffer())
  if (sniffImageType(inputBytes) === null) {
    throw new Error(`${NOT_AN_IMAGE}${HEIC_HINT}`)
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`${NOT_AN_IMAGE}${HEIC_HINT}`)
  }

  try {
    const attempts = [
      { max: MAX_EDGE, quality: WEBP_QUALITY },
      { max: MAX_EDGE, quality: 0.7 },
      { max: MAX_EDGE, quality: 0.6 },
      { max: FALLBACK_EDGE, quality: 0.6 },
    ]

    let output: Blob | null = null
    for (const attempt of attempts) {
      const size = fitWithin(bitmap.width, bitmap.height, attempt.max)
      const { canvas, context } = createCanvas(size.width, size.height)
      context.drawImage(bitmap, 0, 0, size.width, size.height)

      const blob = await encodeWebp(canvas, attempt.quality)
      if (blob.type !== 'image/webp') {
        throw new Error(CONVERT_ERROR)
      }

      output = blob
      if (blob.size <= MAX_OUTPUT_BYTES) break
    }

    if (!output || output.size > MAX_OUTPUT_BYTES) {
      throw new Error('That photo is too large even after resizing.')
    }

    assertNoMetadata(new Uint8Array(await output.arrayBuffer()))
    return output
  } finally {
    bitmap.close()
  }
}
