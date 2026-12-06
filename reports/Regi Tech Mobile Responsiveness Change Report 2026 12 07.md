# Regi-Tech mobile responsiveness change report — 7 December 2026

## Client issue and diagnosis

Clement's two still frames show the entire road-legal configurator shifting sideways on an iPhone while a finger moves over the plate preview. The header and heading shift with the preview, so the behaviour is page-level panning rather than the intended horizontal scroll of the step selector.

The pre-change desktop-browser audit found no persistent document-width overflow on public pages at 320–1440 px or the accessible Admin routes at 320–1024 px. This points to a touch scroll or overscroll behaviour that a static width check alone cannot prove. The original video could not be opened by the available browser controls; the still frames were used as evidence. The exact iPhone model and browser have not been confirmed.

## Changes prepared locally since the last pushed commit

- `src/app/globals.css`: clip accidental horizontal overflow at the document and body; stop horizontal overscroll chaining at the document.
- `src/components/order/PlatePreview.tsx`: allow vertical touch panning on the plate preview and prevent the browser from selecting its lettering during touch. The existing draggable logo retains its own touch behaviour.
- `src/components/configurator/ConfiguratorIntro.tsx`: contain horizontal overscroll inside the step selector so swiping its pills does not pull the page.
- `playwright.config.ts` and `tests/responsive/layout.pw.ts`: add a repeatable Chromium and iPhone-style WebKit layout sweep. It checks public routes at 320, 360, 375, 390, 428, 768, 1024 and 1440 px; each product configurator; all configuration steps; a road-legal flag; populated cart, review and checkout; the mobile menu; and the manufacturing dialog. The checks compare document width with viewport width and reject horizontal page scrolling. A targeted test asserts the plate's vertical touch-action style.
- `tests/responsive/README.md`: document how to install the browser engines, run the suite and interpret its limits.
- `tests/responsive/mock-supabase.mjs` and `tests/responsive/run.mjs`: run the layout suite against a local production build with isolated, test-only pricing and banner responses. The suite does not create orders, charge cards, send mail, or write to client accounts. It stops its own local servers when finished.
- `package.json` and `pnpm-lock.yaml`: add pinned `@playwright/test` 1.65.2 and the `pnpm test:responsive` command. The already present, unrelated change to the normal `test` command that excludes `_worktrees` has been preserved.
- `.gitignore`: ignore browser test output and report folders.

The existing, unrelated `tsconfig.json` change and untracked ZIP, worktrees, documents and Supabase temporary files were preserved and are outside this responsive change.

## Verification completed

- `pnpm install --frozen-lockfile`: passed; no unrelated dependency versions changed.
- `pnpm test`: 124 tests passed across 26 files.
- `pnpm typecheck`: passed.
- `pnpm build`: passed.
- `git diff --check`: passed.
- Local responsive suite: 26 tests passed across Chromium and iPhone-style WebKit. The captured 320 px WebKit road-legal screen shows the full page and plate fitting the viewport; only the step pills scroll within their intended horizontal strip.
- Prior live, read-only audit: 108 public route-width combinations and 56 accessible Admin route-width combinations showed no persistent width overflow. Owner-only authenticated states could not be inspected with the connected Admin session.

## Remaining acceptance

These changes are local only. No commit, push or VPS deployment has occurred. A real iPhone retest on the affected configurator is required after deployment, because WebKit emulation cannot reproduce every Safari/browser-shell touch behaviour. Clement should try horizontal swipes over the plate, step selector, options and price summary, then complete a plate through cart and checkout. If the page still shifts, record the iPhone model, browser and exact swipe area for another targeted correction.

Project `AGENTS.md` requires explicit approval for each GitHub push and a detailed change document beforehand. This report is the change document for the responsive update.
