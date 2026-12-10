# CafeOS Live — Cafe Culture

Your Entire Cafe. One Intelligent System.

Multi-file edition (split from the v7 single-file build): phone + PC responsive,
22 modules — POS, Orders, Kitchen Display, Tables, QR Menu, QR Code Generator,
Products, Inventory, Recipe Costing, Suppliers, Purchases, Customers, Loyalty,
Staff, Expenses, Analytics, AI Assistant, Branches, Payments, Subscription,
Settings. (Admin Panel removed in the v8 upgrade — owner controls live in Settings.)

## What's new in v8

- **Admin Panel removed** — no Admin button, no admin login/password anywhere.
  Owner controls are in Settings → Cafe Owner Details.
- **Settings = owner hub** — owner name, owner phone, cafe name, phone, email,
  address, GSTIN, UPI ID, tax % and service %; saved in the browser
  (localStorage) and shown on the sidebar and on invoices.
- **Day / Night mode** — toggle in the header, sidebar and Settings; saved
  in localStorage. Night = dark (default), Day = light.
- **5 themes in Settings** — Classic (black + glowing red), Movie/Cinema
  (amber/gold), Water/Aqua (blue-teal), Latte (warm cream/brown), Emerald
  (green). Theme + Day/Night combine; saved in localStorage.
- **Premium blurry background** — fixed bokeh blobs behind everything,
  stronger blurred hero backdrop, backdrop-filter glass cards.
- **Moving animation** — slow floating blobs, rising bubbles/steam in the
  hero, animated gradient on the popular plan, smooth marquee (CSS only,
  transform/opacity — performance-friendly).
- **Google login** — Sign in with Google (Firebase Auth, project cafe-9baca)
  in the header, Overview and Settings.
- **Razorpay (Test) in POS** — "Pay with Razorpay (Test)" button; test
  payment only, no real money. Public Test Key ID only — no secret key in
  the page. If the Razorpay script fails to load, POS falls back to
  Cash / UPI / Card with a toast.

## What's new in v7

- **Full CRUD editor** — add a new value (product / item), edit it, and delete
  it, all from inside the app. The editor opens as a glass popup with a
  spring / moving animation.
- **Photo add / change / remove** — every item's photo can be uploaded,
  changed to a different photo, or removed from the same editor popup.
- **Paste-any-link QR** — in the Table QR section and in QR Center, paste any
  link and a QR code is generated for it instantly. Table QRs can also be
  copied as links and regenerated from the pasted link.
- **Offline QR engine embedded** — the QR generator library is bundled inside
  `code.js`. No CDN is needed for QR codes, so the Dynamic UPI QR Generator,
  menu QR, table QR and custom QR all work offline.
- Dynamic bill UPI QR: every bill's amount + order reference + the cafe's
  merchant UPI ID make a real QR that regenerates when the amount changes.
- Count-up numbers, professional animations and glassy effect throughout.

## Files

- `index.html` — page structure (links `style.css` and `code.js`)
- `style.css` — all styles (black / glowing-red glass theme)
- `code.js` — all app logic, including the embedded offline QR engine
  (CRUD editor, photo upload/change/remove, paste-link QR, POS → Orders →
  Kitchen → Inventory flow, dynamic bill UPI QR, menu / table / custom QR,
  count-up numbers, animations)
- `assets/` — photos (hero + gallery / product images)
- `manifest.json` — PWA manifest
- `vercel.json` — Vercel security headers (see Security below)

## Run it

Option 1 — open the file directly:

- Double-click `index.html` (or open it in a browser).

Option 2 — serve it (recommended):

```bash
cd cafeos-live-files
python3 -m http.server 8000
```

Then open http://localhost:8000 in the browser.

## Security

- **No secrets in the frontend.** Firebase web apiKey is a public client
  config (not a secret). Razorpay uses only the public Test Key ID — no
  secret key, private key or service-account key anywhere in these files.
  Never put a Razorpay live key/secret in a web page; live payments need a
  server.
- **No env variables.** A static site has no server env — config that the
  browser needs (Firebase web config, Razorpay Test Key ID) is public by
  design; anything secret must stay server-side.
- **Admin Panel removed.** No admin route/module remains; owner controls are
  in Settings. No password is stored anywhere now — Google login is handled
  by Firebase Auth (sign in shows name/email, sign out available).
- **Auth = Firebase Google login only.** Firebase Authorized domains must
  include the domain the site runs on (bestforcafe.vercel.app, bestforcafe.in).
- **Data scope.** There is no server database. All data lives in the browser
  session (plus localStorage for theme/mode/owner details). Users can only
  see their own browser data — and a refresh resets the workspace.
- **Forms sanitised.** User-entered text (products, customers, tables, owner
  details, cafe name) is rendered through `esc()` / `textContent`; 3 unescaped
  spots found in audit (menu heading, table `<option>`s) were fixed.
- **Rate limiting (client-side).** Double-click / repeated submit is throttled
  (`onceGuard`) on Place Order (3s), Razorpay Test (5s), Google login (5s)
  and Save Settings (2s). This is a UX guard, not server rate limiting —
  a static site has no server to enforce it.
- **No backend API / no CORS config needed.** Only Firebase Auth and the
  Razorpay checkout CDN are called. No custom CORS is required.
- **Security headers** in `vercel.json`: X-Content-Type-Options, X-Frame-Options
  DENY, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy
  (popups allowed, needed for Google sign-in) and a basic CSP allowing
  Firebase, Razorpay checkout, Google Fonts and inline handlers the app
  already uses.
- **Debug off.** No `console.log` / `debugger` / debug flags in the code.
- **Dependencies.** No npm dependencies. CDN libs: Firebase 10.12.2 (compat)
  and Razorpay checkout.js (latest v1). QR engine is bundled offline in
  `code.js`. Admin code was removed as unused.
- **Exposed files.** Repo root holds only index.html, style.css, code.js,
  manifest.json, README.md, vercel.json and assets/. No `.env`, key or
  private files. Note: git history still contains old deleted uploads
  (single HTML, zip, demo data) — normal git behaviour; if the old admin
  hash/UPI ID in that history must disappear entirely, the repo history
  would need a rewrite (ask before doing that).
- **Load test (2026-12-11).** 100 concurrent requests to the live Vercel
  site: 100/100 HTTP 200, median 1.10s, p90 1.84s, max 2.0s, no errors —
  no crash. This tested the currently deployed static site on Vercel
  (same hosting); the new code is the same kind of static files, so
  re-check after deploy. 100 real users in browsers is heavier than 100
  curl requests (JS, fonts, Firebase, Razorpay CDN), so a real-device check
  is still recommended.

## Notes

- Static edition: entries live in the browser session only. Refreshing the
  page resets the workspace; data is not saved to a server.
- UPI payments stay "Pending verification" until confirmed in the bank app
  and marked verified in Payments — a QR scan alone never marks a payment
  successful.
- Google Fonts still load from a CDN, so an internet connection is needed
  for fonts. The QR engine itself is offline.
