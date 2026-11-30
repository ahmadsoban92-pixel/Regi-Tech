# Regi-Tech Admin Server Action Hotfix — Change Report

**Base commit:** `fa330d137b14c2a123404f7c700e04d3889f94fc`

**Date:** 30 November 2026

## Summary

This hotfix restores Admin form actions under Next.js 16.4.6. Next.js server-action modules may export only async functions; the previous modules also exported shared initial-state objects and TypeScript state types, which caused deployed Admin actions to fail.

## Files changed

- Added `src/lib/adminActionState.ts` containing the shared `AdminActionState` type and initial state outside any `"use server"` module.
- Added `src/lib/adminActionState.test.ts` to verify the shared state shape.
- Updated Admin order, Royal Mail, Admin Users, invitation, and Email Delivery server actions to import only the shared type while exporting async actions exclusively.
- Updated the five associated client components to import the shared initial state from the normal library module.

## Behaviour affected

- Admin order controls and manual dispatch.
- Royal Mail Admin actions when later enabled.
- Admin user invitations, role/status changes, and removal.
- Invitation acceptance and Admin password setup.
- Email Delivery retry action.

No database schema, public storefront, pricing, checkout payload, provider credentials, or external API configuration changes are included.

## Verification

- `pnpm test`: 23 files and 108 tests passed.
- `pnpm typecheck`: passed.
- `pnpm build`: passed with Next.js 16.4.6.
- `git diff --check`: passed.
- Private client staging verified manual dispatch and the Owner-only Email Delivery interface after applying the hotfix.
- The staging acceptance probe passed restart, access-control, health, and signed-webhook checks.

## Deployment safety

- Deploy the committed source as a new versioned VPS release.
- Preserve the currently active public `.env.local` unchanged.
- Do not enable Royal Mail, SMTP, live Stripe, or the client-account production cutover as part of this hotfix.
- Retain `/srv/regitech/releases/41681e3-20261127` for rollback until the new release is accepted.
