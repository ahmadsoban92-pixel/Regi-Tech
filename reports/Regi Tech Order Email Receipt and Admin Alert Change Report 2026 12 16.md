# Regi Tech order email, receipt, and admin alert change report

Prepared 16 December 2026. Changes below are local and **have not been pushed, deployed, or applied to the client database**. The last pushed commit is `9461267`.

## Production findings

- The client live Stripe account `acct_1Ua00pPV0NQFlG1F` and client Supabase project `yqozfpblpvpnitrzzlyf` show RT-26402203 as the latest paid website order. It was created 15 December 2026 at 20:20 UTC and paid at 20:21 UTC. The buyer confirmation is recorded as sent.
- RT-26402203 was imported into Royal Mail Click & Drop as order `4167` after the earlier import repair. No postage was created by the website. A later purchase claimed for the afternoon of 16 December could not be matched to a new paid order or live Checkout Session in those client accounts. Obtain that transaction's RT reference or Stripe receipt before attributing it to the import worker.
- The Royal Mail import timer was active and firing about every minute when checked on 16 December at 14:25 UTC; recent runs completed without a systemd error. The short running service appearing `inactive (dead)` between timer runs is normal. A paid website order must be recorded in the client database before this worker can import it.
- The existing transactional outbox creates a buyer order confirmation, Contact alert, and dispatch confirmation. It has no paid-order notification for `info@regitech.co.uk`; that omission explains the missing business email.
- The public checkout remains live at the user's request. This work made no real payment, postage booking, or customer email.

## Local changes since `9461267`

| File | Change |
| --- | --- |
| `src/lib/orderReceiptDetails.ts` | Read the order's saved plate configuration and saved price breakdown, including size, borders, logo, flag, slogan, fixings, and special requirements. Do not recalculate historical prices. |
| `src/lib/orderReceiptDetails.test.ts` | Check saved choices and pence amounts render without catalogue repricing. |
| `src/lib/receiptAccess.ts` | Derive and verify an order-specific receipt link token from the saved random checkout token hash. |
| `src/lib/receiptAccess.test.ts` | Check correct, mismatched, and malformed receipt tokens. |
| `src/services/printableReceipt.service.ts` | Return only a paid order with a valid private receipt token. |
| `src/services/printableReceipt.service.test.ts` | Check malformed token, incorrect token, unpaid order, and authorized paid receipt access. |
| `src/app/receipt/[reference]/page.tsx` | Add a private, dynamic, non-indexed, print-friendly branded payment receipt showing the plate preview, saved specification, price lines, discount, and paid total. |
| `src/components/receipt/PrintReceiptButton.tsx` | Add a Print receipt button that opens the browser print dialog and disappears in print. |
| `src/lib/emailMessages.ts` | Add the Regi Tech logo and clear plate specification and saved price breakdown to the buyer confirmation. Add a private receipt link and a separate paid-order alert addressed to `info@regitech.co.uk`. |
| `src/lib/emailMessages.test.ts` | Check totals, plate detail, logo, receipt link, business recipient, and escaped customer input. |
| `src/lib/emailOutbox.ts` and `src/lib/emailOutbox.test.ts` | Register the new `order_alert` outbox kind. |
| `src/services/emailOutbox.service.ts` and `src/services/emailOutbox.service.test.ts` | Load canonical saved order details and prices; render and deliver the new business alert through the existing retrying outbox worker. |
| `src/components/admin/AdminEmailDelivery.tsx` | Name the new alert correctly in Owner email diagnostics. |
| `supabase/migrations/20261216000100_paid_order_admin_alert.sql` | Extend the private outbox kind check and enqueue exactly one business alert when an order first becomes paid. Do not backfill old orders. **Not applied.** |

The existing local `package.json`, `tsconfig.json`, and unrelated untracked files are outside this change and will not be included in its commit.

## Verification

- 137 tests passed across 29 files, including receipt access and outbox behavior.
- Typecheck passed.
- Next.js 16 production build passed and includes dynamic `/receipt/[reference]`.
- `git diff --check` passed; Git printed only local line-ending notices.
- Desktop and 390 px mobile previews of the HTML buyer email were rendered in a browser and reviewed. Logo, detailed items, totals, and receipt button were legible; no horizontal overflow was observed.
- No live email has yet been sent with the new template. Live receipt and new-order alert delivery require the approved rollout and a controlled inbox check.

## Rollout and remaining checks

1. Commit the listed files and this report, push the commit to GitHub `main`, then deploy the same commit to the live VPS. Do not include the unrelated local files.
2. Apply the database migration after the new app code is deployed. It queues alerts only on future transitions to paid. There is no historical customer email backfill.
3. Send or queue **one business alert only** for existing paid order RT-26402203 to check that `info@regitech.co.uk` receives the new format. Do not resend its buyer confirmation. Verify the mailbox receipt and Owner Email Delivery status.
4. Check the private receipt link with a controlled paid-order email and confirm print layout. A formal VAT invoice needs separate company invoicing details and was deferred; the user chose a payment receipt.
5. Ask Clement for the RT reference, amount, time, or Stripe receipt of the supposed second purchase. If it is outside the client live Stripe account, diagnose the account or browser session before investigating a Royal Mail import for that transaction.
6. Royal Mail postage, label generation, and tracking email remain staff controlled. Once staff buys postage in Click & Drop, they must record the tracking number and mark the website order dispatched; this queues the customer dispatch email. No new paid test purchase is needed for this release.
