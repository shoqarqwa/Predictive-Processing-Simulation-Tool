# Phase 4 release-governance revision

**Decision date:** 2026-08-02  
**Decision source:** explicit user instruction; not inferred by the implementation agent.

## Revised rule

The original Phase 4 plan made completed independent external human review a release-candidate blocker. The user has confirmed that no external human reviewer is available and has explicitly revised that governance rule:

- external human review is a documented post-release objective, not a blocker for a transparent educational release candidate;
- no independent external human review may be fabricated, implied, or marked complete;
- the completed exact-hash review packet must be preserved for future use;
- the artifact must be labeled `v3.0.0-rc1`, not a final or peer-reviewed release;
- the absence and resulting evidence limitation must be prominent in the README, validation record, traceability record, and gate verdict; and
- publication remains a separate action and is not authorized by this revision.

## Reassessment of the 13 formerly pending criteria

Four scientific/documentation criteria (`P4-SCI-003`, `P4-SCI-009`, `P4-DOC-003`, and `P4-DOC-010`) were pending solely because the former rule required an external person to repeat or confirm work already supported by derivations, tests, walkthroughs, and bounded-claim audits. Under the revised rule, their substantive requirements can be satisfied by the existing evidence and the repeated RC1 verification. They may be marked `PASS`, but no independent-review claim attaches to those passes.

The six independent-review criteria (`P4-REV-001` through `P4-REV-006`) genuinely require an external person. They remain unmet and are classified `DEFERRED — POST-RELEASE OBJECTIVE`; they are neither passed nor silently waived. Under the revised rule, this disclosed status does not block an educational release candidate.

The three final packaging/gate criteria (`P4-PKG-005`, `P4-PKG-007`, and `P4-PKG-008`) are not external-review activities. They may pass only after the RC1 archive, checksums, complete 58-ID trace, and separate revised gate record are successfully completed.

## Preserved future-review packet

The pre-revision packet remains outside the public RC tree, unchanged:

| File | SHA-256 |
|---|---|
| `predictive-processing-simulation-tool-3.0.0-review-candidate.zip` | `7b9f23b78644320feac54e5c6c20ae1dd6b70a9d61b53d4adef9824b55eebb53` |
| `REVIEW_PACKET_MANIFEST.txt` | `8c9f1b754569a83aafe2035e21b5a011b59f711765c6d1e5247df92df505a414` |
| `EXTERNAL_REVIEW_RESPONSE.md` | `9e0e72c7b91a0a7c42600386c15d37ecdf25a9282d0c62d3c8d8c515d1f0e7ee` |

The blank response template is not evidence that a review occurred. A future external reviewer must tie any completed review to the exact hashes actually reviewed.

## Claim boundary

Approval of `v3.0.0-rc1` means only that it is a transparently disclosed, reproducible educational release candidate relative to the declared scalar Gaussian software model. It does not mean peer review, independent validation, empirical validation of predictive processing, biological validity, clinical suitability, universal accessibility, or demonstrated educational effectiveness.

## Subsequent pre-publication package audit

The user later reported that an independent pre-publication release-documentation/package audit issued a `CONDITIONAL PASS`. Its specified license, model-parity wording, detached-checksum, and durable-publication-wording corrections are recorded in `evidence/phase-4/PREPUBLICATION_AUDIT_CORRECTIONS.md`. Because no independent scientific reviewer record or worked scientific review was supplied, this limited audit does not change the six deferred `P4-REV` criteria or the unreviewed scientific status of the educational RC.
