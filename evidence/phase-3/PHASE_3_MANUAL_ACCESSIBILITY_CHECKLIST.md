# Phase 3 Manual Accessibility Checklist

**Status:** complete — 6/6 PASS on 2026-08-02  
**Platform disclosure:** user-executed on macOS using Chrome for keyboard/zoom checks, Safari with VoiceOver for the screen-reader check, and macOS accessibility display settings for contrast/color/motion checks. Exact OS and manual-browser version numbers were not reported.  
**Rule:** results below record the evidence actually supplied; missing version metadata is disclosed rather than inferred.

1. **Keyboard operation and focus — PASS.** The user traversed the completed Chrome artifact by keyboard in direct/simulation modes and both dynamics views, exercised validation, observation generation, dynamics controls, and batch sizes, and reported that all controls, focus behavior, and actions worked.

2. **Screen reader — PASS.** The user repeated the critical flows with VoiceOver on macOS/Safari and reported that headings, names, values, radio states, validation errors, result announcements, quiet Play behavior, and chart alternatives worked correctly.

3. **Actual 200% zoom and reflow — PASS.** The user inspected the Chrome artifact at actual 200% zoom across modes, views, errors, results, and batch output and reported that the UI worked without overlap, clipping, lost controls, or required horizontal page scrolling. The automated B1/B13 matrix separately covered 320×568 CSS pixels.

4. **Grayscale, high contrast, and visual review — PASS.** After enabling macOS Increase contrast and Differentiate without color and checking narrow/wide layouts, the user reported that both views, states, lines, markers, controls, focus, errors, and data remained legible, distinguishable, and usable. B1/B13 supplied the exact four-viewport automated state matrix.

5. **Reduced motion — PASS.** With the macOS reduced-motion preference enabled, the user exercised Play/Pause/Step/view switching and reported no distracting motion, flashing, responsiveness problem, or scientific-state change. B7 independently passed emulated reduced-motion and live-region checks in both engines.

6. **Prohibited-claims semantic review — PASS.** The user reviewed the completed public artifact and confirmed that it makes no claims of biological realism, neural implementation, psychological diagnosis, psychedelics, active inference, or learning across trials.

These PASS results are based on the named human procedures, not source inspection or emulation alone.
