import { UniversalAppsNavBar, UpdateNotice, useLeaveWarning, useReceivedFiles } from '@unisim/sdk'
import AppMenu from './components/Header/AppMenu'
import ProductLogo from './components/Header/ProductLogo'
import CompressApp from './components/compress/CompressApp'
import { ABOUT, REPO_URL } from './lib/aboutApp'
import { CONTAINER } from './lib/layout'
import { hasUnsaved, useCompressStore } from './stores/compressStore'
import { useThemeStore } from './stores/themeStore'
import { useSystemBarsStyle } from './lib/systemBars'
import { KNOWLEDGE_BASE } from './knowledge'
import { PHONE } from './native/shell'
import { CompressPhoneBar, CompressPhoneLayers } from './native/PhoneApp'
import { useT } from './i18n'

export default function App() {
  const t = useT()
  // The RESOLVED theme ('system' already turned into light or dark) — the SDK
  // components below are inline-styled and cannot read the `.dark` class.
  const theme = useThemeStore((s) => s.effective)
  // The native status bar (its strip on Android, and the glyphs) follows it.
  useSystemBarsStyle(theme)
  const running = useCompressStore((s) => s.running)
  // Asked about before the tab closes, and before switching between a personal
  // and a work account, which reloads the page.
  useLeaveWarning(useCompressStore(hasUnsaved))
  const resetSettings = useCompressStore((s) => s.resetSettings)
  // Files another Universal app has sent over, on this device.
  const addFiles = useCompressStore((s) => s.addFiles)
  useReceivedFiles('compress', ({ files }) => addFiles(files))

  return (
    // ⚠️ pt-[env(safe-area-inset-top)] is for the native (Capacitor) build, not
    // the web one. Capacitor runs the app in a FULL-SCREEN WKWebView, and
    // index.html asks for `viewport-fit=cover`, so without this the navbar
    // renders UNDERNEATH the status bar and Dynamic Island, which puts the
    // product name on the clock and the menu out of reach. In a browser the
    // inset is 0, so this is a no-op on web and on desktop. Universal PDF, QR
    // and Images all carry the same line.
    //
    // The phone app (PHONE) has no navbar at all: its bar pads itself under
    // the status bar, and everything the navbar's dropdowns and dialogs held is
    // a page or a bottom sheet (`src/native/`).
    <div className={`flex min-h-screen flex-col bg-slate-100 dark:bg-slate-950 ${PHONE ? '' : 'pt-[env(safe-area-inset-top)]'}`}>
      {PHONE ? <CompressPhoneBar /> : <UniversalAppsNavBar
        // Signed in, the bar says whose it is: "Bradley’s Compressor" ("James’ Compressor",
        // "My Compressor" with no name), and Tune this app gets the account area (James, 2026-11-10 rollout).
        personalTitle={(name) => (name ? t(/s$/i.test(name.trim()) ? 'app.personal_title_s' : 'app.personal_title', { name }) : t('app.personal_title_mine'))}
        // The account box is Tune this app ▸ Your Universal ID (Call me, App name — "Your …" or the
        // product's own name — email, the hub, Sign out), as BlackBook and PDF; no greeting in the bar
        // (James, 2026-10-30: "make this style the global rule"). Under `noAccounts` (main.tsx) nothing
        // changes on screen until Tune's discreet Sign in brings a session; it matches the rest of the suite.
        accountInTune
        product="compress"
        theme={theme}
        productLogo={<ProductLogo />}
        productHomeHref={import.meta.env.BASE_URL}
        actions={<AppMenu />}
        actionsLabel={t('menu.label')}
        // App preferences' Colour scheme row (Follow global / Light / Dark /
        // System) is bound to this store. With the menu's Appearance rows gone,
        // that row is where this app's own light/dark override is chosen.
        themeStore={useThemeStore}
        // No `products` prop: the SDK's own catalogue carries `compress` from
        // 0.87.0, so the navbar reads the product name from there. A local
        // catalogue lived here until then — two catalogues that disagree is how
        // a product ends up with one name in the bar and another in the
        // switcher, so there is deliberately only one now.
        suiteSwitcherIconSrc={`${import.meta.env.BASE_URL}unisim-icon.png`}
        contentClassName={CONTAINER}
        // Actions ▸ Advanced ▸ Knowledge base (SDK 0.163.0): this app's own
        // articles, bundled from ./knowledge so they read offline.
        knowledgeBase={KNOWLEDGE_BASE}
        about={ABOUT}
        // "Reset to defaults" at the foot of Tune this app. Withheld while a
        // batch is running, as the old actions-menu row was disabled then.
        onResetDefaults={running ? undefined : resetSettings}
      />}

      {/* Renders nothing until this tab is genuinely running superseded code.
          See the SDK's useAppUpdate: an autoUpdate PWA hands the new worker
          control but leaves the running page on its old JavaScript. */}
      <div className={`${CONTAINER} pt-4 empty:hidden`}>
        <UpdateNotice />
      </div>

      <main className={PHONE ? 'flex-1 pb-[env(safe-area-inset-bottom)]' : 'flex-1'}>
        <CompressApp />
      </main>

      {/* pb-[env(safe-area-inset-bottom)] keeps the last line of the page off
          the home indicator / gesture bar in the native build; 0 everywhere else. */}
      {/* The website's footer. The phone app's credit is on its About page. */}
      {!PHONE && <footer className="border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900">
        <div className={`${CONTAINER} flex flex-row items-center gap-3 py-4 text-xs text-slate-500 sm:gap-4 dark:text-slate-400`}>
          <span>
            {t.rich('app.footer', {
              link: (
                <a
                  href="https://www.unisim.co.uk"
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-700 underline underline-offset-2 hover:text-orange-700 dark:text-slate-200 dark:hover:text-orange-400"
                >
                  UNI·SIM
                </a>
              ),
            })}
          </span>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={t('app.github_label')}
            title={t('app.github_tip')}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
              <path d="M12 .5C5.65.5.5 5.65.5 12.02c0 5.09 3.29 9.4 7.86 10.92.57.1.78-.25.78-.55 0-.27-.01-1-.02-1.96-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.95.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18.92-.26 1.91-.39 2.89-.39.98 0 1.97.13 2.89.39 2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.18 1.82 1.18 3.08 0 4.42-2.69 5.39-5.26 5.68.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .3.21.66.79.55 4.57-1.52 7.86-5.83 7.86-10.92C23.5 5.65 18.35.5 12 .5z" />
            </svg>
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </div>
      </footer>}

      {PHONE && <CompressPhoneLayers />}
    </div>
  )
}
