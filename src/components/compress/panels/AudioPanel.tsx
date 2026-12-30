import { useState } from 'react'
import { useCompressStore } from '../../../stores/compressStore'
import { levelOptions, type AudioFormat } from '../../../lib/types'
import { Blurb, Collapsible, Field, Hint, LevelPicker, Panel, Segmented, Toggle } from '../PanelParts'
import { useLevelSizes } from '../LevelSizes'
import { useT } from '../../../i18n'

const FORMATS: { value: AudioFormat; label: string }[] = [
  { value: 'mp3', label: 'MP3' },
  { value: 'm4a', label: 'M4A (AAC)' },
]

const BITRATES: { value: number; label: string }[] = [
  { value: 64, label: '64' },
  { value: 96, label: '96' },
  { value: 128, label: '128' },
  { value: 192, label: '192' },
]

export default function AudioPanel({ count }: { count: string }) {
  const t = useT()
  const settings = useCompressStore((s) => s.audio)
  const running = useCompressStore((s) => s.running)
  const setLevel = useCompressStore((s) => s.setLevel)
  const update = useCompressStore((s) => s.updateAudio)

  const advanced = [
    settings.format === 'mp3' ? 'MP3' : 'M4A',
    t('units.kbps', { n: settings.bitrateKbps }),
    settings.mono ? t('audio.mono') : t('audio.stereo'),
  ].join(' · ')

  // Shut by default — see `Panel`. The estimate for the other two levels is
  // only worth paying for once somebody has opened it.
  const [open, setOpen] = useState(false)
  const { sub, note, summary } = useLevelSizes('audio', open)

  return (
    <Panel title={t('kinds.title_audio')} count={count} summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
      <Field label={t('options.squeeze')}>
        <LevelPicker
          options={levelOptions(t)}
          value={settings.level}
          disabled={running}
          onChange={(next) => setLevel('audio', next)}
          sub={sub}
        />
        <Blurb>{t(`levels.audio_${settings.level}`)}</Blurb>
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
            {t('audio.format_hint')}
          </Hint>
        </Field>

        <Field label={t('audio.bitrate')}>
          <Segmented
            options={BITRATES}
            value={settings.bitrateKbps}
            disabled={running}
            onChange={(bitrateKbps) => update({ bitrateKbps })}
          />
          <Hint>
            {t('audio.bitrate_hint')}
          </Hint>
        </Field>

        <Toggle
          label={t('audio.mix')}
          hint={t('audio.mix_hint')}
          on={settings.mono}
          disabled={running}
          onChange={(mono) => update({ mono })}
        />
      </Collapsible>

      <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t('audio.footnote')}
      </p>
    </Panel>
  )
}
