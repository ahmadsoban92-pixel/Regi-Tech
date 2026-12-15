# Regi-Tech Royal Mail and email incident — 15 December 2026

## Incident reviewed

- Client order `RT-26561027` is paid in the client Supabase project `yqozfpblpvpnitrzzlyf` and remains at fulfilment status `new`.
- The paid-order trigger queued one Click & Drop import. It failed after eight attempts and has no external Click & Drop order ID.
- The order-confirmation outbox record was marked `sent` after one SMTP submission on 13 December. This confirms acceptance by the configured SMTP server, not delivery to `clementleung712@gmail.com`. No bounce was visible in the `info@regitech.co.uk` Roundcube Inbox or Spam during this review. The receiving inbox and Bluehost delivery logs still need checking.
- The label image supplied by the client is a reference for the desired tracking workflow. It has not been matched to this website order.

## Root cause of Click & Drop failure

The live Royal Mail API key returned HTTP 200 for a read-only services request. A read-only lookup for the new order reference returned HTTP 400 with Royal Mail error code `3` and message beginning `Order with provided reference does not exist`. The importer treated only HTTP 404 as an absent order, so it stopped before sending the create-order request. The import worker and feature flag were active.

## Code changes since the last pushed commit (`2363aef`)

1. `src/services/royalMailApi.service.ts`: treat only Royal Mail's specific HTTP 400, code `3`, missing-reference response as an absent order. Continue rejecting other HTTP 400 errors so unexpected responses cannot lead to duplicate imports.
2. `src/services/royalMailApi.service.test.ts`: add one regression test for the observed missing-reference response and one for an unrelated HTTP 400 error.

The pre-existing local `package.json` and `tsconfig.json` modifications and unrelated untracked files are not part of this change.

## Verification

- 126 tests passed across 26 files.
- TypeScript typecheck passed.
- Production build passed on retry. The first build attempt failed inside the local Next.js/webpack hash implementation; no project TypeScript error was reported.
- `git diff --check` passed.
- No Royal Mail create-order, postage, label, or manifest request was made during diagnosis.
- No customer email was resent during diagnosis.

## Release and recovery

The fix is local and **not deployed** as of this report. After an approved GitHub push and a versioned VPS deployment, verify in Click & Drop that `RT-26561027` is absent, then use the Admin **Retry import** action. Confirm it appears exactly once in Click & Drop before Clement buys postage. If Royal Mail rejects the create request, inspect its status and safe validation details before another retry.

Click & Drop does not notify the website when Clement later buys postage or prints a label. He must enter the tracking reference and mark the order dispatched in the Admin order page; that action queues the customer dispatch email. Actual receipt must be checked in the customer's inbox.

For the missing confirmation email, ask Bluehost to trace the SMTP message for order `RT-26561027` sent around **13 December 2026, 13:46 UTC**, including outbound delivery result, any deferral or bounce, and the recipient Gmail response. Do not resend blindly until the original delivery status is known.
