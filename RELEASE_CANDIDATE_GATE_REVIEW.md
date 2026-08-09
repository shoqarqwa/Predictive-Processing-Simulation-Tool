# v3.0.0-rc2 release-candidate gate review

**Gate date:** 2026-08-09  
**Candidate:** `v3.0.0-rc2`  
**Repository target:** `shoqarqwa/predictive-processing-simulation-tool`  
**Automated gate:** PASS — 147/147 mandatory cases and 1,212,584 assertions  
**Independent external human scientific review/validation:** not performed; deferred post-release objective

## Executive finding

The complete inherited scientific and browser regression suites pass after the focused tooltip touch-interaction correction. The corrected isolated `P5-B11` test passed ten consecutive Chromium/WebKit repetitions. The candidate is ready for packaging and public pre-release publication as a transparent educational release candidate, subject to successful package-integrity and GitHub post-publication verification.

This gate is automated implementation and release-engineering evidence. It is not peer review, independent scientific validation, empirical validation of predictive processing, biological or clinical validation, proof of educational effectiveness, or comprehensive manual accessibility review.

## Tooltip correction

The failed raw-coordinate touch interaction targeted `<html>` because the button was outside the 320×568 viewport; it did not represent a genuine tap. A second mixed-input test left the mouse over a control while keyboard scrolling moved a tooltip beneath it, allowing a legitimate hover transfer before containment measurement. The corrected test uses trusted, in-view locator taps in touch-enabled Chromium and WebKit contexts, moves the mouse away before keyboard-only containment checks, and measures the exact rendered tooltip referenced by the active button.

Production tooltip state now synchronizes hover, focus, click pinning, and explicit dismissal. One genuine tap opens; a second tap closes; another button transfers the open state; outside input and Escape close; WebKit focus restoration cannot immediately reopen the dismissed tooltip. No timing delay, global click suppression, touch-only competing handler, or scientific-state access was introduced.

## Automated results

| Suite group | Result | Assertions |
|---|---:|---:|
| Phase 1, 2, 3, and 5 standalone acceptance | 75/75 | 1,210,966 |
| Phase 2, frozen Phase 3, and Phase 5 Chromium/WebKit browser suites | 72/72 | 1,618 |
| **Mandatory total** | **147/147** | **1,212,584** |

The corrected isolated `P5-B11` gate passed 20/20 engine-cases and 1,800 assertions across ten consecutive two-engine runs. Tested states reported zero axe violations, zero application subresource requests, and zero console warnings or errors.

## Scientific and artifact preservation

- `phase-3-model.js`, the immutable Phase 3 model, and the normalized embedded executable model are byte-identical at SHA-256 `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`.
- The normalized embedded executable model remains exactly 31,464 bytes.
- The corrected RC1 ZIP remains unchanged at SHA-256 `e73549ce8ea95ff2bba3ee94619e963379735d242e0a78a95d3acb1ae4cf0f89`.
- The Apache License 2.0 text remains canonical at SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`.
- Tooltip code does not read, modify, or consume simulation state, generator state, batch state, trajectory state, or randomness.

## Human checks still deferred

New manual checks for actual 200% zoom, VoiceOver/NVDA or other assistive technologies, grayscale, OS-level high contrast/differentiate-without-color, OS-level reduced motion, and broad device/browser combinations remain deferred. The user-reported manual interface acceptance is not represented as independent review or comprehensive accessibility testing.

## Gate verdict

**PASS — v3.0.0-rc2 automated audit gate closed; approved for integrity packaging and public pre-release publication.**

This verdict applies only to the exact RC2 candidate and its recorded automated evidence. It does not designate a final stable release or complete the deferred human checks.
