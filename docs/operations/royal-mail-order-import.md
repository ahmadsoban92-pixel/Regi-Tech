# Click & Drop order import

Paid Regi-Tech orders are queued in `royal_mail_order_imports` by the Stripe payment transaction. The website imports recipient and order details to Click & Drop **without** a package, service, postage, or label request. Staff weigh and measure the packed parcel, choose the service in Click & Drop, print the label, and manifest it there. Staff then enter the tracking number and mark the order dispatched in the Admin portal so the website can send a dispatch update.

## Rollout order

1. Confirm the Click & Drop API integration uses the intended trading name and return address. Check that **shipping rules will not automatically apply postage** to API-imported orders; otherwise an import may trigger postage despite the website omitting it.
2. Apply `supabase/migrations/20261204102221_royal_mail_order_imports.sql` to the client project before deploying this code. The migration does not backfill older paid orders.
3. Deploy with `ROYAL_MAIL_AUTO_IMPORT_ENABLED=false` (the default). This prevents both immediate webhook imports and worker imports even if the existing API key is present. Set `ROYAL_MAIL_CLICK_DROP_API_KEY` and a new random `ROYAL_MAIL_WORKER_SECRET` of at least 32 characters in the active private VPS release. Do not commit or print either value.
4. Copy `ops/systemd/regitech-royal-mail-import.curl.example` to `/etc/regitech/royal-mail-import.curl`, replace the bearer placeholder with the same worker secret, and restrict it to root. Install the matching service and timer. Run `systemd-analyze verify` on both, then enable/start the timer only after staging acceptance.
5. After shipping-rule review, enable `ROYAL_MAIL_AUTO_IMPORT_ENABLED=true`, restart the app, and enable the timer. Check the worker response and logs. A paid order should appear in Click & Drop in **New** status, with no postage or label applied.
6. Use a supervised paid order for final acceptance. Confirm one order reference in Click & Drop, choose the service manually, print its label, manifest it, then enter tracking and mark dispatched in Admin. This can incur real postage charges.

## Recovery and limits

- The queue is keyed by website order ID. On every attempt, the worker looks up the order reference in Click & Drop before calling its create endpoint. This avoids duplicate imports after an uncertain response.
- The worker retries temporary failures with increasing delay and stops after eight attempts. Admin shows the import status and offers **Retry import** for failed records. Check Click & Drop by the website reference first; the retry itself also looks up that reference before creating anything.
- A cancelled or already dispatched order is not imported by the worker. An order already imported into Click & Drop must also be reconciled there if the website order is cancelled.
- Existing booked shipments remain visible in Admin for historical handling; the new flow does not create labels from Admin.
- The website does not automatically read Click & Drop's later service, label, or manifest status. Staff enter tracking and dispatch in Admin after processing in Click & Drop.
