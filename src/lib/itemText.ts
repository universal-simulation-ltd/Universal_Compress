// The words on a file's row that depend on the file: what its header said, and
// what went wrong with it. Both are worked out when the row is drawn, so they
// follow a change of language.
import type { BasicTranslator, MessageKey, Vars } from '../i18n/runtime.ts'
import type { ProbeMeta } from './types'

/** "1920 × 1080", "12 pages", "3:42". */
export function itemDetail(t: BasicTranslator, meta: ProbeMeta): string {
  switch (meta.kind) {
    case 'image':
      return meta.frames
        ? `${meta.width} × ${meta.height} · ${t.plural('list.frames', meta.frames)}`
        : `${meta.width} × ${meta.height}`
    case 'pdf':
      return t.plural('list.pages', meta.pages)
    case 'video':
      return `${meta.probe.width} × ${meta.probe.height} · ${clock(meta.probe.duration)}`
    case 'audio':
      return clock(meta.seconds)
  }
}

/** Seconds as "3:42". */
function clock(seconds: number): string {
  const total = Math.round(seconds)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Every message the engines can throw at a person, and its key.
 *
 * Matched on the English text rather than thrown as keys because half of them
 * are not ours to change: `@unisim/media` throws its own, `heicSniff.ts` is the
 * same file in five apps, `gif/` must import nothing, and a worker can only
 * post a string back. `itemText.test.ts` fails when a message in this app has
 * no row here. What is left is the browser's own ("Decoder error."), worded
 * differently in each one: English shows it as it came, and every other language
 * says that something went wrong.
 */
const ERRORS: [RegExp, MessageKey, string[]?][] = [
  [/^(.+) came through empty\b/, 'errors.empty_file', ['name']],
  [/^(.+) could not be read from this device\b/, 'errors.unreadable', ['name']],
  [/^This file couldn’t be decoded\b/, 'errors.audio_decode'],
  [/^This image couldn’t be decoded\b/, 'errors.image_decode'],
  [/^The image couldn’t be re-encoded$|^toBlob failed$/, 'errors.image_encode'],
  [/^This HEIC couldn’t be decoded — ([\s\S]+)$/, 'errors.heic', ['why']],
  [/^This browser wouldn’t give (?:us )?a (?:2D )?canvas\b/, 'errors.canvas'],
  [/^This PDF is password-protected\b/, 'errors.pdf_locked'],
  [/^This PDF couldn’t be read\b/, 'errors.pdf_damaged'],
  [/^This GIF has no animation to compress$/, 'errors.gif_still'],
  [/^This file does not start with a GIF header$/, 'errors.gif_header'],
  [/^This GIF declares an empty canvas$/, 'errors.gif_empty'],
  [/^This GIF has a frame with no colour table\b/, 'errors.gif_colours'],
  [/^This GIF contains no frames$/, 'errors.gif_no_frames'],
  [/^This GIF frame declares an impossible code size$/, 'errors.gif_code_size'],
  [/^This GIF frame starts with a code that is not a colour$/, 'errors.gif_first_code'],
  [/^This GIF frame has a self-referential code$/, 'errors.gif_loop'],
  [/^This browser has no WebCodecs H\.264 encoder\b/, 'video.unsupported'],
  [/^This browser has no WebCodecs video encoder\b/, 'errors.video_encoder'],
  [/^This is a fragmented MP4\b/, 'errors.video_fragmented'],
  [/^This file has no MP4 movie header\b/, 'errors.video_no_header'],
  [/^There’s no video track in this file\b/, 'errors.video_no_track'],
  [/^This video’s codec \((.+?)\) has no configuration record\b/, 'errors.video_codec', ['codec']],
  [/^This video’s frame table is empty\b/, 'errors.video_empty'],
  [/^The video encoder returned no frames$/, 'errors.video_no_frames'],
  [/^The video encoder gave no codec configuration\b/, 'errors.video_no_config'],
  [/^This conversion came out over 4 GB\b/, 'errors.video_too_big'],
  [/^This browser wouldn’t encode AAC at any of (.+?) kbps\b/, 'errors.aac_refused_all', ['kbps']],
  [/^This browser wouldn’t encode AAC at (.+?) kbps\b/, 'errors.aac_refused', ['kbps']],
  [/^The AAC encoder returned nothing$/, 'errors.aac_nothing'],
  [/^The AAC encoder gave no codec configuration\b/, 'errors.aac_no_config'],
  [/^Something went wrong compressing this file$/, 'errors.generic'],
]

/** A thrown message in the reader's language. */
export function errorText(t: BasicTranslator, message: string): string {
  for (const [pattern, key, names] of ERRORS) {
    const m = pattern.exec(message)
    if (!m) continue
    const vars: Vars = {}
    names?.forEach((name, i) => (vars[name] = m[i + 1]!))
    return t(key, vars)
  }
  return t.lang.startsWith('en') ? message : t('errors.generic')
}
