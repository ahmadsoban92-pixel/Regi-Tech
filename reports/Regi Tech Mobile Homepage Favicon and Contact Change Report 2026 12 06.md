# Regi-Tech change report — 6 December 2026

Baseline: `e5d4621` on `main`, matching `origin/main` before these edits. This report covers the changes prepared after that commit for the client's latest four requests.

## Changes prepared for review

- Constrained the plate configurator's mobile grid and cards so form content can shrink within the viewport. Added wrapping for long price-summary labels and kept prices from compressing.
- Added the client-supplied Regi-Tech icon as the browser-tab favicon at `src/app/icon.png`.
- Replaced the homepage's generated plate preview and two magnified crops with complete local photographs of Hand Crafted, Crystal 3D, and Black 4D plates. Updated the section text and link to reflect all three styles.
- Traced the Contact alert flow. The alert sets Reply-To to the address entered on the form. The failed test enquiry used `@hotmai.com` instead of `@hotmail.com`, which misdirected the reply. Added a specific validation hint for this typo and a regression test. No mailbox settings were changed.

## Verification

- `pnpm test`: 122 tests passed.
- `pnpm typecheck`: passed.
- `pnpm build`: passed; the build includes `/icon.png`.
- `git diff --check`: passed.
- The live site was inspected at a 375px Chromium viewport. It did not reproduce the iPhone Safari overflow, so the Safari result remains to be checked after deployment.
- No new charge, postage, or email was sent during this work.

## Scope and release status

Only the files listed in the change are intended for staging/commit. Pre-existing changes to `package.json` and `tsconfig.json`, and unrelated untracked files, are excluded. Nothing in this report has been committed, pushed, or deployed yet.
