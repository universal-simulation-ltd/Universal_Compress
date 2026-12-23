// Every language has every key, and nothing else; every translation keeps the
// English placeholders ({name}) and plural stems. `tsc` already fails on a
// missing or misspelt key (each dictionary is typed against English); this also
// catches a dropped `{count}`, an extra key, and an empty string, and keeps
// catching them if anyone loosens a type.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { en } from './en.ts'
import { TRANSLATIONS } from './languages.ts'
import { fill, getT, makeBasicTranslator, registerLanguages } from './runtime.ts'
import { APP_STRINGS } from '../native/appStrings'
import { CHROME } from '../native/strings'
import enArticles from '../knowledge/en'
import frArticles from '../knowledge/fr'
import esArticles from '../knowledge/es'
import itArticles from '../knowledge/it'
import deArticles from '../knowledge/de'
import ptBRArticles from '../knowledge/pt-BR'
import ptPTArticles from '../knowledge/pt-PT'
import trArticles from '../knowledge/tr'
import { formatBytes } from '../lib/layout'

const SUITE = ['fr', 'es', 'it', 'de', 'pt-BR', 'pt-PT', 'tr']
const ARTICLES: Record<string, typeof enArticles> = {
  en: enArticles, fr: frArticles, es: esArticles, it: itArticles, de: deArticles,
  'pt-BR': ptBRArticles, 'pt-PT': ptPTArticles, tr: trArticles,
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

function flat(dict: Record<string, Partial<Record<string, string>>>): Map<string, string> {
  const out = new Map<string, string>()
  for (const [ns, keys] of Object.entries(dict)) {
    for (const [k, v] of Object.entries(keys)) if (v !== undefined) out.set(`${ns}.${k}`, v)
  }
  return out
}

const english = flat(en)

describe('i18n dictionaries', () => {
  it('registers every suite language', () => {
    expect(Object.keys(TRANSLATIONS).sort()).toEqual([...SUITE].sort())
  })

  it('English has no empty strings', () => {
    for (const [key, value] of english) expect(value.trim(), key).not.toBe('')
  })

  for (const lang of SUITE) {
    describe(lang, () => {
      const dict = TRANSLATIONS[lang] ? flat(TRANSLATIONS[lang]) : new Map<string, string>()

      const missing = [...english.keys()].filter((k) => !dict.has(k))

      it('has every English key', () => {
        expect(missing).toEqual([])
      })

      it('has no key English lacks', () => {
        // A plural form English does not use (`_few`, `_many`) is allowed when
        // its stem exists in English.
        const extra = [...dict.keys()].filter(
          (k) => !english.has(k) && !(/_(zero|two|few|many)$/.test(k) && english.has(k.replace(/_(zero|two|few|many)$/, '_other'))),
        )
        expect(extra).toEqual([])
      })

      it('keeps every placeholder and leaves nothing empty', () => {
        const wrong: string[] = []
        for (const [key, value] of dict) {
          if (value.trim() === '') wrong.push(`${key}: empty`)
          const source = english.get(key) ?? english.get(key.replace(/_(zero|two|few|many)$/, '_other'))
          if (source === undefined) continue
          // Exactly the same set — even `{count}` in a `_one` form, because
          // French and Portuguese pick "one" for 0 as well as 1.
          const want = placeholders(source)
          const got = placeholders(value)
          if (JSON.stringify(want) !== JSON.stringify(got)) wrong.push(`${key}: ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`)
        }
        expect(wrong).toEqual([])
      })
    })
  }
})

// The phone chrome's words, which are looked up by plain strings.
describe.each([['chrome', CHROME], ['app rows', APP_STRINGS]] as const)('native strings: %s', (_name, dict) => {
  it.each(SUITE)('%s has every key and placeholder', (lang) => {
    const source = dict.en
    const got = dict[lang as keyof typeof dict]
    expect(Object.keys(got).sort()).toEqual(Object.keys(source).sort())
    for (const [key, value] of Object.entries(source)) {
      expect(got[key]!.trim(), key).not.toBe('')
      expect(placeholders(got[key]!), key).toEqual(placeholders(value))
    }
  })
})

describe('knowledge base', () => {
  it.each(SUITE)('%s has the same articles, and names the buttons as they read in that language', (lang) => {
    const articles = ARTICLES[lang]!
    expect(articles.map((a) => a.id)).toEqual(enArticles.map((a) => a.id))
    const text = articles.map((a) => a.body).join('\n')
    const t = TRANSLATIONS[lang]!
    for (const label of [t.levels.light, t.levels.balanced, t.levels.maximum, t.options.fine_tune, t.landing.example]) {
      expect(text).toContain(label)
    }
    expect(text).not.toMatch(/\b(Light|Balanced|Maximum|Fine-tune)\b|Try with an example/)
  })
})

it('no long dash in anything a person reads', () => {
  const texts: [string, string][] = [...english]
  for (const lang of SUITE) texts.push(...[...flat(TRANSLATIONS[lang]!)].map(([k, v]): [string, string] => [`${lang} ${k}`, v]))
  for (const dict of [CHROME, APP_STRINGS]) {
    for (const [lang, keys] of Object.entries(dict)) texts.push(...Object.entries(keys).map(([k, v]): [string, string] => [`${lang} ${k}`, v]))
  }
  for (const [lang, list] of Object.entries(ARTICLES)) {
    for (const a of list) texts.push([`${lang} ${a.id}`, [a.group, a.title, a.summary, a.body].join('\n')])
  }
  expect(texts.filter(([, v]) => /[—–]/.test(v)).map(([k]) => k)).toEqual([])
})

it('French keeps its punctuation, and percentages their sign, on the same line', () => {
  const loose = SUITE.flatMap((lang) =>
    [...flat(TRANSLATIONS[lang]!)].filter(([, v]) => (lang === 'fr' ? / [:;?!»%]|« / : /\d %/).test(v)).map(([k]) => `${lang} ${k}`),
  )
  expect(loose).toEqual([])
})

it('index.html opens on the same English title and description', () => {
  const html = readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8')
  expect(html).toContain(`<title>${en.app.meta_title}</title>`)
  expect(html).toContain(`<meta name="description" content="${en.app.meta_description}"`)
})

describe('runtime', () => {
  it('reads English under node, so the other tests see English', () => {
    expect(getT()('list.download')).toBe('Download')
    expect(getT().plural('list.files', 1)).toBe('1 file')
    expect(getT().plural('list.files', 1204)).toBe('1,204 files')
  })

  it('falls back to English for an unknown language', () => {
    expect(makeBasicTranslator('xx').plural('list.files', 2)).toBe('2 files')
  })

  it('leaves a placeholder it was given nothing for', () => {
    expect(fill('{a} and {b}', { a: 1 })).toBe('1 and {b}')
  })

  it('writes numbers, percentages and file sizes the way the language does', () => {
    registerLanguages(TRANSLATIONS)
    const de = makeBasicTranslator('de')
    const fr = makeBasicTranslator('fr')
    const tr = makeBasicTranslator('tr')
    expect(de.pct(62)).toBe('62\u00a0%')
    expect(tr.pct(62)).toBe('%62')
    expect(formatBytes(de, 14.2 * 1024 * 1024)).toBe('14,2 MB')
    expect(formatBytes(fr, 14.2 * 1024 * 1024).replace(/\s/g, ' ')).toBe('14,2 Mo')
    // French says "one" for 0.
    expect(fr.plural('list.files', 0)).toBe('0 fichier')
  })

  it('writes English file sizes exactly as before', () => {
    const t = makeBasicTranslator('en-gb')
    const before = (bytes: number) => {
      if (bytes < 1024) return `${bytes} B`
      const kb = bytes / 1024
      if (kb < 1024) return `${kb.toFixed(0)} KB`
      const mb = kb / 1024
      return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(2)} GB`
    }
    for (let bytes = 1; bytes < 2e13; bytes = Math.ceil(bytes * 1.013)) expect(formatBytes(t, bytes)).toBe(before(bytes))
    for (const bytes of [0, 1023, 1024, 1536, 1048063, 1048064, 1048576, 1572864, 1073741823, 1073741824]) {
      expect(formatBytes(t, bytes)).toBe(before(bytes))
    }
  })
})
