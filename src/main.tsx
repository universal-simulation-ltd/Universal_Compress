// Practice mode (SDK 0.274.0+): must run before anything reads storage.
import '@unisim/sdk/practice-boot'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { UniversalProvider, installBoxStyles, installButtonStyles, installTabStyles } from '@unisim/sdk'
import { Capacitor } from '@capacitor/core'
import App from './App'
import { PHONE } from './native/shell'
import { I18nRoot } from './i18n'
import { useCompressStore } from './stores/compressStore'
import { installAndroidBack } from './native/androidBack'
import './index.css'

installAndroidBack()

// The suite's key buttons and tray tabs, used as class strings (SDK 0.216,
// BRANDING.md → Buttons, Tabs).
installButtonStyles()
installTabStyles()
// The suite's box marks (BRANDING.md → Boxes), also as class strings
// (u-box u-box--orbit / --key / --frame): the sheet goes in once.
installBoxStyles()

if (import.meta.env.DEV) {
  ;(window as unknown as { __stores: unknown }).__stores = { compress: useCompressStore }
}

// Universal Compress never sends a byte of anyone's file anywhere. We still
// mount <UniversalProvider> so the shared navbar works, with the suite-wide
// language choice.
//
// The fallback is the REAL public suite project (publishable anon key — safe to
// ship; RLS is the security boundary). Env vars override.
//
// ⚠️ 'compress' AND THE product_code ENUM — read before changing `product`.
//
// `useUsageTracker()` inserts into usage_events with `product: config.product`,
// and product_code is a Postgres ENUM. A value the enum doesn't have makes every
// insert FAIL — silently, and only for SIGNED-IN visitors, so a no-signup app
// looks perfectly healthy in exactly the state most people use it in. Universal
// Converter and Universal USB both shipped that way and lost every usage event
// from launch until migration 0107 caught it, months later.
//
// DONE 2026-08-06, both halves:
//
//   1. Migration `0114_product_code_compress.sql` is APPLIED to prod.
//   2. 'compress' is in `ProductCode` (packages/sdk/src/types.ts), in
//      `SuiteProductId` + the catalogue (SuiteSwitcher.tsx) and in
//      `UNIVERSAL_APP_PRODUCTS` (provider.tsx) — shipped in @unisim/sdk 0.87.0.
//
// So `product: 'compress'` below type-checks **because the union really contains
// it**, not because a cast talked the compiler out of an objection. Never write
// `as ProductCode` here: that cast is exactly what let the Converter/USB bug
// survive to production. If the type ever fights you, it is telling you the enum
// is missing a value — go and add it.
// No accounts, and no user count from the phone app (privacy audit
// 2026-10-12). `noAccounts: true` drops the navbar's profile icon and account
// rows, and <UsageTracker /> is gone. Since SDK 0.211.0 it no longer keeps
// people signed out: a suite session the browser already holds is read and
// followed (their Global Tuning comes with them), and on the website Tune this app offers a
// discreet Sign in. The SDK user count was retired in 0.187.0;
// its anonymous daily open count is already off under `noAccounts`, and
// `openCount` keeps it off in the iOS and Android builds whatever happens to
// `noAccounts`. Signed out they send nothing; with a suite session another app
// made, the SDK keeps Tune this app's choices with the account (TuneSync), which
// is what ios/App/App/PrivacyInfo.xcprivacy and store-assets/data-safety.json
// declare (User ID + other data, 2026-11-21). Change all of them together, and
// PRIVACY.md + the "files stay on your device" article with them.
const universalConfig = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || 'https://rygfxgalojojppxmhddo.supabase.co',
  supabaseAnonKey:
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5Z2Z4Z2Fsb2pvanBweG1oZGRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTY4MjUsImV4cCI6MjA5NDMzMjgyNX0.hLy_vt9vY_rdPKF3nL32yAuMCD604E3CH5VM7D7CaNE',
  product: 'compress' as const,
  noAccounts: true,
  // The phone builds recognise a suite session silently and show NOTHING about
  // accounts (James, 2026-11-21): no Sign in, no Your Universal ID, so App
  // Review has no account to expect a Delete my account for. The website keeps
  // Tune's discreet Sign in. `PHONE` is the native shell (src/native/shell.ts).
  signInInTune: !PHONE,
  openCount: !Capacitor.isNativePlatform(),
  cookieDomain: import.meta.env.PROD ? '.unisim.co.uk' : undefined,
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UniversalProvider config={universalConfig}>
      <I18nRoot>
        <App />
      </I18nRoot>
    </UniversalProvider>
  </React.StrictMode>,
)
