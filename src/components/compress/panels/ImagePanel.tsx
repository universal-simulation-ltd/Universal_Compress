import { useState } from 'react'
import { useCompressStore } from '../../../stores/compressStore'
import { levelOptions, type ImageFormat, type MaxEdge } from '../../../lib/types'
import { Blurb, Collapsible, Field, Hint, LevelPicker, Panel, Segmented, Select } from '../PanelParts'
import { useLevelSizes } from '../LevelSizes'
import { useT, type Translator } from '../../../i18n'

const formats = (t: Translator): { value: ImageFormat; label: string }[] => [
  { value: 'keep', label: t('image.automatic') },
  { value: 'webp', label: 'WebP' },
  { value: 'jpeg', label: 'JPEG' },
]

const edges = (t: Translator): { value: MaxEdge; label: string }[] => [
  { value: 'source', label: t('image.keep_size') },
  { value: 3840, label: '3840 px (4K)' },
  { value: 2560, label: '2560 px' },
  { value: 1920, label: '1920 px (Full HD)' },
  { value: 1600, label: '1600 px' },
  { value: 1280, label: '1280 px' },
  { value: 800, label: '800 px' },
]

export default function ImagePanel({ count }: { count: string }) {
  const t = useT()
  const settings = useCompressStore((s) => s.image)
  const running = useCompressStore((s) => s.running)
  // Shown only to somebody who actually has an animation in the queue. The
  // rules below are real and worth stating, and they are also noise on a panel
  // holding four photographs — which is what putting them in the level blurbs,
  // where every image user reads them, would have done.
  const animated = useCompressStore((s) =>
    s.items.some((i) => i.meta?.kind === 'image' && (i.meta.frames ?? 1) > 1),
  )
  const setLevel = useCompressStore((s) => s.setLevel)
  const update = useCompressStore((s) => s.updateImage)

  const FORMATS = formats(t)
  const advanced = [
    FORMATS.find((f) => f.value === settings.format)?.label ?? '',
    t('image.quality_short', { pct: t.pct(Math.round(settings.quality * 100)) }),
    settings.maxEdge === 'source' ? t('image.original_short') : `${settings.maxEdge} px`,
  ].join(' · ')

  // Shut by default — see `Panel`. The estimate for the other two levels is
  // only worth paying for once somebody has opened it.
  const [open, setOpen] = useState(false)
  const { sub, note, summary } = useLevelSizes('image', open)

  return (
    <Panel title={t('kinds.title_images')} count={count} summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
      <Field label={t('options.squeeze')}>
        <LevelPicker
          options={levelOptions(t)}
          value={settings.level}
          disabled={running}
          onChange={(next) => setLevel('image', next)}
          sub={sub}
        />
        <Blurb>{t(`levels.image_${settings.level}`)}</Blurb>
        {animated && (
          <Hint>
            {t('image.animated')}{' '}
            {settings.level === 'maximum' ? t('image.animated_maximum') : t('image.animated_other')}
          </Hint>
        )}
        {note}
      </Field>

      <Collapsible label={t('options.fine_tune')} summary={advanced}>
        <Field label={t('options.download_as')}>
          <Segmented
            options={FORMATS}
            value={settings.format}
            disabled={running}
            onChange={(format) => update({ format })}
          />
          <Hint>
            {t.rich('image.format_hint', { bigger: <em>{t('image.format_hint_bigger')}</em> })}
            {animated && (
              <>
                {' '}
                {t.rich('image.format_animated', { animated: <em>{t('image.format_animated_word')}</em> })}
              </>
            )}
          </Hint>
        </Field>

        <Field label={t('image.quality', { pct: t.pct(Math.round(settings.quality * 100)) })}>
          <input
            type="range"
            min={30}
            max={95}
            step={5}
            value={Math.round(settings.quality * 100)}
            disabled={running}
            onChange={(e) => update({ quality: Number(e.target.value) / 100 })}
            className="w-full accent-orange-600 disabled:opacity-50"
            aria-label={t('image.quality_label')}
          />
          <Hint>
            {t('image.quality_hint')}
            {animated && ` ${t('image.quality_animated')}`}
          </Hint>
        </Field>

        <Field label={t('image.edge')}>
          <Select
            options={edges(t)}
            value={settings.maxEdge}
            disabled={running}
            onChange={(maxEdge) => update({ maxEdge })}
          />
          <Hint>{t('image.edge_hint')}</Hint>
        </Field>
      </Collapsible>
    </Panel>
  )
}
