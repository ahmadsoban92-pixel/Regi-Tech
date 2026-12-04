# Regi-Tech Royal Mail import change report

Baseline: `a9446ea` on `origin/main`.

## Changes since the last push

- Added a private Supabase queue for paid orders, with one record per order, bounded retries, a claim lease, safe manual retry, and an import event in the Admin timeline. The migration does not backfill historic orders.
- Added a Click & Drop payload containing the customer, delivery address, reference and totals **without** a postage service, package, or label request. The worker checks Click & Drop by reference before creating an order to avoid duplicates after uncertain responses.
- Scheduled import processing after a verified paid Stripe webhook and added a protected internal worker route plus systemd service/timer examples for recovery if the immediate attempt fails. Imports require an explicit server-side enable switch, which defaults to off.
- Replaced the new-order Admin label-booking control with import status and staff instructions. Existing booked shipments retain their historic label/recovery controls. Staff choose postage, print labels and manifest in Click & Drop; tracking and dispatch remain manual Admin updates.
- Added tests for an unposted payload and duplicate-safe lookup, and documented rollout, recovery, and the Click & Drop shipping-rule check.

## Verification

- `pnpm test`: 121 passed.
- `pnpm typecheck`: passed.
- `pnpm build`: passed.
- `git diff --check`: passed.
- No live Royal Mail order, label, manifest, charge, or customer email was created during these checks.

## Rollout requirements

1. Verify the client Click & Drop account has no shipping rule that applies postage automatically to API imports.
2. `20261204102221_royal_mail_order_imports.sql` was applied to client Supabase project `yqozfpblpvpnitrzzlyf`. The private table, trigger, and access controls were verified.
3. Deploy the reviewed commit with `ROYAL_MAIL_AUTO_IMPORT_ENABLED=false`. Set a new private `ROYAL_MAIL_WORKER_SECRET`; enable the import switch and retry timer only after shipping-rule review.
4. Confirm a paid order imports as **New**, then let Clement perform one supervised live postage/label/manifest test after charges are understood.

The unrelated local `package.json`, `tsconfig.json`, archives, worktrees and untracked documents are excluded from this change.
