# Regi-Tech change report — 6 December 2026

Baseline: `origin/main` at `8885d4e`. This document covers the proposed changes since that push. Nothing in this report has been pushed, deployed, or migrated to the client database yet.

## Findings

- The client order `RT-26867766` is now **expired**, not paid. Its `WELCOME2027` reservation has been released. Stripe reports zero redemptions for the live code. The temporary database reservation, created when Checkout began, blocked another unpaid order while that first session remained open.
- The existing Checkout session expires after **60 minutes**. The signed `checkout.session.expired` webhook already updates the payment status to Expired.
- The live `WELCOME2027` promotion currently has a **two-redemption cap**, a **£10 minimum**, and a **15 December 2026** expiry in Stripe. These are the currently observed settings, not a proposed campaign change.
- Search Console in the accessible Edge session is signed into a personal/university Google account. The business-owned `info@regitech.co.uk` Google account is not signed in there. No Google property, DNS verification, or Business Profile change was made.

## Code changes

### Promotions and orders

- The promotion quote recognizes an existing unpaid reservation **only when the browser has that order's private access cookie** and Stripe still says its Checkout session is open or expired.
- When that browser starts a replacement order, the server checks eligibility, expires the old open Checkout session at Stripe, records the old order as Expired, releases its reservation, and checks eligibility again before reserving the code for the new order. A completed or paid session cannot be replaced.
- Added a transactional, service-role-only database function for that replacement. It locks the old order and verifies its session and status before changing it. Stripe expiration must succeed first. A later duplicate expiry webhook remains safe.
- The Admin Orders page defaults to **Paid**, with filters for Pending, Expired, Failed, All active, and Archived expired orders. The dashboard's recent-order list shows paid orders.
- Added reversible archive/restore for expired orders. Archived orders retain their details and audit history, remain accessible by reference, and appear only in the Archived filter. Paid orders cannot be archived. Added a database column, audit action, and updated list function; a later payment clears the archived flag.

### Contact and homepage

- Contact submit button uses the brighter brand yellow and remains labelled **Send message**. On success, the form resets and separately announces **“Got your message! We’ll get back to you by email.”**
- Replaced the generated plate in the homepage details section with the supplied Crystal 3D 5×7 product photograph and updated its image description.

### Google indexing preparation

- Added a public XML sitemap listing the storefront and policy pages, and a robots file that keeps Admin, API, checkout, and order-confirmation routes out of ordinary crawling.
- Added Regi-Tech site identity metadata and `WebSite` structured data on the homepage. Marked private or transaction-specific pages `noindex`.
- Search Console verification and sitemap submission await Clement's sign-in with a business-owned Google account. The future car-plate website should be a separate Search Console property under the same owner; a second Google Business Profile requires a separate eligibility review.

## Verification

- `pnpm test`: **124 passed** across 26 files.
- `pnpm typecheck`: passed.
- `pnpm build`: passed; `/sitemap.xml` and `/robots.txt` generated. The sitemap contains 12 public URLs; the robots file permits `/reviews`.
- `git diff --check`: passed.
- A local production server started successfully, but the connected Edge browser could not reach this workspace's `127.0.0.1:3002` address. Browser visual inspection remains for the staging release; the local server was stopped.
- The new database migrations and the replacement Checkout flow have **not** yet been exercised in a client Stripe sandbox or applied to production. Test a paid webhook, abandoned/replaced Checkout, archive/restore, and the public contact/form visuals before rollout acceptance.
- Read-only VPS check: the public app is active on release `8885d4e-20261206`; the private staging service and email worker timer are active; the Royal Mail import timer is inactive. Disk has about 86 GB free. No VPS setting was changed.

## Rollout order and boundaries

1. Apply the two new database migrations to the client Supabase project, verifying the functions and existing Admin list still work.
2. Commit only the reviewed source, migration, and report files; exclude the pre-existing local `package.json` and `tsconfig.json` modifications, archive, worktrees, and unrelated untracked documents. Push only after explicit approval.
3. Deploy a versioned VPS release with rollback. Verify the public site and existing paid-order webhook path. Do not change Stripe keys or campaign terms.
4. Test one abandoned promotion checkout followed by a new checkout in the same browser, then a sandbox paid webhook; check that only the paid order uses the code.
5. Once Clement signs in to his Google account, add and verify the `regitech.co.uk` domain property using the DNS record Google provides, then submit `https://regitech.co.uk/sitemap.xml`.

No real payment, postage purchase, or email was generated while preparing these changes. No customer order or promotion settings were edited.
