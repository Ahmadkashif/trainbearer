# Trainbearer

Re-plans a wedding day when something runs late, and gives every supplier their own new times. For independent wedding planners and day-of coordinators. (Folder and package name: weddingflow.)

![The day screen on a phone](docs/screenshots/day-phone.png)

## What it does

1. Paste a timeline and a supplier list, or open an Excel, Word, CSV or text file. Lines that can't be read are shown.
2. It suggests what waits for what, what can't move and what can be shortened. You correct it.
3. Every supplier gets a link to their own times. No account. They answer "OK" or "I can't make this".
4. On the day, tap how late it is, look at the choices and their costs, and tap "Tell 5 suppliers". Only suppliers whose own times changed are told.
5. It works without a signal once the page was opened on that phone. Changes and emails wait, and go out once each.
6. Undo, history, and run sheets as PDF, spreadsheet, calendar file or print.
7. Once times were sent, only an owner can delete that supplier or the wedding. Earlier times and answers stay in a list.

## Run it

Node 24 or newer.

```sh
npm install
npm run build && npm start     # http://127.0.0.1:5231
npm run seed                   # optional: an account with a sample wedding, prints the password
```

Or `docker compose up --build`. "Try it with sample data" on the home page needs no account.

Settings are in `.env.example`. All are optional on your own computer. Without `SMTP_URL`, emails are kept: `npm run outbox`. In production set `APP_URL` with https. Browsers only keep pages for use without a signal on https or on your own computer.

## Tests

```sh
npm test                               # engine, sync and API tests
npx playwright install chromium        # once, or set PW_CHANNEL=chrome
npm run test:e2e                       # whole journeys at 360 px and 1280 px, with axe
npm run typecheck
```

## What we measured

`npm run study` makes five sample timelines, published online, late in 156 ways (10 to 45 minutes).

| Way | Days that ran past the venue's closing time | Suppliers to tell, all cases |
|---|---|---|
| Move everything after it | 92 of 156 | 828 |
| Use free time, shorten nothing | 15 of 156 | 517 |
| Trainbearer's first choice | 0 of 156 | 493 |

Most of the gain comes from using free time, which a careful planner does too. Trainbearer cut 295 planned minutes to save the last 15 days. The samples are tidy, and our own rules decided what waits for what and what may be shortened. It has not been measured at a real wedding. The slowest plan took under 10 ms on our machine.

## How it is built

- `src/engine/`: reading, planning, messages and checks. No framework, runs in the browser.
- `src/sync/`: changes made without a signal, and what happens when two people change the plan.
- `src/client/`: the screens. `public/sw.js` keeps the page for use without a signal.
- `src/product/`: weddings, suppliers, messages, files. `src/server/` is the shared base: accounts, workspaces, plans, share links.
- One Node process and one SQLite file.

`npm run backup` copies the database, files and secret into one folder, also while the app runs. To restore, stop the app and put them back in `DATA_DIR`. Keep the secret: supplier links are worked out from it.

`npm run pictures` takes the pictures again from a running server.

More: `docs/PRODUCT.md`, `docs/MARKET.md`, `brand/BRAND.md`, `STATUS.md`, `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
