# Regi Tech tracking email workflow change report — 18 December 2026

## Starting point

The last pushed commit is `39e0cad` (`Add detailed order receipts and paid-order alerts`). This report covers the proposed tracking email changes since that commit. The pre-existing local edits to `package.json` and `tsconfig.json`, along with unrelated untracked files, are excluded from this release.

For paid order `RT-26402203`, the live database shows Royal Mail tracking `QM 4347 9514 7GB` but fulfilment is still `new`. There is an order confirmation and a paid-order alert in the email outbox, but no dispatch email. The old Admin action saved tracking before rejecting the direct `new` → `dispatched` transition. No customer tracking email was queued.

## Proposed changes

1. Add a separate `tracking_update` email outbox kind. When a paid order gets a nonempty tracking reference, the database queues one customer tracking message for that order. It is deduplicated so saving the same tracking details again does not create another email. The message says tracking is available and may not update until the carrier scans the parcel; it does not claim that the parcel has been dispatched.
2. Keep the existing dispatch confirmation for an actual change to `dispatched`. Allow the Owner to move an order directly from `new` to `dispatched` if carrier and tracking are present. The Admin action writes status and tracking together for this path, so it queues one dispatch email rather than both message types.
3. Schedule email processing when tracking is newly saved. Show a specific confirmation in the Admin action and update the Royal Mail help text to explain when each email is sent.
4. Add the new email kind to the Owner-only Email Delivery view and processor, with tests for the message and pre-dispatch sending.
5. Add migration `20261218000100_tracking_email_on_save.sql` for the outbox constraint, order trigger, and direct fulfilment transition. It does not backfill historic orders or email anyone when applied.

Changed source files: `src/app/admin/actions.ts`, `src/components/admin/AdminEmailDelivery.tsx`, `src/components/admin/AdminOwnerActions.tsx`, `src/components/admin/AdminRoyalMailShipment.tsx`, `src/lib/emailMessages.ts`, `src/lib/emailOutbox.ts`, `src/services/emailOutbox.service.ts`, and the three corresponding test files. The SQL migration above is new.

## Verification

- `pnpm test`: 29 files, 139 tests passed.
- `pnpm typecheck`: passed.
- `pnpm build`: passed with Next.js 16.4.6.
- `git diff --check`: passed.

The database migration and customer delivery have **not** been tested live. The public website and live database remain on the prior release.

## Release sequence and current order

Deploy the new application code before applying the migration, so the email worker recognizes `tracking_update` before the database can queue it. Then apply the migration and verify a private controlled test through the outbox and recipient inbox. After that, queue exactly one tracking update for `RT-26402203`, whose tracking reference was already saved before the new trigger existed, and verify its delivery. Do not mark that order dispatched merely to send tracking. No postage purchase or new payment is needed.

The release requires a GitHub push and live deployment. Per `AGENTS.md`, obtain explicit push approval after sharing this report.
