# Phase 4 provenance and dependency audit

**Audit date:** 2026-08-02  
**Scope:** frozen Version 3 application/model/test payload, public release metadata, and development-only dependencies.

## PCG32 determination

The `nextUint32` and `PCG32` operations are structurally equivalent to the official PCG minimal C implementation: the same multiplier, 64-bit state transition, XSH-RR shifts and rotation, stream increment, and two-step seeding sequence are present. The Phase 2/3 evidence also explicitly identifies the generator as PCG32 XSH-RR and cites the official reference.

Because the source history does not prove a wholly independent implementation, the release treats these functions conservatively as an Apache-2.0 JavaScript adaptation rather than claiming that only an uncopyrightable algorithm was used. The project license is Apache-2.0 throughout, and `THIRD_PARTY_NOTICES.md` preserves Melissa E. O'Neill's PCG attribution and the official source links.

## Box-Muller determination

The normal-draw code expresses the standard Box-Muller equations using project-specific JavaScript state and pair caching. The primary paper is cited. No separately distributed Box-Muller source library or copied reference source file was identified.

## Other application and test code

The rights holder explicitly confirmed ownership or licensing authority for all original, non-third-party material. Static inspection found no additional bundled library banner, vendored source tree, minified dependency, remote runtime script, remote font, or external stylesheet. Scholarly citations in the HTML and documentation are references, not bundled code.

## Development dependency inventory

The immutable lockfile pins `axe-core` 4.12.1 (MPL-2.0), `playwright` 1.62.1 (Apache-2.0), `playwright-core` 1.62.1 (Apache-2.0), and optional `fsevents` 2.3.2 (MIT). These packages are development-only. They are installed for clean verification and excluded from the release tree/ZIP; the offline HTML does not reference them at runtime.

## License-text correction

The root `LICENSE` was compared byte-for-byte with the official Apache License 2.0 text downloaded from `https://www.apache.org/licenses/LICENSE-2.0.txt`; both have SHA-256 `cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30`. The earlier substituted Microsoft Corporation and Google Inc. appendix statements are absent. Adam Asmaeil's copyright statement and Melissa E. O'Neill/PCG attribution remain in `AUTHORS.md` and `THIRD_PARTY_NOTICES.md`, where they belong.

## Conclusion

Provenance and the selected Apache-2.0 strategy are compatible for candidate preparation, provided the PCG notice remains present and the release continues to exclude installed dependencies. This is a release-engineering determination, not legal advice.
