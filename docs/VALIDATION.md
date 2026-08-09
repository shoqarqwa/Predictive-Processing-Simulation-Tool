# Validation and reproducibility evidence

## Evidence scope

The evidence verifies this software relative to the declared scalar linear-Gaussian model and exact release hashes. It does not constitute independent human review, peer review, empirical validation of predictive processing, biological or clinical validation, validated educational effectiveness, or full manual accessibility testing.

## RC2 scientific identity

| Item | RC2 SHA-256 or result |
|---|---|
| `phase-3-model.js` | `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406` |
| immutable Phase 3 model | `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406` |
| normalized embedded executable model | same 31,464 bytes and SHA-256 |
| RC2 HTML before metadata packaging | `d4697b8e2213f5ec42d3fd271c745a20c2a9affb6ffbd30ecda26927c703e71f` |
| corrected Phase 5 browser test | `f58f5bd24fdda8c76b37de7a9782f9c540869efdaaa4ad206aa808fc64852500` |
| canonical Apache License 2.0 | `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30` |

The normalized text inside `<script id="model-core">` is byte-for-byte equal to `phase-3-model.js`. The tooltip correction changes interface event state only. It does not call or modify model, simulation, generator, batch, trajectory, or randomness functions.

## Phase 6 automated gate

Environment: macOS arm64, Node.js 26.3.0, Playwright 1.62.1, axe-core 4.12.1, Chromium 151.0.7922.34, and WebKit 26.5.

| Suite | Result | Assertions |
|---|---:|---:|
| Phase 1 acceptance | 9/9 | 6,594 |
| Phase 2 acceptance | 22/22 | 76,038 |
| Phase 3 acceptance | 36/36 | 1,124,730 |
| Phase 5 acceptance | 8/8 | 3,604 |
| Phase 2 Chromium/WebKit browser | 20/20 | 425 |
| Frozen Phase 3 Chromium/WebKit browser | 30/30 | 583 |
| Phase 5 Chromium/WebKit browser | 22/22 | 610 |
| **Mandatory total** | **147/147** | **1,212,584** |

The corrected isolated `P5-B11` gate also passed 10 consecutive runs in each engine: 20/20 engine-cases and 1,800 assertions.

The browser suites cover automated WCAG/axe checks, keyboard and focus behavior, responsive reflow and overflow, footer obstruction, reduced motion, forced-color focus, tooltip hover/focus/click/genuine-touch interactions, state preservation, deterministic randomness, and runtime-network isolation. Tested states reported zero axe violations, zero application subresource requests, and zero console warnings/errors.

## Tooltip diagnosis evidence

The original raw-coordinate touch test attempted to tap buttons whose initial bounding boxes were at approximately `y=772` and `y=950` in a 568px-high viewport. Trusted Chromium and WebKit events therefore targeted `<html>`, not the buttons. RC2 uses Playwright locator taps in a `hasTouch: true` context, which scroll targets into view and produces trusted touch/pointer/click events.

The intermittent containment failure was a mixed-input race: selecting Advanced with a mouse left the pointer over the radio; later keyboard-driven scrolling moved a tooltip button beneath that stationary pointer and legitimately transferred hover state. The test now moves the pointer to a safe edge after each mode selection and measures the exact tooltip referenced by the focused button's `aria-describedby`.

The application now synchronizes hover, focus, click-pinning, and explicit dismissal state. A genuine tap opens, a second tap closes, tapping another tooltip transfers state, and outside pointer-down or Escape closes. Escape restores focus before final dismissal so WebKit cannot reopen the tooltip through the resulting `focusin`.

## Reproduction commands

From the repository root:

```sh
npm ci
npx playwright install chromium webkit
npm run build
node phase-1-acceptance.test.js
node phase-2-acceptance.test.js
node phase-3-acceptance.test.js
node phase-5-acceptance.test.js
PHASE3_BROWSER_ENGINES=Chromium,WebKit node phase-3-browser.test.js
PHASE5_BROWSER_ENGINES=Chromium,WebKit node phase-5-browser.test.js
```

The immutable Phase 1 and Phase 2 suites reside in the preserved historical baselines rather than the public RC2 root. Their Phase 6 results are recorded above and in `evidence/phase-6/PHASE_6_FINAL_AUDIT.md`.

## Human checks still deferred

The user reported manual acceptance of the revised interface. That acceptance is not represented as independent review or comprehensive accessibility testing. New manual checks for actual 200% zoom, VoiceOver/NVDA or other assistive technologies, grayscale, OS-level high contrast/differentiate-without-color, OS-level reduced motion, and broad device/browser combinations remain deferred.

Historical Phase 3–5 evidence is retained for provenance. Its earlier conclusions remain bounded to the exact artifacts, procedures, and environments recorded there.
