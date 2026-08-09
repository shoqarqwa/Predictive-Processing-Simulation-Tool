# Independent review

## Current status

**INDEPENDENT SCIENTIFIC/HUMAN VALIDATION NOT PERFORMED — POST-RELEASE OBJECTIVE.** A reported independent pre-publication release-documentation/package audit issued a conditional pass, and its specified corrections were implemented. That limited audit does not satisfy or imply independent scientific, educational, or claim-boundary review.

The implementation agent does not claim independence and cannot satisfy the six review criteria. The user explicitly revised Phase 4 governance so this disclosed limitation does not block a transparent educational release candidate. The criteria remain `DEFERRED — POST-RELEASE OBJECTIVE`, not passed. See [`PHASE_4_GOVERNANCE_REVISION.md`](../PHASE_4_GOVERNANCE_REVISION.md).

## Required reviewer

At least one person who did not implement Version 3 must disclose relevant competence, independence, and conflicts. The reviewer must be able to assess scalar Gaussian inference and numerical optimization. One reviewer may also cover technical reproducibility and educational interpretation if that competence is disclosed.

## Required review scope

The reviewer must receive the exact review-candidate ZIP and SHA-256, its `SHA256SUMS`, the frozen equations and claim register, the pure and embedded model, the clean standalone/browser transcript, and the worksheet in `evidence/review/INDEPENDENT_REVIEW_WORKSHEET.md`.

The review must include independent derivations or calculations for:

- the prior, likelihood, posterior mean, and posterior variance;
- objective, derivative, curvature, unique minimizer, and completed-square identity;
- update equivalence, stability interval, closed form, objective contraction, residual, and stopping rule;
- generator/inference separation and independent-trial semantics;
- default, equal-uncertainty, precision-extreme, coincident-mean, and outlier cases;
- equation-to-code and standalone-to-embedded correspondence;
- public README, release-note, and LinkedIn claim boundaries; and
- clean-package execution using the documented commands.

## Finding ledger requirements

Every finding must include severity, evidence, owner, disposition, and retest status. No release-blocking finding may remain open. A general endorsement without worked checks is insufficient.

## Exact-hash closure

Any future completed external record must identify:

- reviewer name and declaration;
- review date and environment;
- exact review-candidate ZIP name and SHA-256;
- reviewed public-document and frozen-payload hashes;
- conclusions classified as scientific, technical, educational, or limited/unknown; and
- all findings and closure evidence.

If the review record is incorporated into a final ZIP, the reviewer must additionally confirm the final ZIP hash or confirm that the only post-review changes are the verbatim review record, checksum/gate updates, and packaging metadata, with all reviewed payload and public-document hashes unchanged.

The pre-revision review packet is preserved outside this public RC tree at the exact hashes recorded in the governance revision. Its uncompleted response template must never be represented as reviewer evidence.
