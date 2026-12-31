# Status

Trainbearer (folder p31-weddingflow), 2026-12-31. Port 5231, tests 5331.

## Acceptance criteria

The criteria are in `docs/PRODUCT.md`. "Journey" is `tests/e2e/journey.spec.ts`, run at 360 px and 1280 px.

| # | Criterion, in short | Proof |
|---|---|---|
| 1 | A pasted timeline becomes a plan, unread lines are shown | `tests/engine` reading tests; journey "paste a wedding" |
| 2 | A delay in two taps: the minutes, then "Tell suppliers" | Journey "paste a wedding" |
| 3 | An item that can't move is never moved without a warning | `tests/engine` |
| 4 | The finish is kept while anything can still be shortened, or the overrun is shown | `tests/engine`; `npm run study` |
| 5 | Each choice shows its cost first, nothing changes until picked | `tests/engine`; journey |
| 6 | Only suppliers whose own times changed are told, with old and new time | `tests/engine`; `tests/api/weddings.test.ts`; journey |
| 7 | A supplier's link needs no account, shows only their times, takes an answer | `tests/api/weddings.test.ts`, `tests/api/share.test.ts`; journey |
| 8 | Works without a signal, sent once later | `tests/sync`; journey "with no signal" |
| 9 | Without keys: email or outbox, and the planner's own texting app | `tests/api/weddings.test.ts`; journey |
| 10 | Undo and history | Journey |
| 11 | PDF, spreadsheet and calendar, for everyone or one supplier | `tests/api/weddings.test.ts`; journey downloads all three |
| 12 | Workspaces can't see each other, a cancelled link stops at once | `tests/api/isolation.test.ts`, `tests/api/share.test.ts` |

## Checks

All run on 2026-12-31 from a clean copy without `node_modules`, except Lighthouse.

- `npm test`: 41 engine and sync tests and 73 API tests pass (January 1, 2027).
- `npm run test:e2e`: 12 of 12 pass (6 journeys at two sizes, axe WCAG 2.1 AA on every page, no sideways scrolling).
- `npm run typecheck` and `npm run build` pass. `npm ci` reports 0 known vulnerabilities.
- `docker compose up`: builds, becomes healthy, opens the home page and the sample, and makes a PDF.
- Lighthouse on the production build, just before the last two fixes named below: home page on a phone 98 for performance and 100 for accessibility. Home on a laptop, pricing and method: 100 and 100.
- Home page weight: about 285 KB before pictures, 417 KB with those a phone loads.
- Walked as a new planner on a phone-sized screen, from sign-up to the PDF, with no browser errors. It found two faults, both fixed: a supplier called "Cook and Co" was read as two, and an email that could not be sent looked as if it had been handled. The first has its own test, and the main journey checks the second.

The sample holds three weddings: one coming up with suppliers still to confirm, and one past that ran late, with the history they left. On a phone the site's links are behind a Menu button.

## Known limits

- Not used at a real wedding yet. The rules for what may be shortened are ours. A planner should judge them.
- The supplier page asks for news every 30 seconds, and the planner's page every 5. It is not a live connection.
- Use without a signal needs https (or your own computer) and that the wedding was opened on that phone before.
- Real email sending (SMTP), Twilio texts and Stripe payments are written but were not tried against the real services, because we have no keys.
- A photo or scanned PDF of a timeline can't be read. English only.
- One server with one SQLite file. It does not spread over several servers.

## The owner must supply

- A domain, and hosting with https and a disk that is backed up.
- A trademark check on the name "Trainbearer".
- An SMTP account (`SMTP_URL`, `MAIL_FROM`) and an address for the contact page (`CONTACT_EMAIL`).
- Stripe keys and two prices, to take money. Until then the trial has no end.
- Twilio keys and US number registration, only if we are to send texts.
- A lawyer's review of `privacy` and `terms` in `src/app/(site)/` (both are drafts and lack the company's name and address), and of the rules on consent to be texted.
