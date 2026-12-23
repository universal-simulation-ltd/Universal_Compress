import { formatBytes, savingPercent } from '../../lib/layout'
import type { FileKind } from '../../lib/kinds'
import { useCompressStore } from '../../stores/compressStore'
import type { Level } from '../../lib/types'
import { useT } from '../../i18n'
import { useLevelEstimates } from './useLevelEstimates'

/**
 * The predicted sizes, in the three places a panel shows them: one on each level
 * button, one sentence underneath comparing the chosen level with what was
 * dropped, and — when the panel is shut — the one line that has to carry both.
 *
 * All three come from the same estimate. The button answers "which of these
 * three", the sentence answers "is this worth doing at all" — and that second
 * question is the one an already-optimised file gets wrong, so it says *"already
 * about as small as it goes"* rather than reporting a proud 0%.
 *
 * `expanded` is passed straight through to the estimator: a shut panel shows one
 * number and should pay for one, not three. See `useLevelEstimates`.
 */
export function useLevelSizes(kind: FileKind, expanded = true) {
  const t = useT()
  const items = useCompressStore((s) => s.items)
  const estimates = useLevelEstimates(kind, expanded)
  const settings = useCompressStore((s) => s[kind])

  const mine = items.filter((i) => i.kind === kind)
  const sourceBytes = mine.reduce((sum, i) => sum + i.file.size, 0)

  const sub = (level: Level): string | null => {
    const e = estimates[level]
    if (e.state === 'ready') return `≈ ${formatBytes(t, e.bytes)}`
    if (e.state === 'working') return '…'
    return null
  }

  const selected = estimates[settings.level]
  const saved = selected.state === 'ready' ? savingPercent(sourceBytes, selected.bytes) : 0
  const note =
    selected.state === 'ready' && sourceBytes > 0 ? (
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t.rich(
          saved >= 3 ? 'sizes.note_smaller' : 'sizes.note_same',
          {
            new: <span className="font-semibold text-slate-700 dark:text-slate-200">≈ {formatBytes(t, selected.bytes)}</span>,
            saving: (
              <span className="font-semibold text-[#166534] dark:text-emerald-400">{t('sizes.smaller', { pct: t.pct(saved) })}</span>
            ),
          },
          { old: formatBytes(t, sourceBytes) },
        )}
      </p>
    ) : null

  // The shut panel's whole account of itself: what it is set to, what that
  // costs, and what it saves. The same `levels.*` names as the buttons
  // underneath, so the two cannot drift.
  const summary = (
    <>
      <span className="font-semibold text-slate-600 dark:text-slate-300">{t(`levels.${settings.level}`)}</span>
      {selected.state === 'ready' && (
        <>
          {' · '}
          <span className="tabular-nums">≈ {formatBytes(t, selected.bytes)}</span>
          {saved >= 3 && (
            <>
              {' · '}
              <span className="font-semibold text-[#166534] dark:text-emerald-400">{t('sizes.smaller', { pct: t.pct(saved) })}</span>
            </>
          )}
        </>
      )}
      {selected.state === 'working' && ` · ${t('sizes.working')}`}
    </>
  )

  return { sub, note, summary }
}
