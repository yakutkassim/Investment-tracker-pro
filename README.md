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
3. When it finishes, download **InvestmentTrackerPro-debug-apk** from the run's *Artifacts* and install `app-debug.apk`.

The workflow builds the web app, runs `npx cap add android` on first run, applies the dark theme, generates icon + splash from `assets/`, syncs, and runs `gradlew assembleDebug`.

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
