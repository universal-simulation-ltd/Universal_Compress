import { ChipToggle } from '@unisim/sdk'
import { useT } from '../../i18n'
import { EMAIL_BYTES } from '../../lib/compress/fit'
import { useCompressStore } from '../../stores/compressStore'

const SIZES_MB = [10, 5, 2, 1]

/** "Fit under": a size every file in the list has to come in below. */
export default function FitCard() {
  const t = useT()
  const limit = useCompressStore((s) => s.limit)
  const setLimit = useCompressStore((s) => s.setLimit)
  const running = useCompressStore((s) => s.running)
  const mb = (n: number) => t('units.mb', { n: t.num(n) })

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div id="fit-label" className="text-[12.5px] font-bold text-slate-900 dark:text-slate-100">{t('fit.title')}</div>
      <div role="group" aria-labelledby="fit-label" className="u-chips mt-2 flex flex-wrap">
        {[null, EMAIL_BYTES, ...SIZES_MB.map((n) => n * 1_000_000)].map((bytes) => (
          <ChipToggle key={bytes ?? 0} size="sm" selected={limit === bytes} disabled={running} onClick={() => setLimit(bytes)}>
            {bytes === null ? t('fit.off') : bytes === EMAIL_BYTES ? t('fit.email', { size: mb(20) }) : mb(bytes / 1_000_000)}
          </ChipToggle>
        ))}
      </div>
      <label className="mt-2 block">
        <span className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">{t('fit.other')}</span>
        <input
          type="number"
          min={0.1}
          step="any"
          inputMode="decimal"
          disabled={running}
          value={limit ? limit / 1_000_000 : ''}
          onChange={(e) => setLimit(Number(e.target.value) > 0 ? Math.round(Number(e.target.value) * 1_000_000) : null)}
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] tabular-nums text-slate-900 focus:outline-none focus-visible:outline-2 focus-visible:outline-orange-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </label>
    </div>
  )
}
