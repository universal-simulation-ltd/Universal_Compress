import type { MaxHeight, VideoProbe, VideoQuality } from '@unisim/media'
import type { BasicTranslator } from '../i18n/runtime.ts'

/**
 * One strength control, spoken the same way for every kind of file.
 *
 * This is the design. A PDF, an MP4, a PNG and an MP3 have nothing in common
 * technically — different codecs, different failure modes, different knobs — but
 * the question the user is asking is identical every time: *how hard should I
 * squeeze?* So that question is asked once, in one vocabulary, and each engine
 * translates it into whatever its own controls happen to be (see `presetFor`).
 *
 * Everything below Fine-tune is the escape hatch for someone who knows exactly
 * which knob they want. Nobody has to open it.
 */
export type Level = 'light' | 'balanced' | 'maximum'

export const LEVELS: { value: Level }[] = [{ value: 'light' }, { value: 'balanced' }, { value: 'maximum' }]

/**
 * The three levels with their names, for the picker. What each one means for
 * each kind of file is `levels.<kind>_<level>` in `src/i18n/`.
 */
export function levelOptions(t: BasicTranslator): { value: Level; label: string }[] {
  return LEVELS.map(({ value }) => ({ value, label: t(`levels.${value}`) }))
}

// ── PDF ──────────────────────────────────────────────────────────────────────

export interface PdfSettings {
  level: Level
  /** Harsher than Maximum, used only to fit a file under a size. */
  raster?: { renderScale: number; jpegQuality: number }
}

export const DEFAULT_PDF_SETTINGS: PdfSettings = { level: 'balanced' }

// ── Video ────────────────────────────────────────────────────────────────────

/**
 * A subset of @unisim/media's `VideoSettings`. Trim is deliberately absent: this
 * app compresses, it doesn't edit. Cutting a clip down is Universal Video's job
 * and it does it properly, with a preview and a timeline; a pair of naked
 * start/end boxes here would be the worse half of that feature.
 */
export interface VideoCompressSettings {
  level: Level
  maxHeight: MaxHeight
  quality: VideoQuality
  keepAudio: boolean
  audioBitrateKbps: number
}

export const DEFAULT_VIDEO_SETTINGS: VideoCompressSettings = {
  level: 'balanced',
  maxHeight: 1080,
  quality: 'balanced',
  keepAudio: true,
  audioBitrateKbps: 128,
}

// ── Image ────────────────────────────────────────────────────────────────────

/** 'keep' re-encodes into whatever the source already was (PNG stays PNG). */
export type ImageFormat = 'keep' | 'jpeg' | 'webp'
export type MaxEdge = 'source' | 3840 | 2560 | 1920 | 1600 | 1280 | 800

export interface ImageSettings {
  level: Level
  format: ImageFormat
  quality: number
  maxEdge: MaxEdge
}

export const DEFAULT_IMAGE_SETTINGS: ImageSettings = {
  level: 'balanced',
  format: 'keep',
  quality: 0.7,
  maxEdge: 2560,
}

// ── Audio ────────────────────────────────────────────────────────────────────

export type AudioFormat = 'mp3' | 'm4a'

export interface AudioSettings {
  level: Level
  format: AudioFormat
  bitrateKbps: number
  mono: boolean
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  level: 'balanced',
  format: 'mp3',
  bitrateKbps: 128,
  mono: false,
}

// ── Level → the knobs, per kind ──────────────────────────────────────────────

/**
 * The translation table. Moving the one strength control writes these values
 * into the Fine-tune fields — it does not hide them, so whatever the level chose
 * is visible and can be overridden straight afterwards.
 */
export function pdfPreset(level: Level): PdfSettings {
  return { level }
}

export function videoPreset(level: Level): VideoCompressSettings {
  const base = { level, keepAudio: true, audioBitrateKbps: 128 }
  switch (level) {
    case 'light':
      return { ...base, maxHeight: 'source', quality: 'high' }
    case 'balanced':
      return { ...base, maxHeight: 1080, quality: 'balanced' }
    case 'maximum':
      return { ...base, maxHeight: 720, quality: 'small', audioBitrateKbps: 96 }
  }
}

export function imagePreset(level: Level, format: ImageFormat = 'keep'): ImageSettings {
  switch (level) {
    case 'light':
      return { level, format, quality: 0.85, maxEdge: 'source' }
    case 'balanced':
      return { level, format, quality: 0.7, maxEdge: 2560 }
    case 'maximum':
      return { level, format, quality: 0.55, maxEdge: 1600 }
  }
}

export function audioPreset(level: Level, format: AudioFormat = 'mp3'): AudioSettings {
  switch (level) {
    case 'light':
      return { level, format, bitrateKbps: 192, mono: false }
    case 'balanced':
      return { level, format, bitrateKbps: 128, mono: false }
    case 'maximum':
      return { level, format, bitrateKbps: 96, mono: true }
  }
}

/** What one file came out as. Same shape @unisim/media returns. */
export interface CompressedFile {
  blob: Blob
  name: string
}

// ── What the header said, as numbers ─────────────────────────────────────────

/**
 * The probe result for one dropped file, kept alongside the sentence shown on
 * its row. The size estimate needs the numbers — a bitrate is bytes per second,
 * a rasterised PDF is bytes per page — and re-reading them later would mean a
 * second decode per file for a fact already in hand. See `fillDetail`.
 */
export type ProbeMeta =
  | {
      kind: 'image'
      width: number
      height: number
      /**
       * Frames, for an ANIMATED GIF only — absent for every other image,
       * including a still GIF.
       *
       * It earns its place in the probe rather than being read again later
       * because two different things need it and neither can afford its own
       * pass over the file: the row's caption, and the size estimate, which
       * prices a GIF per frame-pixel rather than per pixel. A 300-frame
       * animation and a photograph of the same dimensions are not the same job.
       */
      frames?: number
    }
  | { kind: 'video'; probe: VideoProbe }
  | { kind: 'audio'; seconds: number }
  | { kind: 'pdf'; pages: number }
