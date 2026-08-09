# v3.0.0-rc2 release notes

**Status:** public pre-release; transparent, unreviewed educational release candidate; not a final release.  
**Release date:** 2026-08-09.  
**Repository:** [shoqarqwa/predictive-processing-simulation-tool](https://github.com/shoqarqwa/predictive-processing-simulation-tool).  
**Tag:** `v3.0.0-rc2`.

## What RC2 contains

RC2 provides the accepted Phase 5 Simple/Advanced interface for the Version 3 scalar linear-Gaussian educational model. It includes responsive margins, the revised hero, retained generated-observation behavior and provenance, accessible question-mark tooltips, scientific-scope wording, and the responsive developer/licensing footer.

The final audit corrected tooltip interaction state without changing the scientific model. Hover, keyboard focus, mouse click, genuine touch tap, second-tap close, transfer between tooltip buttons, outside dismissal, and Escape dismissal share one state model. The browser test now uses genuine in-view locator taps instead of off-viewport raw coordinates and directly verifies each focused button's referenced tooltip before measuring containment.

## Scientific preservation

`phase-3-model.js` remains byte-identical to the approved frozen baseline at SHA-256 `0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406`. The normalized executable model embedded in the HTML is exactly the same 31,464 bytes.

The scalar equations, analytical posterior, observation generator, PCG32/Box–Muller seeded randomness, independent one-observation trials, update rule, stability boundary, and convergence behavior are unchanged. Interface switching consumes no randomness and preserves state. Retained observations remain active when `σs` or `x*` changes; changing `σs` recomputes inference from the retained observation, while changing only `x*` does not change the posterior.

## Automated verification

- Standalone acceptance suites: 75/75 cases; 1,210,966 assertions; zero failures.
- Chromium/WebKit browser suites: 72/72 cases; 1,618 assertions; zero failures.
- Total mandatory automated gate: 147/147 cases; 1,212,584 assertions; zero failures.
- Corrected isolated tooltip gate: 10 consecutive two-engine runs, 20/20 engine-cases and 1,800 assertions.
- Automated axe checks reported zero violations in the tested states.
- Runtime checks reported zero application subresource requests, telemetry, frameworks, external assets, or console errors.

These checks verify the implementation relative to its declared model. They do not constitute independent human review, peer review, scientific or clinical validation, validated educational effectiveness, or full manual accessibility testing.

## Deferred objectives and publication boundaries

Independent external human scientific review remains a post-release objective. New manual checks for actual 200% zoom, assistive technologies, OS-level contrast/differentiate-without-color behavior, OS-level reduced motion, and broad device/browser coverage remain deferred and are not represented as completed.

GitHub Pages and GitHub Actions are not enabled. No DOI or Zenodo deposit is created, and no LinkedIn post is made. Outside contributions are not accepted initially; GitHub Issues may be used for feedback.
