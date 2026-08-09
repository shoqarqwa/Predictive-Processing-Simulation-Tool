# Predictive Processing Simulation Tool

An open, inspectable educational demonstration of scalar Gaussian Bayesian inference, reproducible observation sampling, and a normalized precision-weighted error-correction iteration that converges to the exact analytical posterior under the displayed assumptions.

> **Release status:** `v3.0.0-rc2`, a public pre-release and transparent, unreviewed educational release candidate. It has **not received independent external human scientific review or validation**. Automated software testing verifies behavior relative to the declared scalar model; it is not peer review, scientific validation, clinical validation, or full manual accessibility testing.

The project is deliberately narrow: it explains one scalar prior, one scalar observation with known Gaussian error, and one numerical route to the same exact posterior. It is not a comprehensive model of predictive processing and does not establish a biological, neural, psychological, or clinical implementation.

## Open it without installing anything

1. Download or extract this repository candidate.
2. Open [`predictive-processing-version-3.html`](predictive-processing-version-3.html) in a modern browser.
3. The application runs locally from that one HTML file. It uses no remote runtime assets, analytics, telemetry, or cookies.

The canonical repository is [shoqarqwa/predictive-processing-simulation-tool](https://github.com/shoqarqwa/predictive-processing-simulation-tool). GitHub Pages is not enabled and no DOI is assigned.

## Guided use

### Direct mode

1. Keep **Direct observation** selected.
2. Set the prior mean and uncertainty, then set one observation and its uncertainty.
3. Compare the prior, likelihood, and exact posterior.
4. Use **Step**, **Play**, or **Run to convergence** to see the numerical estimate approach the exact analytical posterior.
5. Switch between **Estimate by iteration** and **Objective and update**. This changes presentation only, not the model or state.

### Simulation mode

1. Select **Simulated observations**.
2. Set the generator truth, observation uncertainty, and seed.
3. Generate one observation and inspect its one-observation analytical posterior.
4. Generate 100, 1,000, or 10,000 trials to examine independent results.
5. Treat each row as a fresh one-observation posterior from the same prior. Rows do not learn from, update, or depend on earlier rows.

## What the model demonstrates

The declared model is

```text
x ~ Normal(mu_p, sigma_p^2)
y | x ~ Normal(x, sigma_s^2)
```

With precisions `pi_p = 1/sigma_p^2`, `pi_s = 1/sigma_s^2`, and `lambda = pi_p + pi_s`, the exact posterior is

```text
mu_post = (pi_p mu_p + pi_s y) / lambda
sigma_post^2 = 1 / lambda
```

The displayed quadratic objective is the negative log posterior up to a candidate-independent additive constant for this model:

```text
F(mu) = 1/2 pi_s (y - mu)^2 + 1/2 pi_p (mu - mu_p)^2
```

Its unique minimizer is `mu_post`. The one authoritative numerical update is

```text
mu_(k+1) = mu_k + alpha/lambda [pi_s(y-mu_k) + pi_p(mu_p-mu_k)]
         = mu_k + alpha(mu_post-mu_k)
```

The theoretical convergence interval is `0 < alpha < 2`; the interface deliberately uses the narrower non-overshooting range `0.05 <= alpha <= 1`. Numerical iteration `k`, independent trial index `i`, display cadence, and any physical or neural time are distinct.

See [Model and limitations](docs/MODEL_AND_LIMITATIONS.md) for the complete equations, stochastic boundary, 16 limitations, controlled claims, and source register.

## Validation

For the exact RC2 source and its frozen scientific model:

- Phase 1 standalone evidence: 9/9 tests, 6,594 assertions, zero failures.
- Phase 2 standalone evidence: 22/22 tests, 76,038 assertions, zero failures.
- Phase 3 standalone evidence: 36/36 tests, 1,124,730 assertions, zero failures.
- Recorded Phase 3 Chromium/WebKit evidence: 30/30 cases, 583 assertions, zero failures.
- Recorded Phase 3 human accessibility, visual, and claims procedures: 6/6 passed.
- Phase 3 traceability: 90/90 criteria passed.
- Phase 6 standalone matrix: 75/75 cases, 1,210,966 assertions, zero failures.
- Phase 6 browser matrix: 72/72 Chromium/WebKit cases, 1,618 assertions, zero failures.
- Phase 6 total mandatory automated gate: 147/147 cases, 1,212,584 assertions, zero failures.
- The corrected isolated tooltip gate additionally passed 10 consecutive two-engine runs: 20/20 engine-cases and 1,800 assertions.

Current audit scope and historical governance are recorded in [Validation](docs/VALIDATION.md), [Independent review](docs/INDEPENDENT_REVIEW.md), the [RC2 gate review](RELEASE_CANDIDATE_GATE_REVIEW.md), and retained Phase 3–5 evidence. Independent external human scientific review has not occurred and remains a post-release objective. Actual 200% zoom, screen-reader/assistive-technology coverage beyond the recorded historical procedures, OS-level contrast and motion checks, and a new independent manual accessibility audit remain deferred.

## Reproduce the build and tests

Use Node.js 20 or later. The lockfile pins the development-only test tools; the offline HTML has no runtime package dependency.

Run these commands in order from the repository root:

```sh
npm ci
npx playwright install chromium webkit
npm run build
npm test
PHASE3_BROWSER_ENGINES=Chromium,WebKit npm run test:browser
node phase-5-acceptance.test.js
PHASE5_BROWSER_ENGINES=Chromium,WebKit node phase-5-browser.test.js
```

`npm run build` mechanically embeds `phase-3-model.js` in the self-contained HTML. For RC2, the resulting HTML is SHA-256 `d4697b8e2213f5ec42d3fd271c745a20c2a9affb6ffbd30ecda26927c703e71f`.

Detailed commands, environments, hashes, evidence limits, and checksum instructions are in [Validation](docs/VALIDATION.md). Development-only package licenses are in [Third-party notices](THIRD_PARTY_NOTICES.md).

## Limitations and interpretation boundary

The application is a scalar, static, identity-observation, linear-Gaussian teaching model. In particular:

- the analytical posterior is known, so numerical iteration is demonstrative rather than necessary;
- precision means reciprocal variance here and must not be equated with attention, confidence, certainty, salience, or a clinical trait;
- the step parameter is a numerical control, not a neural or psychological learning rate;
- independent simulated trials do not perform sequential Bayesian updating or learning;
- the objective is the declared quadratic negative-log-posterior objective, not a general variational-free-energy functional; and
- the tool does not model brains, neurons, perception, action, active inference, mental states, diagnosis, treatment, or individual outcomes.

The complete list of 16 limitations is in [Model and limitations](docs/MODEL_AND_LIMITATIONS.md).

## Citation, license, author, and support

- **Author and copyright holder:** Adam Asmaeil. See [Authors](AUTHORS.md).
- **License:** Apache License 2.0. See [LICENSE](LICENSE) and [Third-party notices](THIRD_PARTY_NOTICES.md).
- **Citation:** Use [`CITATION.cff`](CITATION.cff). No DOI or ORCID is asserted for this candidate.
- **Repository:** [shoqarqwa/predictive-processing-simulation-tool](https://github.com/shoqarqwa/predictive-processing-simulation-tool).
- **Support:** GitHub Issues in the repository where this candidate is distributed, if an issue tracker is available. No personal email address is published.
- **Contributions:** unsolicited pull requests are not accepted initially. An available issue tracker may be used for feedback and defect reports.

## Version status

This tree is `v3.0.0-rc2`, a public educational pre-release around the frozen Version 3.0.0 scientific model. RC2 retains the Phase 5 Simple/Advanced interface and fixes tooltip interaction state across mouse, keyboard, and genuine touch input. The scalar model, equations, posterior, seeded generator, independent-trial semantics, and convergence behavior remain unchanged. The development-only `package.json` and lockfile retain payload version `3.0.0`; public release metadata carries candidate label `3.0.0-rc2`.
