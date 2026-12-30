import { SendToApp, ValueChip, buttonClass } from '@unisim/sdk'
import { formatBytes, savingPercent } from '../../lib/layout'
import { kindLabel } from '../../lib/kinds'
import { useCompressStore, kindsPresent, totals } from '../../stores/compressStore'
import { useT } from '../../i18n'
import PdfPanel from './panels/PdfPanel'
import VideoPanel from './panels/VideoPanel'
import ImagePanel from './panels/ImagePanel'
import AudioPanel from './panels/AudioPanel'
import FitCard from './FitCard'
import { PHONE } from '../../native/shell'

/**
 * The column that adapts.
 *
 * There are no tabs and no format switcher, because the file already answered
 * that question. Drop a PDF and this column is a PDF panel; drop a PDF and four
 * photos and it is two panels, each governing its own half of the queue. Nothing
 * is on screen that has nothing to act on.
 */
export default function OptionsColumn() {
  const t = useT()
  const items = useCompressStore((s) => s.items)
  const kinds = kindsPresent(items)

  // Reachable only when everything dropped is a file this app can't open: the
  // queue being empty is the landing page's state now, not this screen's.
  if (kinds.length === 0) return <NothingUsableCard />

  return (
    <div className="flex flex-col gap-4">
      <FitCard />

      {kinds.map((kind) => {
        const count = kindLabel(t, kind, items.filter((i) => i.kind === kind).length)
        switch (kind) {
          case 'video':
            return <VideoPanel key={kind} count={count} />
          case 'pdf':
            return <PdfPanel key={kind} count={count} />
          case 'image':
            return <ImagePanel key={kind} count={count} />
          case 'audio':
            return <AudioPanel key={kind} count={count} />
        }
      })}

    </div>
  )
}

/**
 * What sits in the column when a drop landed but none of it can be compressed.
 *
 * It used to double as the before-anything-is-dropped state, saying "the
 * options appear here" — but an empty queue is the landing page now (see
 * `../Landing/LandingPage.tsx`), so this card has one job and can say the one
 * true thing rather than picking between two.
 *
 * It still lists the four engines, which is the answer to the question the
 * person reading it has just been handed: not "will it take my file?" but
 * "what WOULD it have taken?".
 */
function NothingUsableCard() {
  const t = useT()
  return (
    // An empty state: nothing in frame (BRANDING.md → Boxes, D · empty), all
    // four corners muted and no outline.
    <div className="u-box u-box--frame u-box--empty rounded-lg p-0 text-left">
      <div className="px-4 pt-4">
        <span className="text-[12.5px] font-bold text-slate-900 dark:text-slate-100">{t('options.nothing_title')}</span>
      </div>
      <div className="flex flex-col gap-3 px-4 pb-4 pt-2">
        <p className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
          {t('options.nothing_body')}
        </p>
        {/* One label column for all four, as wide as the longest label needs:
            "RESİMLER" is wider than "IMAGES". */}
        <ul className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-2">
          <Capability
            label="PDF"
            body={t('options.takes_pdf')}
          />
          <Capability
            label={t('kinds.title_video')}
            body={t('options.takes_video')}
          />
          <Capability
            label={t('kinds.title_images')}
            body={t('options.takes_images')}
          />
          <Capability
            label={t('kinds.title_audio')}
            body={t('options.takes_audio')}
          />
        </ul>
      </div>
    </div>
  )
}

function Capability({ label, body }: { label: string; body: string }) {
  return (
    <li className="col-span-2 grid grid-cols-subgrid items-start">
      <span className="mt-0.5 flex h-5 min-w-11 items-center justify-center rounded bg-slate-100 px-0.5 text-[9.5px] font-bold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        {label}
      </span>
      <span className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{body}</span>
    </li>
  )
}

/**
 * Both actions, in one card at the top of the settings column.
 *
 * ⚠️ **Neither of these lives under the circle any more** (owner asks,
 * 2026-08-29, in two steps). First the download moved off the left button,
 * which used to morph between the two; then Compress followed it across, so the
 * right-hand column owns every action and the left-hand one is purely what you
 * dropped (`DropCircle` + `KindStrip`).
 *
 * One card rather than two stacked ones because at most one thing is worth
 * doing next, and it should look like it: whatever that is takes the orange
 * button, and the other becomes a quiet second row. Two gradient buttons on top
 * of each other is the shape of a screen that cannot decide.
 *
 * ⚠️ **It sits at the BOTTOM of the column, and only because the panels shut.**
 * It was at the top for exactly one reason — below `lg` the columns stack as
 * circle, tiles, list, settings, and a card at the foot put the button under
 * four open panels nobody had asked to see. Collapsing them (owner ask,
 * 2026-08-29) turned that scroll into four header rows, so the button can go
 * where it reads best: after the thing it acts on. **If the panels are ever
 * opened by default again, this has to move back up.**
 */
export function ActionCard() {
  const t = useT()
  const items = useCompressStore((s) => s.items)
  const running = useCompressStore((s) => s.running)
  const compressAll = useCompressStore((s) => s.compressAll)
  const cancel = useCompressStore((s) => s.cancel)
  const requeueAll = useCompressStore((s) => s.requeueAll)
  const downloadAll = useCompressStore((s) => s.downloadAll)

  const sums = totals(items)
  if (sums.eligible === 0) return null

  // ⚠️ `sums.done === sums.eligible`, NOT `sums.pending === 0`. `pending` counts what is
  // QUEUED — the file currently being compressed is in neither count — so
  // halfway through a two-file run `pending === 0 && done > 0` is true, and a
  // card keyed on it announced "Ready to download" over a run still going.
  const allDone = sums.done === sums.eligible && sums.done > 0
  const forPdf = items.filter((i) => i.result && (i.result.blob.type === 'application/pdf' || /^image\/(jpeg|png|webp)$/.test(i.result.blob.type)))
  const saved = savingPercent(sums.bytesInDone, sums.bytesOutDone)

  const compressLabel = allDone
      ? t('action.again')
      // Once a run is over, what is left may be only files that failed.
      : t.plural(sums.failed > 0 && sums.failed === sums.pending ? 'action.retry' : 'action.compress', sums.pending)

  const downloadLabel =
    sums.done === 1 ? t('action.download') : t('action.download_zip', { count: t.num(sums.done) })

  // The suite's key buttons (SDK 0.216, BRANDING.md → Buttons).
  const primary = `${buttonClass('primary')} w-full`
  const secondary = `${buttonClass('soft')} w-full`

  return (
    <div
      className={`rounded-xl border ${
        sums.done > 0 ? 'border-orange-200 bg-orange-50/60 dark:border-orange-900/70 dark:bg-orange-950/30' : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div
        className={`flex items-center gap-2.5 border-b px-4 py-3 ${
          sums.done > 0 ? 'border-orange-200/70 dark:border-orange-900/60' : 'border-slate-200 dark:border-slate-800'
        }`}
      >
        <span className="text-[12.5px] font-bold text-slate-900 dark:text-slate-100">
          {sums.done === 0
            ? t('action.ready')
            : allDone
              ? t('action.ready_download')
              : t.plural('action.so_far', sums.done)}
        </span>
        <span className="ml-auto font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
          {/* The before/after pair used to live here, in 11px grey, and the
              number people actually came for — what the file is NOW — was the
              smaller half of it. It has its own block below; this is back to
              being a count. */}
          {sums.done > 0
            ? t.plural('list.files', sums.done)
            : formatBytes(t, sums.bytesIn)}
        </span>
      </div>

      <div className="flex flex-col gap-2 p-4">
        {/* Whichever is the thing to do next gets the orange. Once anything has
            finished that is the download — the compressing is behind you and
            the file is the reason you came. */}
        {/* The answer, in the size it deserves.
            "How big is it now?" is the one question this card exists to
            answer, and it was a fragment of an 11px mono line in the header
            (owner ask, 2026-08-29). The new size leads; what it WAS and what
            that saved are the supporting line under it, because they only mean
            anything relative to it. */}
        {sums.done > 0 && (
          // The result: a record carrying a value, so the suite's Key box
          // (BRANDING.md → Boxes, C), its tab saying what the figure is. The
          // tab stays neutral; the saving's own chip carries the green.
          <div className="u-box u-box--key mt-2 bg-white/70 px-3 pb-2.5 pt-5 dark:bg-slate-900/70">
            <span className="u-box__key">{allDone ? t('action.key_new') : t('action.key_so_far')}</span>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[26px] font-bold leading-none tabular-nums text-slate-900 dark:text-slate-100">
                {formatBytes(t, sums.bytesOutDone)}
              </span>
              {saved >= 1 && (
                <ValueChip size="sm" tone="good">
                  −{t.pct(saved)}
                </ValueChip>
              )}
            </div>
            <div className="mt-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {saved >= 1
                ? t.rich('action.was', {
                    size: <span className="tabular-nums line-through decoration-slate-400">{formatBytes(t, sums.bytesInDone)}</span>,
                  })
                : t('action.unchanged')}
            </div>
          </div>
        )}

        {sums.done > 0 ? (
          <>
            <button type="button" disabled={running} onClick={() => void downloadAll()} className={primary}>
              {downloadLabel}
            </button>
            {!running && <button
              type="button"
              onClick={() => (allDone ? requeueAll() : void compressAll())}
              className={secondary}
            >
              {compressLabel}
            </button>}
          </>
        ) : running ? null : (
          <button
            type="button"
            disabled={sums.pending === 0}
            onClick={() => void compressAll()}
            className={primary}
          >
            {compressLabel}
          </button>
        )}

        {/* PDFs and pictures can go straight on to Universal PDF, on this device. */}
        {!running && !PHONE && forPdf.length > 0 && (
          <SendToApp
            to="pdf"
            from="compress"
            files={() => forPdf.map((i) => new File([i.result!.blob], i.result!.name, { type: i.result!.blob.type }))}
          />
        )}

        {running && (
          <button type="button" onClick={cancel} className={secondary}>
            {t('action.cancel')}
          </button>
        )}

        {/* The saving used to be stated here as well; it is in the block
            above now, next to the number it is a saving ON. */}
        <p className="text-center text-[10.5px] text-slate-600 dark:text-slate-400">
          {t('action.straight')}
        </p>
      </div>
    </div>
  )
}
