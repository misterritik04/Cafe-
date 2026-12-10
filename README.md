# CafeOS Live — Cafe Culture

Your Entire Cafe. One Intelligent System.

Multi-file edition (split from the v5 single-file build): phone + PC responsive,
22 modules — POS, Orders, Kitchen Display, Tables, QR Menu, QR Code Generator,
Products, Inventory, Recipe Costing, Suppliers, Purchases, Customers, Loyalty,
Staff, Expenses, Analytics, AI Assistant, Branches, Payments, Subscription,
Settings — plus a password-protected Admin Panel.

## Files

- `index.html` — page structure (links `style.css` and `code.js`)
- `style.css` — all styles (black / glowing-red glass theme)
- `code.js` — all app logic (POS → Orders → Kitchen → Inventory flow,
  dynamic bill UPI QR, menu / table / custom QR, count-up numbers, animations)
- `assets/` — photos (hero + gallery / product images)
- `manifest.json` — PWA manifest

## Run it

Option 1 — open the file directly:

- Double-click `index.html` (or open it in a browser).

Option 2 — serve it (recommended, so the QR library and fonts load reliably):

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
- The QR library and Google Fonts load from a CDN, so an internet connection
  is needed for QR generation and fonts.
