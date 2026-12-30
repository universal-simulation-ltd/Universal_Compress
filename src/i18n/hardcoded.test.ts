// Finds English typed straight into the app instead of read from `en.ts`.
//
// It parses every source file and looks at what a person would read: text
// between JSX tags, the attributes a screen reader or a tooltip speaks, and any
// other string that reads like a sentence. `console.*` and `throw new Error(…)`
// are skipped: a thrown message is translated on its row by `lib/itemText.ts`,
// whose own test checks that every one of them is known.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const SRC = fileURLToPath(new URL('..', import.meta.url))

/** Names, formats and SDK catalogue keys: the same in every language. */
const ALLOWED = new Set([
  'Universal Compress', 'Universal Video', 'UNI·SIM', 'GitHub', 'James Markey MBE',
  'PDF', 'MP4, M4V, MOV', 'JPEG, PNG, WebP, HEIC', 'MP3, WAV, M4A, FLAC',
  'PDF · MP4 · MOV · JPEG · PNG · WebP · MP3 · WAV · M4A',
  'MP3', 'MP4', 'M4A (AAC)', 'WebP', 'JPEG', 'JPG',
  '3840 px (4K)', '1920 px (Full HD)', '4K (2160p)', 'Full HD (1080p)', 'HD (720p)',
  'et al.',
  // Kept in English in the store; `lib/itemText.ts` translates it on the row.
  'Something went wrong compressing this file',
  'Your files', // the SDK's own key: PrivacyNote and About translate it
])

const ATTRIBUTES = /^(aria-label|aria-description|aria-roledescription|title|alt|placeholder|label|hint|body|summary|count|chip|confirmLabel|heading|text)$/

const letters = (s: string) => /\p{L}{2,}/u.test(s)
/** Two words or more, starting like prose: not a class list, a path or a key. */
const sentence = (s: string) => /^\s*[A-Z][\p{L}’']*[,.…:]? +[\p{L}\d]/u.test(s) || /^[\p{L}\d ,’']+ [\p{L}’']+[.…!?]$/u.test(s)

export function findEnglish(source: string, name = 'x.tsx'): string[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []
  const check = (node: ts.Node, text: string) => {
    const clean = text.replace(/\s+/g, ' ').trim()
    if (!clean || !letters(clean) || ALLOWED.has(clean) || /^\d+ px$/.test(clean)) return
    found.push(`${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${clean}`)
  }
  const template = (n: ts.TemplateExpression) => n.head.text + n.templateSpans.map((s) => `1${s.literal.text}`).join('')
  /** Strings a JSX attribute or child can end up as: through `a ? b : c`, `a && b`, brackets. */
  const strings = (n: ts.Node, visit: (n: ts.Node, text: string) => void): void => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) visit(n, n.text)
    else if (ts.isTemplateExpression(n)) visit(n, n.head.text + n.templateSpans.map((s) => s.literal.text).join(' '))
    else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach((x) => strings(x, visit))
    else if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) strings(n.right, visit)
      // `===` and the like compare a value; they never show it.
      else if ([ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(op)) {
        [n.left, n.right].forEach((x) => strings(x, visit))
      }
    }
    else if (ts.isParenthesizedExpression(n) || ts.isJsxExpression(n)) n.expression && strings(n.expression, visit)
  }
  const walk = (node: ts.Node): void => {
    if (ts.isJsxText(node)) return check(node, node.text)
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return
    if (ts.isThrowStatement(node) && node.expression && ts.isNewExpression(node.expression)) return
    if (ts.isCallExpression(node) && /^(console\.|reject$)/.test(node.expression.getText())) return
    if (ts.isNewExpression(node) && node.expression.getText() === 'Error') return
    if (ts.isJsxAttribute(node)) {
      if (ATTRIBUTES.test(node.name.getText()) && node.initializer) strings(node.initializer, check)
      else node.initializer && walk(node.initializer)
      return
    }
    if (ts.isJsxExpression(node) && node.expression && !ts.isJsxAttribute(node.parent)) {
      strings(node.expression, (n, text) => { if (/\p{L}{2,}/u.test(text)) check(n, text) })
      // Anything inside that is not one of those strings (elements, calls).
      ts.forEachChild(node.expression, (n) => { if (!ts.isStringLiteralLike(n) && !ts.isTemplateExpression(n)) walk(n) })
      return
    }
    if (ts.isPropertyAssignment(node) && /^(label|title|name|hint|text|noun|one|other)$/.test(node.name.getText())) {
      strings(node.initializer, check)
    }
    if (ts.isStringLiteralLike(node) && sentence(node.text)) check(node, node.text)
    if (ts.isTemplateExpression(node) && sentence(template(node))) check(node, template(node))
    ts.forEachChild(node, walk)
  }
  walk(file)
  return [...new Set(found)]
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name)
    if (e.isDirectory()) return ['i18n', 'knowledge', 'generated'].includes(e.name) ? [] : sources(path)
    if (!/\.tsx?$/.test(e.name) || /\.test\.|\.d\.ts$/.test(e.name)) return []
    // The phone chrome's dictionaries; `i18n.test.ts` covers them.
    return /native[\\/](strings|appStrings)\.ts$/.test(path) ? [] : [path]
  })
}

describe('hard-coded English', () => {
  it.each(sources(SRC).map((p) => relative(SRC, p)))('%s', (path) => {
    expect(findEnglish(readFileSync(join(SRC, path), 'utf8'), path)).toEqual([])
  })

  it('catches the shapes it is meant to', () => {
    const caught = (code: string) => findEnglish(code).length > 0
    expect(caught('const a = <p>Drop any file here</p>')).toBe(true)
    expect(caught('const a = <p>done</p>')).toBe(true)
    expect(caught("const a = <p>{x ? 'New size' : t('a.b')}</p>")).toBe(true)
    expect(caught("const a = <p>{x && 'ready'}</p>")).toBe(true)
    expect(caught('const a = <p>{`${n} files`}</p>')).toBe(true)
    expect(caught('const a = <button aria-label={`Remove ${name}`} />')).toBe(true)
    expect(caught('const a = <Field label="Bitrate" />')).toBe(true)
    expect(caught("const F = [{ value: 'keep', label: 'Automatic' }]")).toBe(true)
    expect(caught("const s = running ? 'Compress again' : ''")).toBe(true)
    expect(caught('const s = `Compress ${n} files`')).toBe(true)
    expect(caught("phoneAlert('Could not load the photo')")).toBe(true)
  })

  it('leaves code alone', () => {
    expect(findEnglish(`
      const a = <div className={over ? 'scale-105 flex' : 'flex'} data-x="some thing"><p>{t('a.b')}</p></div>
      const b = 'mx-auto w-full'
      throw new Error('Never shown as it is')
    `)).toEqual([])
  })
})
