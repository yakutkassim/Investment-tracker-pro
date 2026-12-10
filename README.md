# Investment Tracker Pro

Offline-first investment tracker (Vite + Capacitor 7). Dark, lime-accent mobile UI.

## Screens
- **Home** – Portfolio Performance bars (1W/1M/3M/1Y), Asset Allocation gauge, Goal Progress, Low Risk
- **Portfolio** – value line chart, Breakdown (Asset/Category/Currency), transactions, holdings list (add/edit/delete)
- **Activity** – all transactions with filters and totals
- **Insights** – rebalance suggestion, market update, alerts, goal, tips (calculated on-device)
- **Profile** – name, main currency, exchange rates, goals, backup/restore, erase data

## Build the APK on GitHub (no Android Studio needed)
1. Push this folder to a GitHub repo (branch `main`).
2. Open **Actions → Build Android APK** (runs on every push, or press *Run workflow*).
3. When it finishes, download **InvestmentTrackerPro-release-apk** from the run's *Artifacts* and install `app-release.apk`.

The workflow builds the web app, runs `npx cap add android` on first run, applies the dark theme, generates icon + splash from `assets/`, syncs, and runs `gradlew assembleRelease`.

## Local
```bash
npm install
npm start                      # browser preview
npm run build && npx cap add android && python3 scripts/patch-android.py
npx cap sync android && npx cap open android
```

## Notes
- Data: SQLite on Android, localStorage in the browser.
- Multi-currency: set rates in Profile (1 EUR = x main currency). Holdings without a rate are left out of totals and flagged.
- Buy/Sell transactions update quantity and average cost (can be switched off per transaction). Deleting a transaction does not reverse the holding.
- Performance charts are built from daily value snapshots saved on this device, so history grows as you use the app.

## Languages
English and Kiswahili (Profile → Settings → Language). Strings live in `src/i18n.js`.

## Protection
- **R8/ProGuard**: release build uses minify + obfuscation + resource shrinking (rules in `scripts/patch-android.py`).
- **JS obfuscation**: `npm run build:secure` obfuscates the web bundle (`scripts/obfuscate.mjs`).
- Text selection/copy/context menu disabled outside input fields; app backups and WebView debugging disabled.
- This raises the effort needed to copy the app; it cannot make code impossible to reverse-engineer.

## Signing (important)
By default CI creates a new keystore on every run, so each build has a different signature and you must uninstall the old app before installing a new one. For a stable key, create one and add GitHub secrets:
```bash
keytool -genkeypair -keystore my.keystore -alias release -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 my.keystore    # paste into secret KEYSTORE_BASE64
```
Secrets: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD` (store and key password, use the same), `KEY_ALIAS` (optional, default `release`).
