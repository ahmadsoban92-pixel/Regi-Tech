# Regi Tech receipt and tracking email change report — 19 December 2026

Baseline: GitHub `main` is at `85ca27f` (`Email customers when tracking is saved`). This report describes the proposed source changes since that push. The live VPS has not been changed by this work.

## Change

- `src/app/receipt/[reference]/page.tsx`: Use an edge-to-edge A4 print page with internal padding, so Chromium does not reserve space for its date, page title, URL, and page number headers and footers. Hide the website's company/contact footer in print. Reduce print-only header, item, and total spacing while preserving the logo, customer, complete plate details, saved prices, discount, delivery, and total paid. Remove print clipping by allowing the receipt sheet to overflow normally across pages if an order has many items. The screen layout is unchanged.
- `src/lib/emailMessages.ts`: Link valid Royal Mail tracking references in the tracking update and dispatch emails to Royal Mail's direct tracking page. Include the URL in plain-text versions. References for other carriers or invalid Royal Mail formats remain unlinked. Change the dispatch email's date line to "Postage label created on [date] at [time]" in HTML and plain text. This is a wording change using the existing `dispatchedAt` timestamp; the application does not receive an independent label-creation timestamp from Click & Drop, so the displayed minute is when the website recorded the dispatch status.
- `src/lib/emailMessages.test.ts`: Check the direct link, spaced tracking-reference normalization, non-Royal Mail and invalid-reference behavior, and the updated date wording.
- A temporary development-only receipt fixture was used for print verification and removed from source before the final build. No customer data or private receipt token was used in the preview.
- Pre-existing local `package.json` and `tsconfig.json` edits and unrelated untracked files are excluded. The Next.js generated `next-env.d.ts` change from the temporary dev server was restored.

## Verification

- TypeScript typecheck and Next.js production build passed.
- The targeted transactional email test file passed: 10 tests. The full project suite passed: 140 tests across 29 files.
- `git diff --check` passed.
- An A4 sample receipt with one plate, product preview, discount, and full price breakdown rendered as **one page** in headless Microsoft Edge. The browser's print headers and footers were explicitly enabled for a second check; no date, title, URL, or page number appeared. The printed site footer was absent and the total remained visible.
- The sample PDF is at `_analysis/receipt-print-headers.pdf` for local visual review. It contains only synthetic order details.

Larger orders may require additional pages; the layout does not cut off items to force a single page. Other browser print settings can still override page margins.

The user approved the GitHub push and VPS deployment after reviewing this report. The intended release contains only the three source files and this report.
