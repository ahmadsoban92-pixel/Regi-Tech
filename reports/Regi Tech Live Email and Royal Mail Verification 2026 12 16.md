# Regi-Tech live email and Royal Mail verification — 16 December 2026

## Release and changes since the last push

Current local and live release before this fix: `417c4a7`. The following files changed after that push:

- `src/lib/royalMail.ts`: accept England, Scotland, Wales and Northern Ireland as UK address country values when preparing Click & Drop orders. The API payload still uses `GBR`; non-UK countries remain rejected.
- `src/lib/royalMail.test.ts`: add a regression test covering those four country values for both delivery and billing addresses.
- This report records the tests, findings and release limits.

Unrelated pre-existing local changes and untracked files were not included.

## Live checks completed

| Check | Result | Evidence |
| --- | --- | --- |
| Website | Pass | `https://regitech.co.uk` returned HTTP 200; `regitech.service` active. |
| Contact form through public site | Pass | A single `[TEST ONLY]` message with marker `REGITECH-EMAIL-E2E-20261216-183845` returned HTTP 201. Its `contact_alert` outbox row was `sent` in one attempt, and exactly one matching message was found in the `info@regitech.co.uk` inbox via read-only IMAP. |
| SMTP order and dispatch templates to external Gmail | Pass in prior controlled test | Both `[TEST ONLY]` templates reached `sobanahmad125@gmail.com` Inbox after release `417c4a7`. Gmail reported SPF, DKIM and DMARC PASS. This verified template delivery, not a new paid-order trigger in this audit. |
| Email queue and worker | Pass | All 13 current outbox rows were `sent`; no queued/retry rows. `regitech-email-worker.timer` active. |
| Historical paid order `RT-26561027` | Partially verified | Paid, £28.79, Checkout session recorded, one order-confirmation outbox send, Royal Mail import recorded as imported. The original customer email was not independently confirmed in the recipient's inbox and should not be described as delivered. |
| Later paid order `RT-26402203` | Fail, fix prepared | Paid, £19.79, order-confirmation outbox `sent`, but Royal Mail import permanently failed. Its address country is `England`, which the live validator rejected despite the address being in the UK. |
| Royal Mail queue and worker | Action required | One imported row and one failed row (`RT-26402203`); `regitech-royal-mail-import.timer` active. The fix must be deployed and only the failed import retried. No postage service or label was bought in this audit. |
| Admin invitation and password setup | Previously verified | The external test invitation arrived and the user completed password setup. This audit did not send another invitation or reset email. |

## Local verification of the Royal Mail fix

- Focused Royal Mail/email tests: 39 passed.
- Full test suite: 129 passed.
- Typecheck: passed.
- Production build: passed.
- `git diff --check`: passed.

## Release and acceptance still needed

1. Obtain explicit approval for the GitHub push required by `AGENTS.md`, then commit/push only the two Royal Mail files and this report.
2. Deploy that exact commit to the VPS and verify the public site and timers.
3. Retry only `RT-26402203` in Click & Drop and confirm one imported order with no automatic postage/label creation.
4. Verify actual order confirmation receipt on a new genuine paid order with the buyer's cooperation. Confirm dispatch email when staff enter tracking and mark a genuinely shipped order dispatched. No real charge, status change or postage purchase was made for this audit.

No finite test can guarantee all future deliveries. SMTP acceptance and the outbox's `sent` state are weaker evidence than receipt in the target inbox.
