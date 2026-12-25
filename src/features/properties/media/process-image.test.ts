import { describe, expect, it } from 'vitest'
import { fitWithin, processImage } from './process-image'

describe('fitWithin', () => {
  it('never upscales images within the limit', () => {
    expect(fitWithin(800, 600, 1920)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(640, 480, 1920)).toEqual({ width: 640, height: 480 })
  })

  it('scales a landscape image down to the long edge', () => {
    expect(fitWithin(4000, 2000, 1920)).toEqual({ width: 1920, height: 960 })
  })

  it('scales a portrait image down to the long edge', () => {
    expect(fitWithin(2000, 4000, 1920)).toEqual({ width: 960, height: 1920 })
  })

  it('keeps an exact-limit image unchanged', () => {
    expect(fitWithin(1920, 1080, 1920)).toEqual({ width: 1920, height: 1080 })
    expect(fitWithin(1600, 1600, 1600)).toEqual({ width: 1600, height: 1600 })
  })
})

describe('processImage', () => {
  it('rejects non-image files with a clear message', async () => {
    const file = new File(['not an image'], 'notes.txt', { type: 'text/plain' })
    await expect(processImage(file)).rejects.toThrow("That file isn't a JPEG, PNG or WebP photo.")
  })
})
