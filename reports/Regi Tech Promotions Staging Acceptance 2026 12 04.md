# Regi-Tech promotions and prices: private staging acceptance — 4 December 2026

## Release and isolation

- Reviewed commit `ae3f48b` was pushed to `origin/main` after the [change report](Regi%20Tech%20Promotions%20and%20Prices%20Change%20Report%202026%2012%2004.md) was prepared.
- Versioned private release: `/srv/regitech/client-staging/releases/ae3f48b-stylefix-20261204`; the original `ae3f48b-20261204` staging release and the earlier staging release are retained. The active release is commit `ae3f48b` plus the single Promotions field-style correction described below. That correction is local and has **not** been pushed to GitHub.
- Staging uses client Supabase project `yqozfpblpvpnitrzzlyf` and the License Plate Workshop Ltd **Stripe sandbox**. Its site URL is `http://localhost:3001` through an SSH tunnel. Port 3001 binds only to `127.0.0.1`; the service is disabled at boot.
- The public `regitech` service stayed active on `/srv/regitech/releases/d19d40b-20261203`; no public app, Nginx, DNS, live Stripe, Royal Mail, or public environment setting was changed.
- Staging has no Royal Mail key, SMTP password, or email-worker secret. The Stripe CLI webhook signing secret was brought into sync with the private listener; no key value is in this report or Git.

## Verification

- Fresh locked install, 117 tests, typecheck, production build, audit, and diff check passed before the push. The VPS release build repeated the 117 tests, typecheck, and build successfully.
- Private pricing endpoint returned HTTP 200. An unauthenticated visit to `/admin/promotions` redirected to `/admin/login` with HTTP 307. The client Stripe listener and staging app were active during the payment test.
- A fresh one-use, six-hour, fixed £5 **sandbox-only** QA code, `QADEPLOY-F0667375`, was created. It has now been paused in Stripe and Supabase. Earlier QA codes remain paused; no live `WELCOME10` was created or activated.
- Test order `RT-26443817`: £17.99 subtotal, £5.00 discount, £12.99 total. Client Supabase records it as **paid**, its promotion reservation as **paid**, and a processed `checkout.session.completed` event. This proves the deployed private listener and signed webhook path processed the sandbox payment. No real charge or Royal Mail label was created.
- The private listener was stopped after the test. Both private units remain disabled at boot. Disk: 88 GB available; no failed systemd units; Certbot timer enabled; certificate observed valid until 2 February 2027.
- The email worker unit files passed `systemd-analyze verify`. The VPS's existing `regitech-email-worker.timer` is enabled and targets the separate public app on port 3000. No staging worker timer was installed.
- The customer confirmation page visibly showed `RT-26443817` as paid at £12.99 and the cart as empty. The staging Owner confirmed authenticated access to Prices and Promotions.
- The Owner found invisible borders and white dropdown text on the Promotions form. Its eight visible fields used the dark storefront `.field` class inside white Admin cards. They now use the existing `.admin-light-field` class. Local typecheck/build and the isolated VPS typecheck/build passed. A fresh browser tab verified white field backgrounds, visible grey borders, black text for inputs and dropdown options, and the corrected desktop form layout. No promotion or price was changed during this visual check.

## Email isolation finding

The test order's `order_confirmation` outbox row changed to **sent** at 03:01:55 UTC after two attempts. The staging app log shows an initial email connection failure, but the existing public email timer polls the same client Supabase outbox and subsequently delivered the row. Therefore, leaving staging's SMTP password and worker secret empty does **not** prevent all mail when staging shares the production database. One synthetic order email was sent, contrary to the intended no-email staging boundary. No further staging payment tests should run until outbox processing is isolated or the public worker is deliberately paused for a controlled test window.

## Remaining limits

- The exact recipient of the synthetic confirmation was not inspected; only non-sensitive outbox status and timestamp were checked.
- No app/database backup schedule or restore test was verified. Only the OS `dpkg-db-backup.timer` appeared among backup-named timers. `ufw` is not installed; provider firewall rules were not available from this check.
- The Promotions contrast correction is not in GitHub or the public site. It requires a reviewed follow-up push and later public deployment.

The temporary localhost SSH tunnel was closed. The task's temporary public root SSH key was removed from the VPS, and a subsequent batch-mode login using the corresponding workstation key was denied. The local key file remains on the workstation but no longer grants access.

This is a private **sandbox** rollout, not approval to use promotions or new pricing controls on the public site. The public service still runs the previous release.
