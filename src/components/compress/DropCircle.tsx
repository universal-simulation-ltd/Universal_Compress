import { DropAnywhere, DropRing, useFileDrop } from '@unisim/sdk'
import DropWatermark from '../Landing/DropWatermark'
import { ACCEPT } from '../../lib/kinds'
import { formatBytes, savingPercent } from '../../lib/layout'
import { useCompressStore, totals, type Item } from '../../stores/compressStore'
import { useT } from '../../i18n'

/**
 * The circle. It is the whole front of the app.
 *
 * One target that takes anything, and one place that answers the only question
 * anyone has: *how much smaller did it get?* So the same ring is, in order:
 *
 *   empty   — a dashed circle saying "drop a file"
 *   loaded  — a solid ring showing what is queued and how big it is
 *   running — the ring fills as the queue runs
 *   done    — the ring is full, and the middle reads "−62%"
 *
 * It never stops accepting a drop, at any of those four stages, because
 * "compress these, and now these as well" is what people actually do.
 */
export default function DropCircle() {
  const t = useT()
  const items = useCompressStore((s) => s.items)
  const running = useCompressStore((s) => s.running)
  const addFiles = useCompressStore((s) => s.addFiles)

  const sums = totals(items)
  const empty = sums.eligible === 0

  // The mechanics — drag depth, the hidden input, click and Enter and Space,
  // resetting the value so the same file can be picked twice — now live in the
  // SDK, shared with Universal Video. What stays here is everything that is
  // actually about compressing: the four states, and what the middle says.
  //
  // `pageWide`: the circle is where to aim, not where you have to land. It also
  // closes a real trap — a file dropped just outside the ring used to be handed
  // to the browser, which navigated away from the page and took a finished
  // batch with it, unsaved.
  const drop = useFileDrop({
    onFiles: addFiles,
    accept: ACCEPT,
    label: empty ? t('drop.label_empty') : t('drop.label_more'),
    pageWide: true,
  })

  // While the run is going the ring tracks it; once everything has finished it
  // stays full, so a completed batch reads as complete rather than snapping back
  // to empty.
  const fill = running ? sums.progress : sums.done > 0 && sums.pending === 0 ? 1 : sums.eligible > 0 ? sums.progress : 0

  return (
    <div className="flex flex-col items-center">
      <div
        {...drop.dropzoneProps}
        className={`relative w-full max-w-[300px] cursor-pointer rounded-full transition-transform focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 ${
          drop.over ? 'scale-[1.02]' : ''
        }`}
      >
        {/* `still` while files are queued but nothing is running: neither the
            idle twinkle ("alive and waiting") nor the busy chase ("working")
            is true then, so the ring says nothing.

            The backdrop is drawn only while the ring is empty — the same rule
            Universal PDF and Universal Images follow. Once there is a queue the
            middle carries live numbers, and a line drawing behind a count that
            changes several times a second is noise under the one thing being
            read.

            ⚠️ `false`, not `undefined`: from SDK 0.104 an omitted `watermark`
            draws the suite's GENERIC one rather than nothing, so leaving it out
            here would put a drawing behind the live figures — exactly the case
            this is switching off. */}
        {/* No theme wiring: since SDK 0.164 the ring (and <DropAnywhere>
            below) follow `<html class="dark">` themselves. */}
        <DropRing
          size="100%"
          over={drop.over}
          motion={empty ? 'idle' : running ? 'busy' : 'still'}
          fill={empty ? 0 : fill}
          watermark={empty ? <DropWatermark /> : false}
        >
          {empty ? <EmptyCentre over={drop.over} /> : <LoadedCentre items={items} running={running} />}
        </DropRing>
      </div>

      <input {...drop.inputProps} className="hidden" />

      {/* From `pageOver`, not `over`: on the ring itself the ring answers. */}
      <DropAnywhere
        show={drop.pageOver}
        title={t('drop.anywhere')}
        hint={empty ? 'PDF · MP4 · MOV · JPEG · PNG · WebP · MP3 · WAV · M4A' : t('drop.adds')}
      />
    </div>
  )
}

function EmptyCentre({ over }: { over: boolean }) {
  const t = useT()
  return (
    <>
      <svg
        viewBox="0 0 24 24"
        className={`mb-1 h-9 w-9 ${over ? 'text-orange-500' : 'text-slate-400'}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Two arrows squeezing inward — the mark of the app, not a download
            arrow. What happens here is compression, not saving. */}
        <path d="M12 3v5" />
        <path d="M9.5 5.5 12 8l2.5-2.5" />
        <path d="M12 21v-5" />
        <path d="M9.5 18.5 12 16l2.5 2.5" />
        <path d="M4 12h16" />
      </svg>
      <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100">{t('drop.here')}</span>
      <span className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
        PDF · MP4 · MOV · JPEG · PNG · WebP · MP3 · WAV · M4A
      </span>
      <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400"><span className="pointer-coarse:hidden">{t('drop.browse')}</span><span className="hidden pointer-coarse:inline">{t('drop.browse_tap')}</span></span>
    </>
  )
}

function LoadedCentre({ items, running }: { items: Item[]; running: boolean }) {
  const t = useT()
  const sums = totals(items)
  const finished = sums.done > 0 && sums.pending === 0 && !running

  if (running) {
    const pct = Math.round(sums.progress * 100)
    return (
      <>
        <span className="text-[34px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-100">{t.pct(pct)}</span>
        <span className="mt-1.5 text-[12px] font-semibold text-slate-600 dark:text-slate-300">{t('drop.compressing')}</span>
        <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          {t('drop.done_of', { done: t.num(sums.done), total: t.num(sums.eligible) })}
        </span>
      </>
    )
  }

  if (finished) {
    const saved = savingPercent(sums.bytesInDone, sums.bytesOutDone)
    // A batch that got no smaller says so. Rounding a 0.4% saving up to a
    // triumphant number is exactly the kind of thing that makes a tool feel like
    // it is selling you something.
    const grew = saved <= 0
    return (
      <>
        <span
          className={`text-[38px] font-bold leading-none tabular-nums ${grew ? 'text-slate-500 dark:text-slate-400' : 'text-[#2F9E57] dark:text-emerald-400'}`}
        >
          {grew ? t.pct(0) : `−${t.pct(saved)}`}
        </span>
        <span className="mt-1.5 text-[12px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
          {formatBytes(t, sums.bytesInDone)} → {formatBytes(t, sums.bytesOutDone)}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {grew ? t('drop.smallest') : t.plural('drop.compressed', sums.done)}
        </span>
      </>
    )
  }

  // Some done, some not: the ring's fill is the part that is done, so the
  // number in it counts the same thing. It used to say "3 files ready" over a
  // part-full ring when one of the three had failed.
  if (sums.done > 0) {
    return (
      <>
        <span className="text-[30px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-100">{t.num(sums.done)}</span>
        <span className="mt-1 text-[12px] font-semibold text-slate-600 dark:text-slate-300">
          {t('drop.done_of', { done: t.num(sums.done), total: t.num(sums.eligible) })}
        </span>
        {sums.failed > 0 && (
          <span className="mt-1 text-[11px] text-red-700 dark:text-red-400">{t.plural('list.say_failed', sums.failed)}</span>
        )}
      </>
    )
  }

  return (
    <>
      <span className="text-[30px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-100">
        {t.num(sums.eligible)}
      </span>
      <span className="mt-1 text-[12px] font-semibold text-slate-600 dark:text-slate-300">
        {t.plural('drop.ready', sums.eligible)}
      </span>
      <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{formatBytes(t, sums.bytesIn)}</span>
      <span className="mt-1.5 text-[10.5px] text-slate-500 dark:text-slate-400">{t('drop.more')}</span>
    </>
  )
}
