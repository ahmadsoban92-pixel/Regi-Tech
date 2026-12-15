# Regi-Tech SMTP delivery investigation — 15 December 2026

## Incident

Paid order `RT-26561027` created an `order_confirmation` outbox row. The site recorded one successful SMTP submission at 2026-12-13 13:46 UTC to the buyer address entered on that order. Clement reports that the buyer did not receive it. The outbox `sent` status means the upstream SMTP server accepted the message, not that the destination inbox received it.

## Findings

- The active public release is `ed618fe`; the app and email-worker timer are active. The affected outbox row is `sent`, with one attempt and no stored error. There are no queued or failed outbox entries. The order's recorded email matches Clement's reported recipient.
- Public DNS publishes MX, SPF, DKIM, and DMARC for `regitech.co.uk`. No mailer-daemon or postmaster bounce was found in the sender mailbox from 13 December onward.
- A minimal Python SMTP diagnostic to the approved Gmail test inbox was accepted by Bluehost with SMTP code 250 and **arrived in the Inbox**. A second Python control also arrived.
- The website's Nodemailer transport submitted synthetic order and dispatch templates; Bluehost returned SMTP 250 queue IDs `1xdLam-000000035wq-0SYG` and `1xdLam-000000035wq-2QrM`. Neither arrived in the test Gmail Inbox, Spam, or All Mail when checked. Minimal text and HTML Nodemailer controls also failed to arrive despite SMTP 250. Disabling Nodemailer pooling did not change that outcome.
- The *same Nodemailer-generated raw message* submitted through Python SMTP was accepted with queue ID `1xdLkN-00000003C13-1LbO` and arrived. That isolates the difference to the SMTP submission conversation rather than the MIME message body or headers.
- Python greets Bluehost with the VPS full hostname `129-121-94-29.unifiedlayer.com`. Nodemailer defaults to `EHLO [127.0.0.1]` because the VPS local hostname is not a fully qualified domain. This difference is consistent with the delivery results; Bluehost's internal disposition of the earlier messages still requires its relay logs.
- Nodemailer tests using either the VPS full hostname or `regitech.co.uk` as the SMTP `name` both arrived in the approved Gmail test Inbox. Synthetic order-confirmation and dispatch messages built with the website's actual templates and sent through the corrected Nodemailer transport also both arrived in the Inbox. Their Bluehost queue IDs were `1xdO9y-00000001UAu-3nOV` and `1xdO9z-00000001UAu-1Nys`. The greeting change is therefore validated by external receipt, not only by SMTP acceptance.

## Prepared change since pushed commit `ed618fe`

- `src/services/emailTransport.service.ts`: set the Nodemailer SMTP greeting name to `regitech.co.uk`, which resolves to the public VPS IP.
- `src/services/emailTransport.service.test.ts`: assert the greeting name in the transport settings.
- 128 tests, typecheck, production build, and `git diff --check` passed locally.
- The change is local only pending approved GitHub push and VPS deployment. The unrelated local `package.json`, `tsconfig.json`, worktrees, archives, and other untracked files are excluded.

## Pending acceptance

After the approved release, check the next real order's outbox and buyer receipt. Inspect Gmail's original headers for SPF, DKIM, and DMARC on one corrected test message. Bluehost should still trace the original missing confirmation for `RT-26561027` if Clement needs its precise disposition. Do not automatically resend it: the earlier SMTP handoff succeeded, and a duplicate could arrive if it was deferred.
