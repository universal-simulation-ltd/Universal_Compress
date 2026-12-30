import { useEffect, useState } from 'react'
import type { MaxHeight, VideoQuality } from '@unisim/media'
import { videoSupported } from '../../../lib/compress/video'
import { useCompressStore } from '../../../stores/compressStore'
import { levelOptions } from '../../../lib/types'
import { Blurb, Collapsible, Divider, Field, Hint, LevelPicker, Panel, Segmented, Select, Toggle } from '../PanelParts'
import { useLevelSizes } from '../LevelSizes'
import { useT, type Translator } from '../../../i18n'

const heights = (t: Translator): { value: MaxHeight; label: string }[] => [
  { value: 'source', label: t('image.keep_size') },
  { value: 2160, label: '4K (2160p)' },
  { value: 1440, label: '1440p' },
  { value: 1080, label: 'Full HD (1080p)' },
  { value: 720, label: 'HD (720p)' },
  { value: 480, label: '480p' },
]

const qualities = (t: Translator): { value: VideoQuality; label: string }[] => [
  { value: 'small', label: t('video.quality_small') },
  { value: 'balanced', label: t('video.quality_balanced') },
  { value: 'high', label: t('video.quality_best') },
]

const AUDIO_BITRATES: { value: number; label: string }[] = [
  { value: 96, label: '96' },
  { value: 128, label: '128' },
  { value: 192, label: '192' },
  { value: 256, label: '256' },
]

export default function VideoPanel({ count }: { count: string }) {
  const t = useT()
  const settings = useCompressStore((s) => s.video)
  const running = useCompressStore((s) => s.running)
  const setLevel = useCompressStore((s) => s.setLevel)
  const update = useCompressStore((s) => s.updateVideo)

  // H.264 through WebCodecs isn't everywhere, so support is probed rather than
  // assumed — a Firefox visitor is told before they press the button, not after
  // sitting through a run that was never going to work.
  const [supported, setSupported] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    void videoSupported().then((ok) => {
      if (live) setSupported(ok)
    })
    return () => {
      live = false
    }
  }, [])

  const HEIGHTS = heights(t)
  const QUALITIES = qualities(t)
  const advanced: string[] = []
  if (settings.maxHeight !== 'source') {
    advanced.push(HEIGHTS.find((h) => h.value === settings.maxHeight)?.label ?? '')
  }
  advanced.push(QUALITIES.find((q) => q.value === settings.quality)?.label ?? '')
  if (!settings.keepAudio) advanced.push(t('video.silent'))

  // Shut by default — see `Panel`. The estimate for the other two levels is
  // only worth paying for once somebody has opened it.
  const [open, setOpen] = useState(false)
  const { sub, note, summary } = useLevelSizes('video', open)

  return (
    <Panel title={t('kinds.title_video')} count={count} summary={summary} open={open} onToggle={() => setOpen((o) => !o)}>
      <Field label={t('options.squeeze')}>
        <LevelPicker
          options={levelOptions(t)}
          value={settings.level}
          disabled={running}
          onChange={(next) => setLevel('video', next)}
          sub={sub}
        />
        <Blurb>{t(`levels.video_${settings.level}`)}</Blurb>
        {note}
      </Field>

      {supported === false && (
        <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-amber-800 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-1 dark:ring-amber-900/60">
          {t('video.unsupported')}
        </p>
      )}

      <Divider />

      <Collapsible label={t('options.fine_tune')} summary={advanced.filter(Boolean).join(' · ')}>
        <Field label={t('video.resolution')}>
          <Select
            options={HEIGHTS}
            value={settings.maxHeight}
            disabled={running}
            onChange={(maxHeight) => update({ maxHeight })}
          />
          <Hint>
            {t('video.resolution_hint')}
          </Hint>
        </Field>

        <Field label={t('video.quality')}>
          <Segmented
            options={QUALITIES}
            value={settings.quality}
            disabled={running}
            onChange={(quality) => update({ quality })}
          />
          <Hint>
            {t('video.quality_hint')}
          </Hint>
        </Field>

        <Divider />

        <Toggle
          label={t('video.keep_audio')}
          hint={t('video.keep_audio_hint')}
          on={settings.keepAudio}
          disabled={running}
          onChange={(keepAudio) => update({ keepAudio })}
        />

        {settings.keepAudio && (
          <Field label={t('video.audio_bitrate')}>
            <Segmented
              options={AUDIO_BITRATES}
              value={settings.audioBitrateKbps}
              disabled={running}
              onChange={(audioBitrateKbps) => update({ audioBitrateKbps })}
            />
            <Hint>{t('video.audio_bitrate_hint')}</Hint>
          </Field>
        )}
      </Collapsible>

      {/* Trimming is not here on purpose — see the note on VideoCompressSettings. */}
      <p className="text-[10.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t.rich('video.trim', {
          link: (
            <a
              href="https://opensource.unisim.co.uk/video"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-slate-500 underline-offset-2 hover:text-orange-700 hover:underline dark:text-slate-300 dark:hover:text-orange-400"
            >
              Universal Video
            </a>
          ),
        })}
      </p>
    </Panel>
  )
}
