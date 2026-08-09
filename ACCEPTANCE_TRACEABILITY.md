# Phase 4 acceptance traceability

**Historical candidate status:** `v3.0.0-rc1` transparent educational release candidate. This Phase 4 record is retained unchanged as historical evidence for the frozen RC1 baseline. The current `v3.0.0-rc2` gate is recorded in `RELEASE_CANDIDATE_GATE_REVIEW.md` and `evidence/phase-6/PHASE_6_FINAL_AUDIT.md`.  
**Trace date:** 2026-08-02  
**Rule:** the explicit user-directed governance revision supersedes the original rule that made external human review a release-candidate blocker. No external-review criterion may be marked `PASS` without external evidence.

Every one of the 58 required IDs appears exactly once below. `PASS` means the RC1 requirement has implementation evidence under the revised governance. `DEFERRED — POST-RELEASE OBJECTIVE` means the criterion genuinely requires an external human and remains unmet, but is not an RC1 blocker under the user's explicit revision. Deferred criteria are not passed, waived, fabricated, or represented as completed review. See `PHASE_4_GOVERNANCE_REVISION.md`.

## Baseline integrity and inherited evidence — 8

| ID | Status | Evidence |
|---|---|---|
| P4-BASE-001 | PASS | Phase 3 outer archive hashed before work and at the RC1 gate: `340a319177193a4e618f467e93ab091593acbebec1d50e236a396e09a2005241`. |
| P4-BASE-002 | PASS | Nested Phase 2 archive and isolated audit copy: `011d7e9e140ce46a6c492dfe69240154292dfd1e5a2a88aa7a91de57d3fe051f`. |
| P4-BASE-003 | PASS | Full inherited manifest comparison: 26/26 matched; zero mismatches. |
| P4-BASE-004 | PASS | Immutable Phase 1 suite: 9/9 tests, 6,594 assertions, zero failures. |
| P4-BASE-005 | PASS | Immutable Phase 2 suite: 22/22 tests, 76,038 assertions, zero failures. |
| P4-BASE-006 | PASS | Clean candidate Phase 3 suite: 36/36 tests, 1,124,727 assertions, zero failures. |
| P4-BASE-007 | PASS | Literal HTML `model-core` text is 31,468 bytes at `380f296ae9328a279288af85f37ff422d41b01ea1aacc64b90728bc6f0cbee32`; excluding the four script-wrapper whitespace bytes yields the 31,464-byte executable source exactly equal to `phase-3-model.js` at `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`. |
| P4-BASE-008 | PASS | All seven frozen payload hashes matched before copy, in the candidate, after deterministic build, and at the RC1 gate; sources were isolated and never output targets. |

## Scientific model and public claims — 10

| ID | Status | Evidence |
|---|---|---|
| P4-SCI-001 | PASS | Frozen HTML/model hashes and Phase 3 A–AJ preserve the scalar static identity-observation Gaussian model. |
| P4-SCI-002 | PASS | Frozen hashes; inherited A–I golden/randomized posterior evidence; explicit equation audit in `docs/MODEL_AND_LIMITATIONS.md`. |
| P4-SCI-003 | PASS | W–Y/AC plus the public equation audit preserve objective, derivative, curvature, minimizer, completed-square identity, and contraction. This is internally reproducible evidence, not independent review. |
| P4-SCI-004 | PASS | Frozen model/tests; Z–AD preserve authoritative update, derived `eta`, alpha ranges, stability, closed form, residual, tolerance, and safety limit. |
| P4-SCI-005 | PASS | Frozen hashes and J–M/Q fixtures preserve PCG32, Box-Muller, seed/cache/open-interval/index/reset and generated-observation semantics. |
| P4-SCI-006 | PASS | N/O/AF evidence, source schema, and public documentation preserve independent analytical one-observation trials with no learned/sequential row state. |
| P4-SCI-007 | PASS | K/AE non-leakage tests pass in clean suite; only fixed `y` enters inference. |
| P4-SCI-008 | PASS | `evidence/phase-4/CLAIM_AUDIT.md` verifies bounded educational Gaussian inference/error-correction wording across all public materials. |
| P4-SCI-009 | PASS | Controlled-vocabulary and implementation-agent semantic audits found prohibited interpretations only in explicit negations/limitations. No independent-review claim is attached. |
| P4-SCI-010 | PASS | No new scientific statement was introduced; public content is entailed by the frozen claim register or classified release-engineering fact. A future external review remains desirable but is not claimed. |

## Public documentation and educational clarity — 10

| ID | Status | Evidence |
|---|---|---|
| P4-DOC-001 | PASS | Root README states purpose, deliberate narrowness, zero-install start, help path, author, and maintainer. |
| P4-DOC-002 | PASS | README gives download/extract/open path; clean browser B9 operates self-contained with zero application subresource requests. |
| P4-DOC-003 | PASS | Direct and simulation walkthroughs are complete, executable against the unchanged UI, and covered by the clean two-engine state/interaction suite. This is not an independent user study. |
| P4-DOC-004 | PASS | `docs/MODEL_AND_LIMITATIONS.md` covers model, posterior, objective, update equivalence, stability/UI distinction, residual, and trial/iteration distinction. |
| P4-DOC-005 | PASS | README links the model document; all 16 frozen Phase 3 limitations and prohibited interpretations are present. |
| P4-DOC-006 | PASS | `docs/VALIDATION.md` and transcripts report totals, environments, hashes, limits, and software-verification/empirical-validation distinction. |
| P4-DOC-007 | PASS | README lists Node 20+, install, Playwright engine install, build, standalone, and Chromium/WebKit commands in executed order. |
| P4-DOC-008 | PASS | Release notes separate unchanged payload from Phase 4 documentation, metadata, review, evidence, and packaging. |
| P4-DOC-009 | PASS | Publication dry run and LinkedIn draft use bounded claims, exact evidence totals, and an explicit unavailable-URL statement rather than a placeholder or guessed link. |
| P4-DOC-010 | PASS | Implementation audit found no effectiveness, general-validity, peer-review, or universal-accessibility overclaim; README and gate prominently disclose the missing external human review. |

## Rights, attribution, provenance, and citation — 7

| ID | Status | Evidence |
|---|---|---|
| P4-RIGHT-001 | PASS | Dated `METADATA_DECISION_RECORD.md` explicitly confirms Adam Asmaeil, 2026, `Shoqarqwa`, and issues-only maintenance without email. |
| P4-RIGHT-002 | PASS | User confirmed ownership/authority and selected Apache-2.0 throughout, subject to identified PCG-derived material. |
| P4-RIGHT-003 | PASS | Root `LICENSE` is byte-for-byte the official Apache License 2.0 text at `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`; substituted Microsoft/Google statements are absent. README, CFF, release metadata, and notices consistently use `Apache-2.0`; immutable `package.json` remains byte-fixed. |
| P4-RIGHT-004 | PASS | `AUTHORS.md`, `THIRD_PARTY_NOTICES.md`, and `PROVENANCE_AUDIT.md` preserve Adam Asmaeil's authorship/copyright and Melissa E. O'Neill/PCG attribution in the appropriate records. No other copied code was identified. |
| P4-RIGHT-005 | PASS | Notices record exact lockfile versions/licenses for axe-core, Playwright, playwright-core, and fsevents as development-only, not runtime dependencies. |
| P4-RIGHT-006 | PASS | cffconvert 2.0.0 reports valid CFF schema 1.2.0; title, author, version, and license match. Unavailable repository URL/final date/DOI/ORCID/affiliation are omitted. |
| P4-RIGHT-007 | PASS | Metadata source audit contains no invented DOI, ORCID, affiliation, review identity, copyright ownership, repository URL, email, or permission. |

## Reproducibility, accessibility, and technical packaging — 9

| ID | Status | Evidence |
|---|---|---|
| P4-REPRO-001 | PASS | New clean ZIP extraction completed `npm ci` with no file edit; transcript records Node/npm/OS and exit 0. |
| P4-REPRO-002 | PASS | Exact Playwright command exited 0; suite reports Chromium 151.0.7922.34 and WebKit 26.5. |
| P4-REPRO-003 | PASS | Clean `npm run build` passed and HTML remained at frozen SHA-256. Initial read-only packaging finding was corrected by mode normalization only and fully retested. |
| P4-REPRO-004 | PASS | Clean standalone 36/36 and clean browser 30/30, 583 assertions, zero application failures. |
| P4-REPRO-005 | PASS | Static audit plus Chromium/WebKit B9: self-contained runtime, zero application subresource requests, analytics, telemetry, cookies, or remote assets. |
| P4-REPRO-006 | PASS | Static inventory/path/secret audit excludes installed dependencies, browsers, caches, reports, logs, temporaries, local paths, credentials, and secrets. Historical path-bearing transcript remains only in immutable audit source and is superseded publicly. |
| P4-REPRO-007 | PASS | Deterministic `SHA256SUMS` covers every other released file and verifies after final RC1 ZIP extraction; the final ZIP hash is recorded in the detached package manifest. |
| P4-REPRO-008 | PASS | HTML hash is unchanged; `docs/VALIDATION.md` limits carry-forward of Phase 3 automated/manual accessibility evidence to that exact artifact. |
| P4-REPRO-009 | PASS | Corrected RC1 internal-link, GFM-render, and 14-source external-link results are recorded in `LINK_AND_MARKDOWN_CHECK.md`, including the disclosed valid DOI publisher bot challenge. |

## Independent review — 6

| ID | Status | Evidence |
|---|---|---|
| P4-REV-001 | DEFERRED — POST-RELEASE OBJECTIVE | A reported independent pre-publication release/package audit issued a conditional pass, but no independent scientific reviewer identity, competence/conflict declaration, or scientific review record was supplied. |
| P4-REV-002 | DEFERRED — POST-RELEASE OBJECTIVE | The preserved worksheet requests all worked derivations; no external response exists. |
| P4-REV-003 | DEFERRED — POST-RELEASE OBJECTIVE | The worksheet requests generator separation, independent trials, correspondence, and required cases; no external response exists. |
| P4-REV-004 | DEFERRED — POST-RELEASE OBJECTIVE | Exact public wording is available for future claim review; no external review conclusion exists. |
| P4-REV-005 | DEFERRED — POST-RELEASE OBJECTIVE | Implementation and conditional package-audit findings are dispositioned in the correction record; there is no independent scientific-review finding ledger because that review has not occurred. |
| P4-REV-006 | DEFERRED — POST-RELEASE OBJECTIVE | The preserved packet has exact hashes, but no reviewer attestation, date, environment, reviewed-hash declaration, or external conclusion exists. |

## Repository candidate and release gate — 8

| ID | Status | Evidence |
|---|---|---|
| P4-PKG-001 | PASS | Minimal root contains one frozen payload copy, public metadata/docs, selected evidence, and no unexplained duplicate. |
| P4-PKG-002 | PASS | Root contains README, LICENSE, CFF, authorship, release notes, and third-party provenance/notice records. |
| P4-PKG-003 | PASS | Public files consistently identify `v3.0.0-rc1` around the frozen Version 3.0.0 payload, with preparation date, author, license, intended repository identity, and final release date/tag/URL explicitly distinguished. |
| P4-PKG-004 | PASS | All seven frozen HTML/model/build/test/package hashes match the approved manifest after documentation work. |
| P4-PKG-005 | PASS | Corrected repository-ready RC1 ZIP extracts without error, contains one top-level directory, and has internal checksums plus a supplied detached `.zip.sha256` and complete one-to-one outer asset manifest. |
| P4-PKG-006 | PASS | `docs/PUBLICATION_DRY_RUN.md` records description, topics, assets, hosting/DOI choices, LinkedIn copy, and explicit no-publish status. |
| P4-PKG-007 | PASS | All 58 IDs are present exactly once and evidenced honestly: 52 PASS and 6 explicitly deferred human-review objectives. The original all-PASS release rule was superseded by the recorded user governance decision; no review criterion was falsely passed. |
| P4-PKG-008 | PASS | Separate revised gate reviews integrity, rights, claims, review independence limitation, reproducibility, accessibility applicability, checksums, packaging, and findings before issuing an RC1-only verdict. |

## Current totals

| Category | PASS | DEFERRED | Total |
|---|---:|---:|---:|
| Baseline integrity | 8 | 0 | 8 |
| Scientific model and claims | 10 | 0 | 10 |
| Public documentation | 10 | 0 | 10 |
| Rights/provenance/citation | 7 | 0 | 7 |
| Reproducibility/packaging | 9 | 0 | 9 |
| Independent review | 0 | 6 | 6 |
| Repository candidate/gate | 8 | 0 | 8 |
| **Total** | **52** | **6** | **58** |

## RC1 trace verdict

**TRACE COMPLETE FOR `v3.0.0-rc1` — 52 criteria pass and 6 external-human-review criteria remain explicitly deferred as post-release objectives. This does not claim independent review or authorize publication.**
