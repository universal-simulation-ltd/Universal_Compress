import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { TRANSLATIONS } from '../i18n/languages.ts'
import { makeBasicTranslator, registerLanguages } from '../i18n/runtime.ts'
import { readingPdf } from './compress/pdfErrors'
import { errorText, itemDetail } from './itemText'
import { ACCEPT, detectKind } from './kinds'

registerLanguages(TRANSLATIONS)
const en = makeBasicTranslator('en-gb')
const de = makeBasicTranslator('de')

/** Every message thrown in a file, with its `${…}` filled in. */
function thrown(path: string): string[] {
  const source = readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')
  return [...source.matchAll(/throw new Error\(\s*(['`])((?:\\.|(?!\1)[\s\S])*)\1/g)].map((m) =>
    m[2]!.replace(/\$\{[^}]*\}/g, 'X.jpg'),
  )
}

const ENGINES = [
  './compress/audio.ts', './compress/gifCore.ts', './compress/gif.worker.ts', './compress/heicSniff.ts',
  './compress/image.ts', './compress/pdf.ts', './compress/pdfErrors.ts', './compress/video.ts', './gif/decode.ts',
]

// What `@unisim/media` can throw from the calls this app makes.
const MEDIA = [
  'This browser has no WebCodecs video encoder, so video can’t be converted here — Chrome and Edge do',
  'This is a fragmented MP4, which this converter can’t take apart yet — re-export it as a normal MP4',
  'This file has no MP4 movie header, so its frames can’t be located — it may be corrupt or not really an MP4',
  'There’s no video track in this file — try the audio tab instead',
  'This video’s codec (hvc1) has no configuration record this converter understands — H.264 is what works today',
  'This video’s frame table is empty, so there’s nothing to convert',
  'The video encoder returned no frames',
  'The video encoder gave no codec configuration, so the file couldn’t be described',
  'This conversion came out over 4 GB, which needs 64-bit chunk offsets — try a smaller size or a lower quality',
  'This browser wouldn’t give a 2D canvas for scaling',
  'This browser wouldn’t encode AAC at 64 kbps — its encoder refuses some bitrates outright. Try 128 kbps.',
  'The AAC encoder returned nothing',
  'The AAC encoder gave no codec configuration, so the file couldn’t be described',
]

describe('errorText', () => {
  it('finds the messages to check', () => {
    expect(ENGINES.flatMap(thrown).length).toBeGreaterThan(15)
  })

  it.each([...new Set([...ENGINES.flatMap(thrown), ...MEDIA])])('translates: %s', (message) => {
    expect(errorText(de, message)).not.toBe(message)
    expect(errorText(de, message)).not.toMatch(/[—{}]/)
    expect(errorText(en, message)).not.toMatch(/[—{}]/)
  })

  it('keeps the file’s name, and the decoder’s own words', () => {
    expect(errorText(de, 'Bild 1.jpg came through empty — try adding it again')).toContain('Bild 1.jpg')
    expect(errorText(de, 'This HEIC couldn’t be decoded — bad box')).toBe('Dieses HEIC ließ sich nicht decodieren: bad box')
  })

  it('never shows the browser’s own English in another language', () => {
    expect(errorText(en, 'Decoder error.')).toBe('Decoder error.')
    for (const lang of Object.keys(TRANSLATIONS)) {
      const t = makeBasicTranslator(lang)
      expect(errorText(t, 'Decoder error.')).toBe(t('errors.generic'))
    }
  })
})

describe('a PDF that won’t open', () => {
  /** What the row says when a step fails with this. */
  const says = async (thrown: unknown) => {
    const err = await readingPdf(() => Promise.reject(thrown)).catch((e: Error) => e)
    return errorText(de, (err as Error).message)
  }
  const named = (name: string, message: string) => Object.assign(new Error(message), { name })

  // The real library, on real bytes. pdf.js needs its worker, so its errors are
  // copied from a run of the app.
  it('pdf-lib: damaged, however it falls over', async () => {
    for (const text of ['', 'not a pdf', '<html>Not found</html>', '%PDF-1.4\n', '%PDF-1.4\n1 0 obj\n<< /Type /Catalog']) {
      const load = readingPdf(async () => (await PDFDocument.load(new TextEncoder().encode(text))).save())
      expect(errorText(de, (await load.catch((e: Error) => e) as Error).message), text).toBe(de('errors.pdf_damaged'))
    }
  })

  it('pdf-lib: password-protected', async () => {
    const locked = '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n'
      + '3 0 obj\n<< /Filter /Standard >>\nendobj\ntrailer\n<< /Root 1 0 R /Encrypt 3 0 R >>\n%%EOF'
    const load = readingPdf(() => PDFDocument.load(new TextEncoder().encode(locked)))
    expect(errorText(de, (await load.catch((e: Error) => e) as Error).message)).toBe(de('errors.pdf_locked'))
  })

  it('pdf.js', async () => {
    expect(await says(named('PasswordException', 'No password given'))).toBe(de('errors.pdf_locked'))
    expect(await says(named('UnknownErrorException', 'unsupported encryption algorithm'))).toBe(de('errors.pdf_locked'))
    for (const [name, message] of [
      ['InvalidPDFException', 'Invalid PDF structure.'], ['InvalidPDFException', 'Invalid Root reference.'],
      ['UnknownErrorException', 'Page dictionary kids object is not an array.'], ['UnknownErrorException', 'Illegal character: 41'],
    ] as const) expect(await says(named(name, message))).toBe(de('errors.pdf_damaged'))
  })

  it('does not blame the file when memory runs out', async () => {
    expect(await says(new RangeError('Array buffer allocation failed'))).toBe(de('errors.generic'))
  })

  it('leaves a working step alone', async () => {
    expect(await readingPdf(() => 3)).toBe(3)
  })
})

describe('rows', () => {
  it('describes a file from its header', () => {
    expect(itemDetail(en, { kind: 'image', width: 1920, height: 1080 })).toBe('1920 × 1080')
    expect(itemDetail(en, { kind: 'image', width: 20, height: 10, frames: 12 })).toBe('20 × 10 · 12 frames')
    expect(itemDetail(en, { kind: 'pdf', pages: 1 })).toBe('1 page')
    expect(itemDetail(de, { kind: 'pdf', pages: 12 })).toBe('12 Seiten')
    expect(itemDetail(en, { kind: 'audio', seconds: 222 })).toBe('3:42')
  })

  it('explains a refusal in the language', () => {
    const reason = (name: string) => detectKind(new File([''], name)).reason!
    expect(ACCEPT).not.toContain('.xyz')
    for (const name of ['a.mkv', 'a.7z', 'a.docx', 'a.pptx', 'a.xyz', 'noext']) {
      const { key, vars } = reason(name)
      expect(en(key, vars)).not.toBe(key)
      expect(de(key, vars)).not.toBe(en(key, vars))
    }
    expect(en(reason('a.xyz').key, reason('a.xyz').vars)).toMatch(/^\.xyz isn’t a format this app can open\./)
  })
})
