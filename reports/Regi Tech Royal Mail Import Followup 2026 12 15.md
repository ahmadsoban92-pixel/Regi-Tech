# Regi-Tech Royal Mail import follow-up — 15 December 2026

## Live response found after deploying `496e4ff`

The release was pushed and deployed successfully, but the supervised read-only lookup for paid order `RT-26561027` returned an HTTP 400 array with **two** entries:

1. Code `3`: the order reference does not exist in Click & Drop.
2. Code `1`: a generic summary saying some identifiers or references are invalid.

The first fix accepted code `3` alone, so its safeguard correctly stopped on the two-entry response. No retry, Click & Drop create-order request, postage purchase, label request, or manifest was made. The paid order remains `failed` in the import queue and absent from Click & Drop.

## Changes since the last pushed commit (`496e4ff`)

- `src/services/royalMailApi.service.ts`: accept the observed code `3` missing-reference response with Royal Mail's code `1` generic summary as an absent order. Keep rejecting other HTTP 400 combinations.
- `src/services/royalMailApi.service.test.ts`: reproduce the two-entry live response and verify that a missing-reference response mixed with an unrelated error remains rejected.

No environment values, database schema, payment settings, or email behaviour changed. The pre-existing unrelated local files remain outside this change.

## Verification

- 126 tests passed across 26 files.
- TypeScript typecheck passed.
- Production build passed.
- The supervised live lookup was read-only and showed the order still absent in Click & Drop.

## Next release step

After the additional GitHub push is approved, deploy a new versioned release, verify the public site, then retry only `RT-26561027`. The importer must look up the reference before creating an unposted order. Confirm exactly one matching order appears in Click & Drop and no service, postage, label, or manifest has been applied automatically.
