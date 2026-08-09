# External independent-review worksheet

This worksheet must be completed by a person who did not implement Version 3. The implementation agent must not complete or sign it.

## Reviewer declaration

- Reviewer name:
- Review date:
- Relevant qualifications/competence:
- Relationship to the author/project:
- Confirmation that the reviewer did not implement Version 3:
- Conflicts of interest or `none`:
- Review environment, including OS, architecture, Node, Playwright, Chromium, and WebKit versions:

## Exact reviewed package

- ZIP filename:
- ZIP SHA-256:
- `SHA256SUMS` verification result:
- Frozen HTML SHA-256:
- Pure model SHA-256:
- Embedded model SHA-256 and byte-parity result:
- README SHA-256:
- Model/limitations SHA-256:
- Validation SHA-256:
- Release notes SHA-256:
- LinkedIn brief SHA-256:

## Independent scientific checks

For each item, show a derivation, worked calculation, or independently generated comparison. Do not answer only “looks correct.”

1. Prior and likelihood:
2. Posterior mean and variance:
3. Objective as negative log posterior up to a constant:
4. Derivative and positive constant curvature:
5. Unique minimizer and completed-square identity:
6. Raw-step and posterior-relaxation update equivalence:
7. Stability interval, UI subset, closed form, and objective contraction:
8. Residual threshold and 10,000-step stopping convention:

## Generator and trial checks

1. PCG32/Box-Muller behavior and reproducibility fixtures:
2. Generator truth/metadata isolation once `y` is fixed:
3. Independent rather than sequential trial semantics:
4. Default golden case:
5. Equal-uncertainty case:
6. Precision-extreme cases:
7. Coincident-means case:
8. Outlier-observation case:

## Correspondence and communication checks

1. Equations versus pure model:
2. Pure model versus embedded model:
3. README and model document scope:
4. Release notes and LinkedIn wording:
5. Prohibited biological, neural, psychological, clinical, psychedelic, active-inference, and learning interpretations:
6. Whether a careful learner can distinguish analytical posterior, numerical estimate, iteration `k`, trial index `i`, generator truth, and display cadence:

## Clean reproduction

Record commands and results for:

```sh
npm ci
npx playwright install chromium webkit
npm run build
npm test
PHASE3_BROWSER_ENGINES=Chromium,WebKit npm run test:browser
```

## Finding ledger

| ID | Severity | Evidence | Owner | Disposition | Retest status |
|---|---|---|---|---|---|
| | | | | | |

## Conclusions

- Scientific conclusion:
- Technical/reproducibility conclusion:
- Educational-clarity conclusion:
- Accessibility conclusion and limits:
- Unknown or unreviewed areas:
- Release-blocking findings still open, or `none`:

## Final exact-hash attestation

State whether the conclusions apply to the exact ZIP/hash above. If a final candidate is repackaged only to add the verbatim review record and final gate/checksum files, record the final ZIP hash and confirm that every reviewed payload/public-document hash remains unchanged.

- Final ZIP filename, if different:
- Final ZIP SHA-256:
- Hash-difference review:
- Reviewer name/signature or other attributable confirmation:
- Date:
