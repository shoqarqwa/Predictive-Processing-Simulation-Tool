# Model and limitations

## Declared educational question

Given one scalar Gaussian prior and one scalar observation with known Gaussian error, how do relative precisions determine the exact posterior, how does reproducible observation sampling affect independent one-observation posteriors, and how can a normalized precision-weighted error-correction iteration converge to the same analytical posterior?

The release candidate introduces no new scientific model or claim. It preserves the exact Version 3 application and scientific payload.

## Probabilistic model

```text
x ~ Normal(mu_p, sigma_p^2)
y | x ~ Normal(x, sigma_s^2)
```

For positive finite standard deviations,

```text
pi_p = 1 / sigma_p^2
pi_s = 1 / sigma_s^2
lambda = pi_p + pi_s

mu_post = (pi_p mu_p + pi_s y) / lambda
sigma_post^2 = 1 / lambda
```

These are exact results under the displayed conjugate Gaussian assumptions. Precision means reciprocal variance in this model.

## Quadratic objective

```text
F(mu) = 1/2 pi_s (y-mu)^2 + 1/2 pi_p (mu-mu_p)^2
F'(mu) = pi_s(mu-y) + pi_p(mu-mu_p)
F''(mu) = lambda > 0
```

`F` is the negative log posterior up to a candidate-independent additive constant for this model. It is not a general variational-free-energy functional. Positive curvature gives one minimizer, `mu_post`, which is both the posterior mode and mean because the posterior is Gaussian.

The completed-square identity is

```text
F(mu) - F* = 1/2 lambda (mu-mu_post)^2
```

## Iterative update

```text
mu_(k+1) = mu_k
           + alpha/(pi_p+pi_s)
             [pi_s(y-mu_k) + pi_p(mu_p-mu_k)]
         = mu_k + alpha(mu_post-mu_k)
```

The two forms are algebraically identical. The raw step `eta = alpha/lambda` is derived and is not an independent control or state variable.

If `e_k = mu_k - mu_post`, then

```text
e_(k+1) = (1-alpha)e_k
mu_k = mu_post + (1-alpha)^k (mu_0-mu_post)
gap_(k+1) = (1-alpha)^2 gap_k
```

The exact scalar-quadratic convergence condition is `0 < alpha < 2`. The interface uses `0.05 <= alpha <= 1`, a narrower non-overshooting subset. The residual threshold `r_k < 10^-6` and the 10,000-step safety limit are engineering conventions, not scientific constants or uncertainty measures.

## Stochastic observation boundary

- PCG32 and Box-Muller are deterministic pseudorandom mechanisms used to obtain reproducible normal draws.
- A generated observation is `y_i = x* + sigma_s z_i`.
- Only `y_i` enters inference.
- Generator truth `x*`, error metadata, seed, draw index, and batch state do not enter the posterior or active numerical dynamics once `y` is fixed.
- Repeated trials start from the same declared prior and produce independent one-observation analytical posteriors.
- Trials do not form sequential Bayesian updates and do not learn from earlier trials.

## Distinctions a reader must preserve

- **Analytical posterior:** the exact reference solution `mu_post`.
- **Current numerical estimate:** `mu_k`, a point on the demonstrative iteration.
- **Iteration index:** `k`, the number of numerical updates.
- **Trial index:** `i`, the index of an independent generated observation.
- **Generator truth:** `x*`, used only to generate simulation observations.
- **Display cadence:** the interface timing between numerical steps.

None of iteration `k`, trial index `i`, or display cadence is physical, neural, perceptual, or subjective time.

## Sixteen explicit limitations

1. One scalar latent variable and one scalar observation.
2. The model is static, not a temporal world model.
3. The prior and observation error are Gaussian.
4. The observation mapping is fixed and identical.
5. Precisions remain fixed during a trajectory.
6. Each trajectory begins at the prior mean by convention.
7. Numerical iteration is not physical or neural time.
8. The analytical posterior is known, so iteration is demonstrative rather than necessary.
9. The raw gradient step is normalized by total precision.
10. The stable oscillatory region `1 < alpha < 2` is excluded from the interface.
11. Independent trials do not learn from or update one another.
12. The model excludes hierarchy, action, active inference, and parameter learning.
13. It does not establish a neural implementation or biological realism.
14. It does not represent psychological, psychedelic, or clinical states.
15. It is educational, not diagnostic, therapeutic, or validated scientific software.
16. It uses finite-precision deterministic computation and pseudorandom sampling.

## Controlled claims

Public material may say only that, under the displayed assumptions:

- the tool computes the exact posterior for one scalar Gaussian prior and observation model;
- relative precision determines prior and observation weights;
- the quadratic objective has one minimizer equal to the posterior mean;
- the normalized weighted-error recurrence converges to that posterior within the allowed step range;
- the seed makes the finite pseudorandom sequence reproducible;
- batch rows are independent one-observation posteriors;
- the update has a predictive-coding-style error-correction form without implying biological implementation;
- the tool is an educational demonstration without a claim of measured learning effectiveness; and
- the exact tested artifact passed the evidence stated in [Validation](VALIDATION.md).

## Prohibited interpretations

The project must not claim or imply biological realism, neural implementation, psychological or clinical interpretation, diagnosis, treatment, psychedelic or meditation effects, psychosis or anxiety modeling, active inference, action or policy selection, learning across trials, individual prediction, universal accessibility, or empirical validation of predictive processing or educational effectiveness.

Precision must not be equated with attention, confidence, certainty, salience, or a clinical trait. `alpha` must not be called a neural or psychological learning rate.

## Sources

- Kevin P. Murphy, [Conjugate Bayesian analysis of the Gaussian distribution](https://www.cs.ubc.ca/~murphyk/Papers/bayesGauss.pdf) — Gaussian conjugacy and precision weighting.
- Stephen Boyd and Lieven Vandenberghe, [Convex Optimization](https://web.stanford.edu/~boyd/cvxbook/) — convex quadratics and gradient methods.
- Rao and Ballard (1999), [Predictive coding in the visual cortex](https://doi.org/10.1038/4580) — historical predictive-coding context, not validation of this browser model.
- Bogacz (2017), [A tutorial on the free-energy framework for modelling perception and learning](https://doi.org/10.1016/j.jmp.2015.11.003) — mathematical context.
- Friston (2005), [A theory of cortical responses](https://doi.org/10.1098/rstb.2005.1622) — broader theoretical context, not demonstrated implementation.
- Box and Muller (1958), [A Note on the Generation of Random Normal Deviates](https://doi.org/10.1214/aoms/1177706645) — normal-draw transformation.
- M. E. O'Neill, [PCG reference implementation](https://www.pcg-random.org/download.html) — PCG32 generator provenance.
- W3C, [Web Content Accessibility Guidelines 2.2](https://www.w3.org/TR/WCAG22/) — normative accessibility target and boundary for conformance claims.
