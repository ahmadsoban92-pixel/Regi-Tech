# Regi-Tech Admin password change report — 5 December 2026

Changes since the last pushed commit (`9749089`):

- Set the Admin invitation password form to require at least eight characters, one uppercase letter, and one number. Applied the same rule in browser validation and the server action.
- Updated the password instructions shown to invited Admin users.
- Replaced the generic password-save failure with specific messages for rejected passwords, expired sessions, repeated passwords, and current-password requirements. Logs record only the Supabase error code, status, and name, never the password.

The client changed the Supabase password policy separately in its dashboard. No credentials, database migration, pricing, payment, or Royal Mail settings are included in this Git change. The unrelated local `package.json`, `tsconfig.json`, and untracked files are excluded.

Verification: `pnpm test` (121 passed), `pnpm typecheck`, `pnpm build`, and `git diff --check` all passed.
