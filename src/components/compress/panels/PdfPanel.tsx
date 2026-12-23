import { useState } from 'react'
import { useCompressStore } from '../../../stores/compressStore'
import { levelOptions } from '../../../lib/types'
import { Blurb, Field, LevelPicker, Panel } from '../PanelParts'
import { useLevelSizes } from '../LevelSizes'
import { useT } from '../../../i18n'

export default function PdfPanel({ count }: { count: string }) {
  const t = useT()
  const level = useCompressStore((s) => s.pdf.level)
  const running = useCompressStore((s) => s.running)
  const setLevel = useCompressStore((s) => s.setLevel)

  // Shut by default — see `Panel`. The estimate for the other two levels is
  // only worth paying for once somebody has opened it.
  const [open, setOpen] = useState(false)
  const { sub, note, summary } = useLevelSizes('pdf', open)

  return (
    <Panel title="PDF" count={count} summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
      <Field label={t('options.squeeze')}>
        <LevelPicker
          options={levelOptions(t)}
          value={level}
          disabled={running}
          onChange={(next) => setLevel('pdf', next)}
          sub={sub}
        />
        <Blurb>{t(`levels.pdf_${level}`)}</Blurb>
        {note}
      </Field>

      {/* No Fine-tune section here, and that is deliberate. A PDF has exactly one
          real decision — keep the text layer or turn the pages into pictures —
          and the three buttons above already are that decision. Exposing render
          DPI and JPEG quality as separate dials would offer two numbers whose
          effect nobody can predict without trying it, which is what the three
          presets exist to spare people. */}
      {level !== 'light' && (
        <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-amber-800 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-1 dark:ring-amber-900/60">
          {t.rich('pdf.text_lost', { light: <strong>{t('levels.light')}</strong> })}
        </p>
      )}
    </Panel>
  )
}
