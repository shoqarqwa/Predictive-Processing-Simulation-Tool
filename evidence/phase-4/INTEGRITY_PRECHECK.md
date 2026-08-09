# Phase 4 integrity precheck

**Date:** 2026-08-02  
**Environment:** macOS arm64; Node v26.3.0.

## Archive checks

- Phase 3 outer archive ZIP integrity: PASS.
- Phase 3 outer archive SHA-256: `340a319177193a4e618f467e93ab091593acbebec1d50e236a396e09a2005241` — MATCH.
- Nested approved Phase 2 ZIP integrity: PASS.
- Nested Phase 2 SHA-256: `011d7e9e140ce46a6c492dfe69240154292dfd1e5a2a88aa7a91de57d3fe051f` — MATCH.
- Inherited Phase 1/2 manifest: 26/26 file hashes matched; zero mismatches.

## Frozen Version 3 payload

| File | Observed SHA-256 | Result |
|---|---|---|
| `predictive-processing-version-3.html` | `d517b21433818d9be4d6c83e515956bc963ac9608aa693ff74332890484a77ed` | MATCH |
| `phase-3-model.js` | `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406` | MATCH |
| `phase-3-acceptance.test.js` | `96d17f7f748d04683b5a83e3afb3f04b0f4946d24d42bc13b8669f982ea2e4cb` | MATCH |
| `phase-3-browser.test.js` | `012cd8fa4b3acfabc1ae1f4f7e6754194c5d0cce0b5c7dcdb90a0005ea30fc03` | MATCH |
| `build-phase-3.js` | `a817ad59f8c1fc78e870512156f071bfd82defc973abfbbce692db70ee249a8a` | MATCH |
| `package.json` | `67a0353216bd2f70cfee294bb0f91bcd908da484e30830fad92d6c63fcfb3eed` | MATCH |
| `package-lock.json` | `ab82f662184fe81f58a4429383b29c169a771c2ce58a1d190b6a25fc8bf8d125` | MATCH |

The literal HTML `model-core` text is 31,468 bytes at SHA-256 `380f296ae9328a279288af85f37ff422d41b01ea1aacc64b90728bc6f0cbee32` because it includes wrapper whitespace. Excluding the opening-tag LF and closing-tag LF/two spaces yields the 31,464-byte executable source, exactly equal to `phase-3-model.js` at SHA-256 `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`.

All seven preserved evidence hashes and the optional internal README hash also matched the Phase 4 handoff.

## Reproduced immutable standalone suites

- Phase 1: 9/9 tests, 6,594 assertions, zero failures — PASS.
- Phase 2: 22/22 tests, 76,038 assertions, zero failures — PASS.
- Phase 3: 36/36 tests, 1,124,727 assertions, zero failures — PASS.

The extracted source and inherited baseline were placed in separate read-only directories. Neither supplied archive was renamed, edited, repacked, or used as an output target.
