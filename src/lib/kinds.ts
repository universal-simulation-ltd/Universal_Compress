// What kind of file was dropped — and, when the answer is "one we can't do",
// why not.
//
// The whole app hangs off this one function. The circle takes anything; the
// options column is drawn from the kinds the circle found. A file that lands in
// `unsupported` is NOT silently dropped: it stays in the list with the sentence
// explaining itself, because "I dragged eight files in and six appeared" is a
// worse experience than a clear no.

import type { BasicTranslator, MessageKey, Vars } from '../i18n/runtime.ts'

export type FileKind = 'pdf' | 'video' | 'image' | 'audio'
export type DetectedKind = FileKind | 'unsupported'

/**
 * Extensions each engine will take.
 *
 * Extension first, MIME type second. Windows Explorer and Android's file
 * pickers both hand over `application/octet-stream` often enough that trusting
 * `File.type` refuses files that work perfectly.
 */
export const PDF_EXTS = ['pdf']
/** ISO-BMFF only — @unisim/media's demuxer reads MP4 boxes, nothing else. */
export const VIDEO_EXTS = ['mp4', 'm4v', 'mov']
// `heic`/`heif` are here rather than in KNOWN_REFUSALS below, where they used
// to sit saying "HEIC needs Apple's decoder, which browsers don't expose". That
// was true when it was written and is not any more: the app carries libheif now
// (see `compress/image.ts`), so the format an iPhone hands you compresses like
// anything else.
export const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp', 'heic', 'heif']
export const AUDIO_EXTS = ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'oga', 'opus', 'aiff', 'aif']

/**
 * Containers we can name but not open, with the reason. Saying "MKV needs a
 * demuxer this app doesn't have" beats "unsupported file" — one tells you to go
 * and remux, the other tells you nothing.
 */
const KNOWN_REFUSALS: Record<string, MessageKey> = {
  mkv: 'refuse.mkv',
  webm: 'refuse.webm',
  avi: 'refuse.avi',
  wmv: 'refuse.wmv',
  flv: 'refuse.flv',
  zip: 'refuse.zip',
  rar: 'refuse.rar',
  '7z': 'refuse.sevenzip',
  gz: 'refuse.gz',
  docx: 'refuse.office',
  xlsx: 'refuse.office',
  pptx: 'refuse.slides',
  svg: 'refuse.svg',
}

/** Which sentence explains the refusal. Translated where it is shown, so it follows a language change. */
export interface Refusal {
  key: MessageKey
  vars?: Vars
}

export interface Detection {
  kind: DetectedKind
  /** Present only when `kind` is 'unsupported'. */
  reason?: Refusal
}

export function detectKind(file: File): Detection {
  const ext = extensionOf(file.name)
  const mime = file.type.toLowerCase()

  if (PDF_EXTS.includes(ext) || mime === 'application/pdf') return { kind: 'pdf' }
  if (VIDEO_EXTS.includes(ext)) return { kind: 'video' }
  if (IMAGE_EXTS.includes(ext)) return { kind: 'image' }
  if (AUDIO_EXTS.includes(ext)) return { kind: 'audio' }

  const refusal = KNOWN_REFUSALS[ext]
  if (refusal) return { kind: 'unsupported', reason: { key: refusal } }

  // No extension we know. Fall back to the MIME type, which is right often
  // enough to be worth asking — but only for the families we can actually
  // handle. `image/heic` used to be excluded here because it would have reached
  // a decoder that failed; it is a first-class image now.
  if (mime.startsWith('image/')) return { kind: 'image' }
  if (mime.startsWith('audio/')) return { kind: 'audio' }
  if (mime === 'video/mp4' || mime === 'video/quicktime') return { kind: 'video' }

  return {
    kind: 'unsupported',
    reason: ext ? { key: 'refuse.unknown', vars: { ext } } : { key: 'refuse.no_extension' },
  }
}

/** The `accept` attribute for the file picker — the union of all four engines. */
export const ACCEPT = [
  ...PDF_EXTS,
  ...VIDEO_EXTS,
  ...IMAGE_EXTS,
  ...AUDIO_EXTS,
]
  .map((e) => `.${e}`)
  .join(',')

/** Lower-cased extension without the dot; '' when the name has none. */
export function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.')
  if (dot < 1 || dot === filename.length - 1) return ''
  return filename.slice(dot + 1).toLowerCase()
}

/** Plural-aware label for a group of files of one kind — "3 images", "1 PDF". */
export function kindLabel(t: BasicTranslator, kind: FileKind, count: number): string {
  return t.plural(`kinds.${kind}`, count)
}

/** Order the option panels appear in — heaviest job first, so it reads top-down. */
export const KIND_ORDER: FileKind[] = ['video', 'pdf', 'image', 'audio']
