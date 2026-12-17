const ALLOWED_CHUNKS = new Set([
  'VP8 ',
  'VP8L',
  'VP8X',
  'ALPH',
  'ANIM',
  'ANMF',
  'ICCP',
])

const EXIF_FLAG = 0x08
const XMP_FLAG = 0x04

function fourcc(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  )
}

function uint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  )
}

export function assertNoMetadata(bytes: Uint8Array): void {
  if (bytes.length < 12) {
    throw new Error('Not a WebP file: truncated RIFF header.')
  }

  if (fourcc(bytes, 0) !== 'RIFF' || fourcc(bytes, 8) !== 'WEBP') {
    throw new Error('Not a WebP file: expected RIFF....WEBP.')
  }

  const riffSize = uint32LE(bytes, 4)
  if (riffSize + 8 !== bytes.length) {
    throw new Error('Not a WebP file: RIFF size does not match the buffer.')
  }

  let offset = 12
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) {
      throw new Error('Not a WebP file: truncated chunk header.')
    }

    const chunk = fourcc(bytes, offset)
    const size = uint32LE(bytes, offset + 4)
    const dataStart = offset + 8

    if (size > bytes.length - dataStart) {
      throw new Error('Not a WebP file: chunk size runs past the buffer.')
    }

    if (chunk === 'EXIF' || chunk === 'XMP ') {
      throw new Error(`WebP contains ${chunk.trim()} metadata.`)
    }

    if (!ALLOWED_CHUNKS.has(chunk)) {
      throw new Error(`Unexpected WebP chunk: ${chunk}.`)
    }

    if (chunk === 'VP8X' && size >= 1) {
      const flags = bytes[dataStart]
      if ((flags & EXIF_FLAG) !== 0 || (flags & XMP_FLAG) !== 0) {
        throw new Error('WebP VP8X flags declare EXIF or XMP metadata.')
      }
    }

    // Chunks with an odd payload are followed by one padding byte.
    const paddedSize = size + (size % 2)
    if (dataStart + paddedSize > bytes.length) {
      throw new Error('Not a WebP file: truncated chunk padding.')
    }

    offset = dataStart + paddedSize
  }

  if (offset !== bytes.length) {
    throw new Error('Not a WebP file: trailing data after chunks.')
  }
}

export function hasMetadata(bytes: Uint8Array): boolean {
  try {
    assertNoMetadata(bytes)
    return false
  } catch {
    // Fail closed: anything unparseable is treated as unsafe.
    return true
  }
}
