# CafeOS Live — Cafe Culture

Your Entire Cafe. One Intelligent System.

Multi-file edition (split from the v7 single-file build): phone + PC responsive,
22 modules — POS, Orders, Kitchen Display, Tables, QR Menu, QR Code Generator,
Products, Inventory, Recipe Costing, Suppliers, Purchases, Customers, Loyalty,
Staff, Expenses, Analytics, AI Assistant, Branches, Payments, Subscription,
Settings — plus a password-protected Admin Panel.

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

## Run it

Option 1 — open the file directly:

- Double-click `index.html` (or open it in a browser).

Option 2 — serve it (recommended):

```bash
cd cafeos-live-files
python3 -m http.server 8000
```

Then open http://localhost:8000 in the browser.

## Admin Panel

- On the landing page, tap the Admin button and enter the admin password.
- The password can be changed in Settings → Admin Password.
- Security note: this is a static edition. The admin gate is a browser-session
  UI lock — the page stores only a SHA-256 hash for comparison, never a
  plaintext password. Real server-side authentication needs a server-backed
  build.

## Notes

- Static edition: entries live in the browser session only. Refreshing the
  page resets the workspace; data is not saved to a server.
- UPI payments stay "Pending verification" until confirmed in the bank app
  and marked verified in Payments — a QR scan alone never marks a payment
  successful.
- Google Fonts still load from a CDN, so an internet connection is needed
  for fonts. The QR engine itself is offline.
