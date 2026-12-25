import { describe, expect, it } from 'vitest'
import { fitRungs } from './fit'
import { DEFAULT_AUDIO_SETTINGS, DEFAULT_IMAGE_SETTINGS, DEFAULT_PDF_SETTINGS, DEFAULT_VIDEO_SETTINGS } from '../types'

const settings = {
  pdf: DEFAULT_PDF_SETTINGS,
  video: DEFAULT_VIDEO_SETTINGS,
  image: DEFAULT_IMAGE_SETTINGS,
  audio: DEFAULT_AUDIO_SETTINGS,
}

describe('fitRungs', () => {
  it('tries the chosen settings first, then only harsher ones', () => {
    const image = fitRungs('image', settings, 1e6).map((s) => s.image)
    expect(image[0]).toEqual(DEFAULT_IMAGE_SETTINGS)
    for (let i = 1; i < image.length; i++) {
      expect(image[i]!.quality).toBeLessThanOrEqual(image[i - 1]!.quality)
      expect(image[i]!.maxEdge as number).toBeLessThanOrEqual(image[i - 1]!.maxEdge as number)
    }
    const video = fitRungs('video', settings, 1e6).map((s) => s.video.maxHeight)
    expect(video).toEqual([1080, 720, 720, 480])
  })

  it('keeps a PDF as text for as long as it can', () => {
    const rungs = fitRungs('pdf', { ...settings, pdf: { level: 'light' } }, 1e6).map((s) => s.pdf)
    expect(rungs.map((p) => p.level)).toEqual(['light', 'balanced', 'maximum', 'maximum', 'maximum'])
  })

  it('works an audio bitrate out from the length', () => {
    expect(fitRungs('audio', settings, 20e6, 60)).toHaveLength(1)
    // An hour into 20 MB leaves about 43 kbps.
    const hour = fitRungs('audio', settings, 20e6, 3600).map((s) => s.audio)
    expect(hour.map((a) => a.bitrateKbps)).toEqual([128, 32])
    expect(hour[1]!.mono).toBe(true)
  })
})
