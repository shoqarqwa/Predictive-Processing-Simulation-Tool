# Phase 3 Changelog

**Version:** 3.0.0  
**Date:** 2026-08-02

## Preserved from Phase 2

- Unchanged scalar linear-Gaussian analytical posterior and direct-mode golden values.
- Numerically unchanged inherited estimate recurrence and trajectory.
- Direct and simulation modes, deterministic generator, independent analytical batches, validation behavior, and all Phase 1/2 source safeguards.
- Offline, self-contained HTML with no runtime dependency or network asset.

## Formalized inherited dynamics

- Defined the approved quadratic objective and its sensory/prior components.
- Made the inherited recurrence authoritative as normalized precision-weighted gradient descent.
- Derived `eta = alpha / (piP + piS)` without adding control or mutable state.
- Verified exact equivalence to posterior relaxation, closed-form convergence, stability boundaries, and objective-gap contraction.
- Retained production `alpha` range `0.05` through `1` and the inherited residual rule.

## New diagnostics and presentation

- Added pure objective minimum, gap, derivative, curvature, residual, weighted-error contribution, closed-form, active-step, and render-data APIs.
- Added native estimate/objective dynamics view selection.
- Added objective total/component curves, update markers, non-color cues, and a complete semantic diagnostics table.
- Added visible equations, convergence explanation, controlled terminology, authoritative sources, and all 16 Phase 3 limitations.
- Added Version 3 acceptance W–AJ and a dedicated Chromium/WebKit browser suite.

## Evidence status

Immutable baseline, inherited Node suites, deterministic build, and Version 3 standalone acceptance pass. The user-executed Chromium/WebKit suite passes 30/30 cases with 583 assertions and zero failures; all six human accessibility/visual/claims checks also pass. Traceability is 90/90 PASS and the Phase 3 implementation gate is approved.

## Gate-closure corrections

- Corrected B14 test setup to generate one simulation observation before rapidly switching modes and dynamics views. The prior harness tried to click a control that the empty simulation state intentionally hides; no application or scientific-model change was required.
- Normalized packaged file permissions so the development-only build can overwrite the generated HTML after extraction on macOS.
- Updated the evidence, checklist, traceability, README, and implementation-gate records. Historical Phase 2 files and all six binding Phase 3 planning documents remain byte-for-byte unchanged.
