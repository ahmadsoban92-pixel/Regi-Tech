# Regi-Tech Promotions contrast follow-up — 4 December 2026

**Since last pushed commit:** `ae3f48b`.

## Changes proposed for the next push

1. `src/components/admin/AdminPromotionsManager.tsx`: change all eight visible Promotions form fields from the dark storefront `.field` style to the existing `.admin-light-field` style. This gives the white Admin cards visible borders, black input and dropdown text, and the established yellow focus treatment. No form actions, prices, promotions, checkout logic, or database schema changed.
2. `reports/Regi Tech Promotions Staging Acceptance 2026 12 04.md`: record the private client-account staging deployment, sandbox test order `RT-26443817`, £5.00 discount, paid webhook, Owner browser checks, the contrast repair, and the unexpected synthetic order email delivered through the shared production outbox. The report explicitly distinguishes the public release from private staging.
3. This change report itself documents the full proposed follow-up push.

## Verification

- Local `pnpm typecheck` and `pnpm build`: passed. `git diff --check`: passed.
- Isolated VPS style-fix release installed from the already-pushed `ae3f48b` archive plus the single verified source file. VPS `pnpm typecheck` and `pnpm build` passed. Private pricing endpoint returned HTTP 200; public service stayed on `/srv/regitech/releases/d19d40b-20261203`.
- Authenticated browser check: every Promotions field has a white background, visible grey border, and black text; dropdown option text is black. The Owner confirmed the Prices and Promotions pages open. The order confirmation displayed £12.99 paid and an empty cart.
- The private Stripe listener and one-use QA code are paused. No live promotion or new public-site release was activated.

## Boundaries

This follow-up push does not include the unrelated pre-existing local `package.json` and `tsconfig.json` edits, worktrees, archives, private environment files, or temporary deployment scripts. The email-isolation finding remains open: staging shares the client Supabase outbox with the public worker, which sent one synthetic order confirmation. Do not run another staged payment until that isolation is addressed.
