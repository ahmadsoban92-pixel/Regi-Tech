# Regi-Tech fitting FAQ change report — 6 December 2026

Baseline: `e1ec7cb` on `main`, matching `origin/main` before this change.

## Change since the last pushed commit

- Added “How do I drill and fit my new number plate?” as the first item on the FAQs page.
- Adapted the client-supplied fitting guide into five clear drilling and fitting steps: marking holes, choosing an appropriate drill bit, supporting the plate and wearing safety glasses, drilling slowly with light pressure, and tightening screws without overtightening.
- Included the supplied alternative of 3M VHB adhesive tape only where the bike has a suitable flat mounting surface, with cleaning and contact instructions.
- Kept the answer in the existing structured FAQ content and accordion design. No ordering, pricing, payment, Royal Mail, email, or Admin logic changed.

## Verification

- FAQ JSON parses and the new question is first.
- `pnpm test`: 122 tests passed.
- `pnpm typecheck`: passed.
- `pnpm build`: passed.
- `git diff --check`: passed.

## Scope and release status

Only `src/content/faqs.json` and this report are intended for the commit. Pre-existing local changes to `package.json` and `tsconfig.json`, and unrelated untracked files, are excluded. The FAQ has not yet been committed, pushed, or deployed.
