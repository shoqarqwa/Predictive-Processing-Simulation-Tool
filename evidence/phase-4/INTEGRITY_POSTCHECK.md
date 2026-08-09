# Phase 4 v3.0.0-rc1 integrity postcheck

**Date:** 2026-08-02

After the governance revision, conditional-pass documentation/license corrections, repeated clean verification, final traceability, checksums, and corrected RC1 packaging:

- Phase 3 outer archive: `340a319177193a4e618f467e93ab091593acbebec1d50e236a396e09a2005241` — MATCH.
- Phase 4 planning archive: `6109e5dbee5b08a97a9737e5204be608e2d90be80e2391fdf18e642cee43acc4` — unchanged from initial inventory.
- Nested approved Phase 2 archive: `011d7e9e140ce46a6c492dfe69240154292dfd1e5a2a88aa7a91de57d3fe051f` — MATCH.
- Post-work inherited manifest: 26/26 matched; zero mismatches.
- Immutable source Version 3 frozen payload: 7/7 matched.
- Public candidate Version 3 frozen payload: 7/7 matched.
- Clean deterministic build Version 3 frozen payload: 7/7 matched.
- Embedded/standalone executable-source parity: the literal 31,468-byte HTML script text hashes to `380f296ae9328a279288af85f37ff422d41b01ea1aacc64b90728bc6f0cbee32`; excluding its four wrapper-whitespace bytes yields exact equality with the 31,464-byte standalone model at `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`.
- Root license: exact byte equality with the official Apache License 2.0 text at `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`.
- Final `SHA256SUMS`: every other RC1 file verified after final archive extraction.
- Final outer assets: ZIP, detached `.zip.sha256`, and release-package manifest are each covered exactly once by `FINAL_ASSET_SHA256SUMS`; no referenced or supplied asset is omitted.
- Preserved pre-revision scientific-review packet ZIP, manifest, and blank response template: 3/3 hashes matched; the later conditional package-audit report did not complete or masquerade as that scientific-review template.

No supplied archive, nested baseline, HTML, model, build/test script, package file, RNG, UI, or visible application claim was edited or used as an output target. The public candidate contains documentation about the revised review governance; it does not alter application-visible claims.
