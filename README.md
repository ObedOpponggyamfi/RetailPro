# RetailPro Ghana 1.0.0

Shop management for Android, working without internet: till, barcode scanning, stock, receipts, mobile money reconciliation and reports.

- `www/` the app itself: `core.js` (database, stock, sales, money), `momo.js` (mobile money ledger, message and statement reading, matching), `labels.js` (barcode labels, Bluetooth printer text), `files.js` (PDF, Excel, receipts), `app.js` (screens)
- `android/` the Android shell. `android/build.sh` makes and signs `RetailPro.apk`
- `web/` and `docs/` the same app for a browser. `python3 web/build.py` rebuilds `docs/`
- `test/` automated checks: `node test/run.mjs`, `node test/web.mjs`, `node test/till.mjs` (run `npm i` in `lib/` first)

**Keep `android/release.jks` and `android/keystore-password.txt` private and safe.** Every update must be signed with this key, or phones will refuse to install it over the old version. Never put them on GitHub.

Money is stored in pesewas. Stock is a ledger of movements, so every change can be traced.
