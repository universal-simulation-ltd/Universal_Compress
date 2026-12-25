// "Fit under this size": the settings to try, from the ones chosen to harsher
// ones, until a file comes out small enough. Only types are imported.
import type { FileKind } from '../kinds'
import type { AllSettings } from './index'
import type { MaxEdge } from '../types'

/** What an email will usually carry as an attachment. */
export const EMAIL_BYTES = 20_000_000

const IMAGE_RUNGS: { quality: number; maxEdge: Exclude<MaxEdge, 'source'> }[] = [
  { quality: 0.7, maxEdge: 2560 },
  { quality: 0.55, maxEdge: 1920 },
  { quality: 0.5, maxEdge: 1600 },
  { quality: 0.45, maxEdge: 1280 },
  { quality: 0.4, maxEdge: 800 },
  { quality: 0.25, maxEdge: 800 },
]

const PDF_RASTER = [
  { renderScale: 0.8, jpegQuality: 0.4 },
  { renderScale: 0.6, jpegQuality: 0.3 },
]

const VIDEO_RUNGS = [
  { maxHeight: 1080, quality: 'balanced', audioBitrateKbps: 128 },
  { maxHeight: 720, quality: 'balanced', audioBitrateKbps: 128 },
  { maxHeight: 720, quality: 'small', audioBitrateKbps: 96 },
  { maxHeight: 480, quality: 'small', audioBitrateKbps: 96 },
] as const

const AUDIO_KBPS = [128, 96, 64, 48, 32]

const QUALITY_RANK = { small: 0, balanced: 1, high: 2 }
const height = (h: number | 'source') => (h === 'source' ? Infinity : h)

/**
 * The settings to try in turn. The first is always the person's own; the rest
 * only ever squeeze harder. `seconds` is the length of an audio file, when it
 * is known, which gives the bitrate that will fit without trying the others.
 */
export function fitRungs(kind: FileKind, settings: AllSettings, maxBytes: number, seconds?: number): AllSettings[] {
  const rungs = [settings]
  if (kind === 'image') {
    const now = settings.image
    for (const r of IMAGE_RUNGS) {
      const quality = Math.min(r.quality, now.quality)
      const maxEdge = now.maxEdge === 'source' || now.maxEdge > r.maxEdge ? r.maxEdge : now.maxEdge
      if (quality === now.quality && maxEdge === now.maxEdge) continue
      rungs.push({ ...settings, image: { ...now, quality, maxEdge } })
    }
  } else if (kind === 'pdf') {
    const now = settings.pdf.level
    if (now === 'light') rungs.push({ ...settings, pdf: { level: 'balanced' } })
    if (now !== 'maximum') rungs.push({ ...settings, pdf: { level: 'maximum' } })
    for (const raster of PDF_RASTER) rungs.push({ ...settings, pdf: { level: 'maximum', raster } })
  } else if (kind === 'video') {
    const now = settings.video
    for (const r of VIDEO_RUNGS) {
      const maxHeight = height(now.maxHeight) > r.maxHeight ? r.maxHeight : now.maxHeight
      const quality = QUALITY_RANK[now.quality] > QUALITY_RANK[r.quality] ? r.quality : now.quality
      const audioBitrateKbps = Math.min(now.audioBitrateKbps, r.audioBitrateKbps)
      const last = rungs[rungs.length - 1]!.video
      if (maxHeight === last.maxHeight && quality === last.quality && audioBitrateKbps === last.audioBitrateKbps) continue
      rungs.push({ ...settings, video: { ...now, maxHeight, quality, audioBitrateKbps } })
    }
  } else {
    const now = settings.audio
    let lower = AUDIO_KBPS.filter((k) => k < now.bitrateKbps)
    if (seconds) {
      // Bytes are bitrate times length, so there is no need to try each one.
      const room = (maxBytes * 8 * 0.97) / seconds / 1000
      if (now.bitrateKbps <= room) return rungs
      lower = [lower.find((k) => k <= room) ?? AUDIO_KBPS[AUDIO_KBPS.length - 1]!]
    }
    for (const bitrateKbps of lower) {
      rungs.push({ ...settings, audio: { ...now, bitrateKbps, mono: now.mono || bitrateKbps <= 64 } })
    }
  }
  return rungs
}
