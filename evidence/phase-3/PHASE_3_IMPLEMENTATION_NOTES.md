# Phase 3 Implementation Notes

**Version:** 3.0.0  
**Date:** 2026-08-02  
**Baseline:** immutable approved Phase 2 archive

## Outcome

Version 3 formalizes the inherited recurrence as normalized precision-weighted gradient descent on the approved scalar quadratic negative-log-posterior objective. It retains the analytical posterior as the reference solution, preserves the Phase 2 direct/simulation/batch behavior, and adds an objective-landscape view and full active-step diagnostics.

The implementation uses one authoritative update path:

`muNext = mu + alpha / (piP + piS) * [piS * (y - mu) + piP * (muP - mu)]`.

The implementation tests, but does not separately implement, its algebraic equivalent `mu + alpha * (muPost - mu)`. The raw gradient step `eta = alpha / (piP + piS)` is derived inside the pure model and is neither user-controllable nor independently stored.

## Architecture

- `phase-3-model.js` is the authoritative pure calculation and render-data layer.
- `predictive-processing-version-3.html` contains UI state, input parsing, event orchestration, formatting, and canvas drawing; it receives all scientific values and sample data from the pure model.
- `build-phase-3.js` mechanically embeds the model source into the single-file distributable.
- `phase-3-acceptance.test.js` ports inherited A–V and adds W–AJ.
- `phase-3-browser.test.js` defines the Chromium/WebKit interaction, WCAG, responsive, live-region, network, console, and performance evidence. The corrected locked suite passed 30/30 cases with 583 assertions and zero failures on the user's Mac.

## Pure Phase 3 model responsibilities

The model computes objective components, total objective, the analytical minimum, direct and completed-square objective gaps, derivative, curvature, sensory/prior residuals, weighted prediction-error contributions, the normalized step, the equivalent posterior-relaxation value, update increment, residual, convergence state, closed-form estimates, objective-gap contraction, estimate-trajectory render data, and objective-curve render data.

Objective samples include every required marker exactly (`muP`, `y`, `muPost`, current and next estimates), use enough segments for smooth rendering, and do not clamp finite generated observations. The model retains full JavaScript `Number` precision; the UI formats only at display boundaries.

## Preserved behavior

- scalar linear-Gaussian inference and analytical posterior;
- direct-mode defaults and unchanged estimate trajectory;
- Phase 2 PCG32 and Box–Muller generator state, fixtures, caching, reset, and open-interval rules;
- independent analytical batch rows at 100, 1,000, and 10,000 trials;
- no iterations, trajectories, sequential updates, learning, or shared posterior state in batch rows;
- blank-safe validation, unbounded finite generated observations, and offline single-file operation;
- existing distribution, error, precision, estimate, controls, explanations, sources, and limitations.

## Dynamics presentation

The native radio fieldset offers exactly “Estimate by iteration” and “Objective and update.” Switching it changes presentation only. The objective view shows total and component curves plus non-color-redundant current, next, and target markers. The associated semantic table exposes the selected view, convergence state, current/target/next values, contributions, derivative, curvature, `alpha`, derived `eta`, increment, objectives, gap, and residual.

Step, Play, Pause, Reset trajectory, and Run to convergence retain one update route. The residual threshold remains `r_k < 10^-6`, and Run is bounded at 10,000 steps with a warning rather than a false convergence claim.

## Scope boundaries

Version 3 does not introduce hierarchy, learning across trials, active inference, action selection, neural implementation, biological realism, psychological or clinical interpretation, psychedelic framing, publishing, deployment, runtime dependencies, or GitHub Actions. The public text identifies `F` as a quadratic negative-log-posterior objective, not as general variational free energy.

## Evidence closure

The pure Node suite and immutable inherited suites executed successfully. Browser execution was initially unavailable in the implementation environment, so no result was claimed there. The user subsequently installed the lockfile dependencies and Playwright engines and ran the corrected suite on macOS: Node v26.3.0, Playwright 1.62.1, axe-core 4.12.1, Chromium 151.0.7922.34, and WebKit 26.5. The result was 30/30 cases, 583 assertions, and zero failures, including zero axe violations, offline/network and console cleanliness, responsive states, keyboard automation, live-region behavior, reduced motion, 10,000-trial performance, and rapid-state stress.

The user also completed the six human procedures: keyboard/focus, VoiceOver on Safari, actual Chrome 200% zoom/reflow, contrast/color/responsive visual review, OS-level reduced motion, and prohibited-claims semantic review. All were reported PASS. Exact manual OS/browser version numbers were not supplied and are not invented.

The first browser run exposed a B14 harness setup defect: it entered the empty simulation state, where dynamics controls are intentionally hidden, and then attempted to click a hidden radio. B14 now creates one simulation observation before the rapid switching loop. The application HTML and scientific model were not changed for this correction.

## Historical baseline disclosure

The immutable archive contains Phase 2 gate records written before the user completed its four manual accessibility checks. The task authority designates Phase 2 as approved. Those historical records were preserved byte-for-byte; Version 3 does not “correct” or regenerate them.
