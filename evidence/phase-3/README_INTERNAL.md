# Predictive Processing Simulation Tool — Version 3

Open `predictive-processing-version-3.html` directly in a modern browser. It is the complete offline distributable and makes no runtime request.

Development verification:

```sh
npm ci
npm run build
npm test
PHASE3_BROWSER_ENGINES=Chromium,WebKit npm run test:browser
```

The final evidence set passes the standalone suite (36/36), corrected Chromium/WebKit suite (30/30), six human accessibility/visual/claims checks, and all 90 binding acceptance criteria. Phase 3 is implementation-gate approved. See `PHASE_3_TEST_OUTPUT.txt`, `PHASE_3_ACCEPTANCE_TRACEABILITY.md`, and `PHASE_3_IMPLEMENTATION_GATE_REVIEW.md` for the exact evidence and disclosed platform limits.

The `planning/` directory contains the six unchanged binding Phase 3 planning documents. The `baseline/` directory contains the exact supplied Phase 2 archive for audit reproduction.
