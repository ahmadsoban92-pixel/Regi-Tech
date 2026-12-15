# Regi-Tech Click & Drop payload fix — 15 December 2026

## Live incident outcome

- Paid order `RT-26561027` is now imported exactly once into the client Click & Drop account as external order `4163`. The client Supabase import row is `imported`.
- The successful request supplied the buyer's billing address and reconciled the discounted merchandise amount with the paid total. It omitted service, postage, and label instructions.
- A read-only Click & Drop lookup found one matching order, no tracking number, no printed label, no manifest, and no service or postage fields in the order response.
- Automatic imports are temporarily paused in the live environment and the timer is stopped while this code fix awaits approval. New paid orders will remain queued. The public app is healthy.

## Cause

Royal Mail's live create response rejected the earlier payload with four billing-address validation errors. The order also had a £3.20 discount, so the undiscounted £31.99 subtotal did not reconcile with the £28.79 paid total. A guarded one-order request with the actual billing address and £28.79 merchandise amount succeeded. No postage was bought.

## Changes since the last pushed commit (`e80a5ac`)

1. `src/lib/royalMail.ts`: include the actual billing address in the Click & Drop request, falling back to the delivery address for older callers. Reconcile the discounted merchandise subtotal with the paid total and reject inconsistent amounts. The legacy booking builder uses the same corrected order details.
2. `src/services/royalMailImport.service.ts`: load the stored billing address and discount for queued paid orders, and classify invalid billing addresses or irreconcilable totals as permanent order-data errors.
3. `src/lib/royalMail.test.ts` and `src/services/royalMailImport.service.test.ts`: verify billing fields, discounted totals, distinct billing and delivery addresses, invalid totals, and absence of postage and label fields.

The existing unrelated local `package.json`, `tsconfig.json`, worktrees, and untracked files are excluded.

## Verification and rollout

- 128 tests passed across 26 files.
- TypeScript typecheck and production build passed.
- `git diff --check` passed.
- No database migration or new secret is required.
- After the additional GitHub push and VPS deployment, restore `ROYAL_MAIL_AUTO_IMPORT_ENABLED=true`, restart the public app, and restart the existing Royal Mail timer. Verify the single existing import remains `imported`, and monitor the next paid order before declaring automatic imports fully accepted.
