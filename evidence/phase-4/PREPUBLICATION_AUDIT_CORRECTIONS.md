# Pre-publication audit correction record

**Correction date:** 2026-08-02  
**Reported audit outcome:** `CONDITIONAL PASS`  
**Authority:** explicit user report and correction instructions supplied to the implementation agent.

## Scope and evidence boundary

The reported independent pre-publication audit covered release documentation, licensing, checksum coverage, and packaging. The implementation agent was not given a reviewer identity, declaration, environment, or independent scientific-review record and does not invent them.

This correction cycle does not convert the artifact into peer-reviewed or independently human-validated scientific work. `P4-REV-001` through `P4-REV-006` remain deferred because the required independent scientific, educational, and claim-boundary review record has not been supplied.

## Required findings and disposition

| Finding | Authorized correction | Disposition |
|---|---|---|
| Root license contained substituted Microsoft Corporation and Google Inc. appendix statements | Replace the entire root `LICENSE` with the verbatim official Apache License 2.0 text; retain Adam Asmaeil and PCG attribution only in authorship/notice records | CORRECTED — root license exactly matches the official Apache text at SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`; substituted statements absent |
| Embedded-model wording incorrectly claimed literal byte identity | Distinguish literal HTML script text from executable model source after wrapper-whitespace removal | CORRECTED — literal block is 31,468 bytes at `380f296ae9328a279288af85f37ff422d41b01ea1aacc64b90728bc6f0cbee32`; removal of the wrapper LF and closing LF/two spaces yields the exact 31,464-byte standalone model at `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406` |
| Detached ZIP checksum referenced by the outer checksum set was missing from the supplied asset set | Supply the detached `.zip.sha256` file and require one-to-one outer-asset coverage | CORRECTED — regenerated asset set includes the detached checksum and a complete outer manifest; final hashes are recorded outside the immutable RC ZIP |
| Pre-publication wording would become stale after public distribution | Replace status-dependent assertions with durable RC, URL-availability, and preparation-history wording | CORRECTED — RC status and evidence boundaries remain true whether the artifact is private or publicly distributed; no repository URL was guessed |

## Frozen payload rule

Only release documentation, license text, checksum records, and packaging metadata were authorized to change. The seven Version 3 application/model/build/test/package files remain byte-for-byte equal to the approved Phase 3 baseline and retain their binding SHA-256 values.
