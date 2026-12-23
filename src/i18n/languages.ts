// Every translation, registered by `index.tsx` and read by `i18n.test.ts`.
// Kept apart from `index.tsx` so the test can import the dictionaries without
// the SDK or React. English is not here: it is the source, loaded by runtime.ts.
//
// Each language is one file typed as a `Dict`, so `tsc` fails on a missing,
// misspelt or stale key.
import type { Dict } from './en.ts'
import { fr } from './fr.ts'
import { es } from './es.ts'
import { it } from './it.ts'
import { de } from './de.ts'
import { ptBR } from './pt-BR.ts'
import { ptPT } from './pt-PT.ts'
import { tr } from './tr.ts'

export const TRANSLATIONS: Record<string, Dict> = { fr, es, it, de, 'pt-BR': ptBR, 'pt-PT': ptPT, tr }
