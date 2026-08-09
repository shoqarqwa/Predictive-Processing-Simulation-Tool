# Static package audit

**Audit date:** 2026-08-02

## Inventory exclusions

The corrected candidate contains no symlink and no directory named `node_modules`, `browser-binaries`, `playwright-report`, `test-results`, `.cache`, or `__pycache__`. It contains no `.log`, `.DS_Store`, temporary, or editor-swap file. Forty-one pre-checksum files were audited; the final corrected tree contains 42 files including `SHA256SUMS`.

The new Phase 4 clean transcript supersedes the historical Phase 3 test-output copy for public reproducibility. The historical file remains unchanged in the immutable source archive; it is excluded from the public candidate because its recorded commands contain obsolete absolute implementation paths.

## Path and secret scan

All candidate files were checked for current-user paths, home-directory paths, implementation-root paths, file URLs, drive-style absolute paths, private keys, access tokens, cloud keys, password assignments, authorization headers, API-key assignments, and secret assignments. Result: zero actionable matches.

## Runtime scan

The HTML resource inventory contains one resource reference, the local data URL `data:,` used for the favicon. Result:

- remote runtime assets: 0;
- remote scripts: 0;
- remote fonts or stylesheets: 0;
- analytics/tracker signatures: 0;
- cookie-access signatures: 0;
- local/session storage signatures: 0.

The clean Chromium/WebKit B9 run independently recorded zero application subresource requests and zero console warnings/errors.

## Development dependency boundary

The lockfile installs four development packages during verification. Installed packages and Playwright browser binaries are excluded from the release candidate. No development dependency is referenced by the offline HTML at runtime.

## Result

PASS — the final RC1 inventory is path-clean, secret-clean, free of installed dependencies and generated reports, and self-contained at runtime. The same exclusions and checksum verification passed after final ZIP extraction.
