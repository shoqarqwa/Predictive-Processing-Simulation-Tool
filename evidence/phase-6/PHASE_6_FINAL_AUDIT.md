# Phase 6 final automated audit

**Date:** 2026-08-09  
**Candidate:** `v3.0.0-rc2` public pre-release  
**Repository target:** `shoqarqwa/predictive-processing-simulation-tool`

## Verdict before packaging

All mandatory automated scientific, interface, browser, accessibility, responsive-layout, reduced-motion, overflow, focus, keyboard, and runtime-network checks pass.

- Standalone suites: 75/75 cases; 1,210,966 assertions; zero failures.
- Chromium/WebKit suites: 72/72 cases; 1,618 assertions; zero failures.
- Total mandatory automated gate: 147/147 cases; 1,212,584 assertions; zero failures.
- Corrected isolated `P5-B11`: 10 consecutive two-engine runs; 20/20 engine-cases; 1,800 assertions; zero failures.

## Scientific preservation

- `phase-3-model.js`: `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`.
- Immutable Phase 3 model: same hash.
- Model inside corrected RC1 ZIP: same hash.
- Normalized RC2 embedded executable model: exactly equal, 31,464 bytes.
- Corrected RC1 ZIP: `e73549ce8ea95ff2bba3ee94619e963379735d242e0a78a95d3acb1ae4cf0f89`, unchanged before and after Phase 6 work.

The scalar equations, analytical posterior, observation generator, seeded PCG32/Box–Muller stream, independent-trial semantics, update rule, stability boundary, and convergence behavior remain unchanged. Tooltip code has no model, generator, batch, trajectory, or randomness dependency.

## Tooltip root-cause closure

The initial touch test used off-viewport raw coordinates and never reached the button. The corrected test uses genuine trusted locator taps in touch-enabled Chromium and WebKit contexts. A separate mixed mouse/keyboard race allowed scroll-induced hover to transfer the global open tooltip during containment measurement; the test now moves the pointer away and verifies the focused button's exact referenced tooltip.

The application uses one synchronized state model for hover, focus, click pinning, and dismissal. First tap opens, second tap closes, tapping another button transfers, outside tap closes, Escape closes without WebKit focus-reopen, and keyboard/mouse behavior remains functional.

## Automated evidence limits

Automated testing is not independent human review, peer review, scientific validation, clinical validation, or full manual accessibility testing. Actual 200% zoom, new screen-reader/assistive-technology review, grayscale, OS-level contrast/differentiate-without-color, OS-level reduced motion, and broader manual device/browser testing remain deferred post-release objectives.
