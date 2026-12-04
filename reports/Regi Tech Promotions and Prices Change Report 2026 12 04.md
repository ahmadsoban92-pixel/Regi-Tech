# Regi-Tech promotions and prices change report — 4 December 2026

Baseline: `d19d40b` on `origin/main`. This report covers the reviewed application changes prepared since that commit. No production price or promotion has been activated.

## Changes

- Added Owner-only **Promotions** and **Prices** pages to the Admin navigation. Every mutation checks Owner access and applies the existing Admin rate limit.
- Added promotion creation for percentage and fixed GBP discounts, expiry, redemption cap, optional minimum spend, first-paid-order eligibility, and one use per email. New codes start paused; Owners can activate or pause them. Stripe stores the coupon and promotion code; the application stores site eligibility and banner settings.
- Added an Owner-editable homepage offer banner. It appears only while its linked code is active, unexpired, and has remaining uses.
- Added a checkout promotion field and quote endpoint. The server rechecks the code, email eligibility, current pricing, and cart before creating a Stripe Checkout session. Stripe receives the selected promotion and does not offer a second code-entry field. Checkout wording now describes this flow accurately.
- Normalized customer emails, mapped them to reusable Stripe Customer IDs, and checked existing paid website orders for first-order eligibility. Payment and expiry webhook handling records or releases one-use reservations.
- Added draft, review, and publish controls for all five plate base prices and priced add-ons. Prices are stored in pence with a revision and publication history. New quotes use the published revision; paid order snapshots remain unchanged. Open carts show revised totals and require the customer to accept them before payment.
- Added the server-only pricing and promotion APIs, types, tests, and the `20261203233605_promotions_pricing.sql` migration. The migration is already applied to client Supabase project `yqozfpblpvpnitrzzlyf` and must not be reapplied.

## Verification

- `pnpm test`: 117 passed. `pnpm typecheck`, `pnpm build`, `pnpm audit --audit-level high`, and `git diff --check`: passed.
- Client Stripe sandbox: signed paid event accepted for order `RT-26648716`; £17.99 subtotal, £1.80 percentage discount, £16.19 total, paid promotion use, completed confirmation, and empty cart verified. This used a temporary local signed-event relay, not the permanent webhook endpoint.
- Client sandbox fixed-code quote: £17.99 minus £5.00 yielded £12.99. A paid customer was rejected for a first-order code even when the email casing changed; a new test email was accepted.
- Price draft publication raised the revision and changed the price in a rolled-back database transaction. After rollback, revision 1, the £17.99 base price, and no draft remained.
- All temporary QA codes were paused in Stripe and Supabase. No real charge, postage label, or customer email was sent.

## Rollout boundaries

The code has not yet been committed, pushed, or deployed. Owner UI acceptance on the VPS and permanent webhook delivery remain to be checked after deployment. `WELCOME10` remains inactive. The local `package.json`, `tsconfig.json`, and generated `next-env.d.ts` convenience changes, existing worktrees, archives, and unrelated reports are excluded from this release.
