# Paradise Voices

Guest feedback PWA for Hunters Paradise Cottages (HPC) and Hunters Paradise Tuuti (HPT).

## Stack
- Plain HTML / CSS / JS. No build step and no npm: there is no `package.json`, so `npm run dev` / `npm run build` do not apply.
- Supabase (Postgres + RLS + RPC functions) for the backend.
- Four browser libraries loaded from a CDN: `supabase-js` (both pages), `chart.js` and `qrcodejs` (dashboard only), plus Google Fonts.
- Deployed as a static site on Vercel.

## Project structure
```
index.html                       Staff / guest app shell
dashboard.html                   Management dashboard shell
manifest.json, service-worker.js PWA install + offline cache (network-first)
css/styles.css                   All styling, including the print styles for reports and QR sheets
js/supabase-client.js            Supabase connection
js/app.js                        PIN login, room choice, guest feedback wizard
js/occasions.js, css/occasions.css  Decorations on special days (calendar at the top; preview with ?theme=christmas)
js/guest-mode.js                 QR guest mode (?b=HPC&room=K5), no PIN
js/loyalty-reception.js          Loyalty desk for reception (find, enrol, award, redeem)
js/voucher-reception.js          Gift voucher desk for reception: scan or type the code, take an amount off
js/paper-entry.js                One-page paper form entry for reception (temporary)
js/dashboard.js                  Analytics, staff settings, downloadable report
js/dashboard-feedback.js         "Feedback" page: filters, resolve / reopen, CSV
js/dashboard-qr.js               QR code sheet (A6, four per A4)
js/dashboard-vouchers.js         Gift vouchers: issue one and send the link on WhatsApp; list, totals, cancel, CSV
voucher.html, js/voucher.js      The guest's gift voucher page (voucher.html?v=<secret>), Share and Save
css/voucher.css                  Styling for the voucher page
js/dashboard-compare.js          Analytics "Compare" tab and comparison lines
js/dashboard-trends.js           Trend charts: day/week/month, previous period, per branch
js/dashboard-charts.js           Branch/room bars, NPS donut, spread of stars, NPS drivers, channels
js/dashboard-tips.js             Hover cards on charts, cards and rows (what each card says is in TIPS)
js/dashboard-themes.js           Comment Themes: keyword groups of comments (keyword lists at the top)
js/dashboard-help.js             "How is this worked out?" explanations (the i buttons)
js/dashboard-nav.js              Management top bar, tabs, refresh, needs-attention count
js/dashboard-loyalty.js          Loyalty settings
js/dashboard-loyalty-overview.js Loyalty overview, corrections, CSV
assets/                          Logo + app icons
sql/schema.sql                   Database schema and later add-on blocks (see the note at its top)
```

## Local preview
Serve the folder with any static server from the project root, for example:

```
python -m http.server 5173
```

then open `http://localhost:5173/index.html` or `/dashboard.html`. Opening the files straight from disk
also works for a quick look, but the service worker and "Add to Home Screen" need HTTPS (Vercel).

## Database changes
Run only the block you need from `sql/schema.sql` in the Supabase SQL Editor. Running the whole file on an
existing project fails at the first `create table`.

## Paper feedback entry (temporary)
1. Run the "Paper feedback entry" block at the end of `sql/schema.sql` in Supabase, then deploy.
2. Management switches it on in Staff Settings. Reception then gets an "Enter Paper Form" button after their PIN.
3. When paper is no longer used, switch it off. Saved paper responses stay in the reports.
