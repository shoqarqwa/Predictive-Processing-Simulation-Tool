# Phase 5 Acceptance Traceability

**Date:** 2026-08-04  
**Scope:** Section 11 of the binding Phase 5 specification plus the separate human checks required by Section 10

| # | Required regression evidence | Status | Evidence |
|---:|---|---|---|
| 1 | Standalone model hash unchanged | PASS | P5-A; final hash `0138bf…7406` |
| 2 | Normalized embedded model equality | PASS | P5-B; 31,464 exact bytes; 500 exact parity cases |
| 3 | Inherited Phase 1–3 scientific tests pass | PASS | Phase 1 9/9; Phase 2 22/22; Phase 3 36/36 |
| 4 | Full-precision Simple/Advanced parity | PENDING | Current post-correction browser rerun blocked |
| 5 | Repeated switching preserves all required state | PENDING | Current post-correction browser rerun blocked |
| 6 | Playback pauses with no extra step | PENDING | Current post-correction browser rerun blocked |
| 7 | Hidden controls leave tree/tab order and recover state | PENDING | Current post-correction browser rerun blocked |
| 8 | Simple Generate consumes exactly one draw | PENDING | Current post-correction browser rerun blocked |
| 9 | Simple movement equals analytical posterior, not optimizer step | PASS | P5-D and P5-B |
| 10 | Footer unobscured at every viewport and zoom | PENDING | Current browser rerun blocked; actual 200% zoom remains human |
| 11 | Zero runtime network requests | PENDING | Current post-correction browser rerun blocked |
| 12 | Public claims stay within educational scope | PASS | P5-G; inherited V/AJ claim safeguards |

**Section 11 total for current HTML:** 5 PASS, 7 PENDING, 0 FAIL.

## August 4 feedback criteria

| Requirement | Status | Evidence |
|---|---|---|
| Responsive 16–48px gutters without width cap | PENDING | Source P5-F/H PASS; browser rerun blocked |
| Retain y/graphs after `sigmaS` and `xStar` changes | PENDING | Initial Chromium P5-B10 PASS; current post-tooltip-fix hash not rerun |
| No PRNG consumption on those changes | PENDING | Initial Chromium P5-B10 PASS; final rerun blocked |
| Correct retained-y posterior after `sigmaS` | PENDING | Initial Chromium P5-B10 PASS; final rerun blocked |
| `xStar` leaves posterior unchanged | PENDING | Initial Chromium P5-B10 PASS; final rerun blocked |
| Simple/Advanced numerical parity | PENDING | Current browser rerun blocked |
| Tooltip hover/focus/click/touch/Escape | PENDING | Defect corrected after initial run; rerun blocked |
| Tooltip/mobile containment and overflow | PENDING | Expanded test present; rerun blocked |
| Frozen model hash and normalized equality | PASS | P5-A/P5-B; `0138bf…7406` |

## Historical Section 10 automated evidence

- The superseded pre-feedback HTML passed Simple and Advanced at all five viewports. That result is not promoted to the current HTML.
- For that superseded HTML, document/body reflow, element bounds, footer behavior, focus recovery, keyboard radios, reduced-motion emulation, forced-color focus, runtime isolation, and automated WCAG checks passed.
- For that superseded HTML, axe reported zero unadjudicated violations in the audited states.

## Section 10 human evidence still required

The seven items in `PHASE_5_MANUAL_VISUAL_ACCESSIBILITY_CHECKLIST.md` remain PENDING. No human screen-reader, actual-zoom, full keyboard, grayscale, OS high-contrast, OS reduced-motion, or complete visual-state result has been claimed.
