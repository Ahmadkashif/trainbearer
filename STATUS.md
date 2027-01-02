# Status

Trainbearer (folder p31-weddingflow), 2027-01-02. Port 5231, tests 5331.

## Acceptance criteria

The criteria are in `docs/PRODUCT.md`. "Journey" is `tests/e2e/journey.spec.ts`, run at 360 px and 1280 px.

| # | Criterion, in short | Proof |
|---|---|---|
| 1 | A pasted timeline becomes a plan, unread lines are shown | `tests/engine` reading tests; journey "paste a wedding" |
| 2 | A delay in two taps: the minutes, then "Tell vendors" | Journey "paste a wedding" |
| 3 | An item that can't move is never moved without a warning | `tests/engine` |
| 4 | The finish is kept while anything can still be shortened, or the overrun is shown | `tests/engine`; `npm run study` |
| 5 | Each choice shows its cost first, nothing changes until picked | `tests/engine`; journey |
| 6 | Only vendors whose own times changed are told, with old and new time | `tests/engine`; `tests/api/weddings.test.ts`; journey |
| 7 | A vendor's link needs no account, shows only their times, takes an answer | `tests/api/weddings.test.ts`, `tests/api/share.test.ts`; journey |
| 8 | Works without a signal, sent once later | `tests/sync`; journey "with no signal" |
| 9 | Without keys: email or outbox, and the planner's own texting app | `tests/api/weddings.test.ts`; journey |
| 10 | Undo and history | Journey |
| 11 | PDF, spreadsheet and calendar, for everyone or one vendor | `tests/api/weddings.test.ts`; journey downloads all three |
| 12 | Workspaces can't see each other, a canceled link stops at once | `tests/api/isolation.test.ts`, `tests/api/share.test.ts` |
| 13 | Only an owner deletes what was sent or answered, earlier answers stay | `tests/api/kept.test.ts`; journey "invite a colleague" |

## Checks

Tests, type check and build ran on January 2, 2027. The checks of `npm ci`, `docker compose`, Lighthouse and page weight are from January 1, before the sample and the words were changed.

- `npm test`: 148 tests pass (41 of the engine, 107 of the server and its API).
- `npm run test:e2e`: 22 of 22 pass (11 tests at two sizes, axe WCAG 2.1 AA on every page, no sideways scrolling).
- `npm run typecheck` and `npm run build` pass. `npm ci` reports 0 known vulnerabilities.
- `docker compose up`: builds, becomes healthy, opens the home page and the sample, and makes a PDF.
- Lighthouse on the production build: accessibility 100 on all pages. Performance on a phone, on a busy computer: home 89, 92, 99 and 99 in four runs, the other pages 91 to 100. On a laptop: 100 on all pages.
- Home page weight: about 277 KB before pictures, 407 KB with those a phone loads.
- Walked as a new planner on a phone-sized screen, from sign-up to the PDF, with no browser errors. It found two faults, both fixed: a vendor called "Cook and Co" was read as two, and an email that could not be sent looked as if it had been handled. The first has its own test, and the main journey checks the second.

The sample holds three weddings: one coming up with vendors still to confirm, and one past that ran late, with the history they left. On a phone the site's links are behind a Menu button.

## Known limits

- Not used at a real wedding yet. The rules for what may be shortened are ours. A planner should judge them.
- The vendor page asks for news every 30 seconds, and the planner's page every 5. It is not a live connection.
- Use without a signal needs https (or your own computer) and that the wedding was opened on that phone before.
- Real email sending (SMTP), Twilio texts and Stripe payments are written but were not tried against the real services, because we have no keys.
- Answers that were replaced before this list existed are only in the workspace history, not under "Earlier times and answers".
- A photo or scanned PDF of a timeline can't be read. English only.
- One server with one SQLite file. It does not spread over several servers.

## The owner must supply

- A domain, and hosting with https and a disk that is backed up.
- A trademark check on the name "Trainbearer".
- An SMTP account (`SMTP_URL`, `MAIL_FROM`) and an address for the contact page (`CONTACT_EMAIL`).
- Stripe keys and two prices, to take money. Until then the trial has no end.
- Twilio keys and US number registration, only if we are to send texts.
- A lawyer's review of `privacy` and `terms` in `src/app/(site)/` (both are drafts and lack the company's name and address), and of the rules on consent to be texted.
