# Investment Tracker Pro

Offline-first investment tracker (Vite + Capacitor 7). Dark, lime-accent mobile UI.

## Screens
- **Home** – Portfolio Performance bars (1W/1M/3M/1Y), Asset Allocation gauge, Goal Progress, Low Risk
- **Portfolio** – value line chart, Breakdown (Asset/Category/Currency), transactions, holdings list (add/edit/delete)
- **Activity** – all transactions with filters and totals
- **Financial Summary** – realized/unrealized P&L, dividends, fees and net cash flow by currency, converted using saved exchange rates
- **Insights** – rebalance suggestion, market update, alerts, goal, tips (calculated on-device)
- **Watchlist** – manually track assets, current prices and target-price alerts (offline; no live market feed)
- **Investment Calendar** – record dividend dates, reviews, maturities and reminders
- **Analytics** – category concentration indicator and financial performance breakdown
- **Reports** – download a full PDF report (summary, holdings, transactions) or export CSV for Excel / Sheets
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

## Financial Engine notes
- Realized profit is calculated from recorded Buy/Sell transactions using moving weighted-average cost, grouped by holding and currency.
- Unrealized profit uses each holding's current quantity, average buy price and current price.
- Dividends and fees are kept separate; net investment profit = realized + unrealized + dividends - fees.
- Net cash flow = deposits + sale proceeds + dividends - purchases - withdrawals - fees. It is a movement total, not a live bank/cash balance because the app does not yet track an opening cash balance.
- Older sales without matching recorded purchases are flagged; their realized profit is only calculated for the matched quantity. Existing manually entered holdings remain the source for current unrealized P&L.
- Run calculation checks with `npm run test:finance`. Run the PDF writer checks with `npm run test:pdf`.

## Extended tools (offline)
- Watchlist and calendar items are stored in the same encrypted/local app state and included in JSON backups.
- Watchlist prices are user-entered. The app does not fetch live prices or send push notifications.
- The concentration score is a simple category-weight concentration indicator (sum of squared category shares), not a forecast or complete risk model.
- Reports export PDF and CSV. The PDF is written on the device by `src/pdf.js` (no library, no network); it uses the built-in Helvetica font, so non-Latin characters in names print as `?`. XLSX generation and automatic recurring-transaction execution are not included in this build.
- Calendar entries are reminders only; they do not automatically create transactions.

## Languages
English and Kiswahili (Profile → Settings → Language). Strings live in `src/i18n.js`.

## Protection (what is implemented)
| Protection | How |
|---|---|
| R8 / ProGuard | minify + obfuscation + resource shrinking (`scripts/patch-android.py`) |
| APK signature verification | app compares its signing certificate SHA-256 with the one sealed at build time (`SecurityGuard.java`) |
| Tampering / repackaging / integrity | signature + SHA-256 of every packaged web file + package-name check; mismatch closes the app (`scripts/seal-android.py`) |
| Secure storage + Keystore | whole database payload encrypted with AES-256-GCM, key non-exportable in Android Keystore (StrongBox if present) (`Vault.java`) |
| Backup protection | Android auto-backup / device-transfer disabled; exported backups can be password-encrypted (PBKDF2 250k + AES-GCM) |
| Secure WebView | file access off, debugging off, no cleartext/mixed content, Content-Security-Policy, all imported data validated |
| JS injection | CSP blocks remote/eval scripts, HTML escaping, backup/storage sanitising |
| RASP | checks at start, on resume, and every ~10 s (debugger, TracerPid, Frida/Xposed/Substrate, Frida port) |
| Root / emulator / clone / installer | `SecurityGuard.java`; each can block or only warn: edit the BLOCK_ON_* flags inside `scripts/patch-android.py` |
| Anti-reverse engineering | R8, obfuscated JS bundle, XOR-encoded integrity constants, no source maps |

**Limits:** these checks run on the user's phone, so a determined attacker with a rooted device and time can still bypass them. They stop casual copying, repackaging, and most automated tools. Not included: Google Play Integrity API (needs Play Services + a Google Cloud project) and native C/C++ anti-debugging.
**Debug builds** are blocked by design (debuggable flag). Use the release build.

## Signing and updates (important)
Android installs a new APK over the old one (keeping the data) only when both are signed with the same key and the new one has a higher version number. The workflow takes care of both:
- **Signing key.** The first build creates a key and saves it in the repository as `signing/release.keystore`; every later build reuses it. **Never delete the `signing` folder** and keep a copy of that file somewhere safe: if it is lost, the next APK cannot update the installed app.
- **Version number.** Each build gets a higher `versionCode` automatically (minutes since 2020). `versionName` comes from `CURRENT_APP_VERSION` in `src/config.js`.
- If the first build fails at "Prepare signing key", open the repository's *Settings → Actions → General → Workflow permissions*, choose **Read and write permissions**, and run the build again.
- APKs built before this change were signed with a throw-away key. Export a backup in the app (Profile → Backup & restore), uninstall that old app once, install the new APK and restore the backup. From then on updates install over the app.
- If the repository is public, keep the key out of it: use the GitHub secrets `KEYSTORE_BASE64` (output of `base64 -w0 my.keystore`), `KEYSTORE_PASSWORD` and optionally `KEY_ALIAS` instead. When `KEYSTORE_BASE64` is set, it is used and nothing is saved in the repository.

## Developer configuration (`src/config.js`)
Edit this one file to change the app version, WhatsApp number, payment details and reminder timing:
`CURRENT_APP_VERSION`, `LAST_UPDATE_DATE`, `DEVELOPER_WHATSAPP`, `PAYMENT_NUMBER`, `PAYMENT_ACCOUNT_NAME`, `REMINDER_DAYS` (30), `REMIND_LATER_DAYS` (3).
- The monthly reminder is a reminder to contact the developer; it never claims a new version exists and never blocks the app.
- It is stored in `localStorage` (`itp_update_v1`). When `CURRENT_APP_VERSION` changes, the 30-day countdown restarts.
- To test: set `TEST_INSTALL_DATE: '2026-10-01'` (any old date), build, open the app. Set it back to `''` for production.

## Privacy Policy
- In the app: Profile → Settings → Privacy Policy (English + Kiswahili). Text lives in `src/privacy.js`.
- Public web page (for Google Play / sharing): `public/privacy-policy.html`. Regenerate after editing the text with `node scripts/gen-privacy.mjs`, and update `PRIVACY_UPDATED`.
- If the app's behaviour changes (analytics, accounts, network features), update the policy before releasing.

## v1.1.0 (review release)
Fixed: Reports page crashed; CSV exports did nothing inside the Android app (now saved + shared like backups, with spreadsheet-formula protection);
realized profit ignored sales of opening positions and same-day ordering was random (sales now store their average cost); overlapping
financial-summary layout; keyboard hid fields in watchlist/calendar pop-ups; erase-all reset the main currency.
Added (all offline, no API): Update prices (bulk manual price entry), watchlist price edit + alert direction (at/below or at/above) with alerts in Insights,
monthly-recurring calendar events with overdue/upcoming badges and a Home reminder card, best/weakest performers in Analytics, PIN app lock
(PBKDF2 hash, lock on start and after `AUTO_LOCK_SECONDS` in background, wrong-PIN delays, erase-all fallback). Backups never contain the PIN.
Tests: `npm run test:finance`.
