/*
 * Pure mathematical, pseudorandom, sampling, and render-data layer for Version 3.
 * No DOM access, timers, animation state, network access, rounding, or model-value clamps.
 */
(function exposePredictiveProcessingModel(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PPModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function buildModelApi() {
  "use strict";

  const UI_RANGES = Object.freeze({
    muP: Object.freeze({ min: -100, max: 100 }),
    y: Object.freeze({ min: -100, max: 100 }),
    xStar: Object.freeze({ min: -100, max: 100 }),
    sigmaP: Object.freeze({ min: 1, max: 50 }),
    sigmaS: Object.freeze({ min: 1, max: 50 }),
    alpha: Object.freeze({ min: 0.05, max: 1 })
  });

  const DEFAULT_INPUTS = Object.freeze({
    muP: 40,
    y: 70,
    xStar: 70,
    sigmaP: 10,
    sigmaS: 5,
    alpha: 0.25
  });

  const CONVERGENCE_TOLERANCE = 1e-6;
  const SAFETY_LIMIT = 10000;
  const MAX_BATCH_SIZE = 10000;
  const UINT32_SIZE = 4294967296;
  const UINT64_MODULUS = 1n << 64n;
  const UINT64_MASK = UINT64_MODULUS - 1n;
  const PCG32_MULTIPLIER = 6364136223846793005n;
  const DEFAULT_STREAM = 54n;
  const ABS_TOLERANCE = 1e-12;
  const REL_TOLERANCE = 1e-10;

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function assertFinite(value, label) {
    if (!isFiniteNumber(value)) throw new TypeError(`${label} must be a finite number.`);
  }

  function assertPositiveFinite(value, label) {
    if (!isFiniteNumber(value) || value <= 0) {
      throw new RangeError(`${label} must be a finite number greater than zero.`);
    }
  }

  function parseNumericInput(raw) {
    if (typeof raw !== "string" && typeof raw !== "number") {
      return { ok: false, error: "Enter a finite number." };
    }
    const normalized = typeof raw === "string" ? raw.trim() : String(raw);
    if (normalized === "") return { ok: false, error: "Enter a value; blank input is not valid." };
    const value = Number(normalized);
    if (!Number.isFinite(value)) return { ok: false, error: "Enter a finite number." };
    return { ok: true, value };
  }

  function validateDirectControl(key, value) {
    const range = UI_RANGES[key];
    if (!range) return { ok: false, error: `Unknown control: ${key}.` };
    if (!isFiniteNumber(value)) return { ok: false, error: "Enter a finite number." };
    if (value < range.min || value > range.max) {
      return { ok: false, error: `Enter a value from ${range.min} to ${range.max}.` };
    }
    return { ok: true };
  }

  function validateInferenceValues(candidate) {
    const errors = {};
    if (!candidate || typeof candidate !== "object") {
      return { ok: false, errors: { inputs: "Model inputs must be supplied as an object." } };
    }
    for (const key of ["muP", "y"]) {
      if (!isFiniteNumber(candidate[key])) errors[key] = "Enter a finite number.";
    }
    for (const key of ["sigmaP", "sigmaS"]) {
      if (!isFiniteNumber(candidate[key]) || candidate[key] <= 0) {
        errors[key] = "Enter a finite number greater than zero.";
      }
    }
    if (!isFiniteNumber(candidate.alpha)) errors.alpha = "Enter a finite number.";
    else if (candidate.alpha < UI_RANGES.alpha.min || candidate.alpha > UI_RANGES.alpha.max) {
      errors.alpha = `Enter a value from ${UI_RANGES.alpha.min} to ${UI_RANGES.alpha.max}.`;
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  function validateInputs(candidate) {
    const errors = {};
    if (!candidate || typeof candidate !== "object") {
      return { ok: false, errors: { inputs: "Model inputs must be supplied as an object." } };
    }
    for (const key of ["muP", "y", "sigmaP", "sigmaS", "alpha"]) {
      const result = validateDirectControl(key, candidate[key]);
      if (!result.ok) errors[key] = result.error;
    }
    return { ok: Object.keys(errors).length === 0, errors };
  }

  function precisionFromSd(sd) {
    assertPositiveFinite(sd, "Standard deviation");
    return 1 / (sd * sd);
  }

  function calculatePrecisions(sigmaP, sigmaS) {
    const tauP = precisionFromSd(sigmaP);
    const tauS = precisionFromSd(sigmaS);
    return { tauP, tauS, tauPost: tauP + tauS };
  }

  function calculatePosterior(muP, y, sigmaP, sigmaS) {
    assertFinite(muP, "Prior mean");
    assertFinite(y, "Observation");
    const { tauP, tauS, tauPost } = calculatePrecisions(sigmaP, sigmaS);
    const varianceP = sigmaP * sigmaP;
    const varianceS = sigmaS * sigmaS;
    const variancePost = 1 / tauPost;
    const sigmaPost = Math.sqrt(variancePost);
    const weightP = tauP / tauPost;
    const weightS = tauS / tauPost;
    const muPost = (tauP * muP + tauS * y) / tauPost;
    return {
      muP, y, sigmaP, sigmaS, varianceP, varianceS, tauP, tauS, tauPost,
      piP: tauP, piS: tauS, lambda: tauPost,
      variancePost, sigmaPost, weightP, weightS, muPost
    };
  }

  function calculateObjectiveComponents(m, inputs) {
    assertFinite(m, "Candidate estimate");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const sensory = 0.5 * posterior.piS * (inputs.y - m) ** 2;
    const prior = 0.5 * posterior.piP * (m - inputs.muP) ** 2;
    const total = sensory + prior;
    if (![sensory, prior, total].every(Number.isFinite)) {
      throw new RangeError("Objective components must remain finite.");
    }
    return { sensory, prior, total };
  }

  function objective(m, inputs) {
    return calculateObjectiveComponents(m, inputs).total;
  }

  function objectiveDerivative(m, inputs) {
    assertFinite(m, "Candidate estimate");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    return posterior.tauP * (m - inputs.muP) + posterior.tauS * (m - inputs.y);
  }

  function objectiveCurvature(inputs) {
    return calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS).tauPost;
  }

  function objectiveMinimum(inputs) {
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    return objective(posterior.muPost, inputs);
  }

  function objectiveGap(m, inputs) {
    assertFinite(m, "Candidate estimate");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const minimum = objectiveMinimum(inputs);
    const direct = objective(m, inputs) - minimum;
    const completedSquare = 0.5 * posterior.lambda * (m - posterior.muPost) ** 2;
    const difference = direct - completedSquare;
    const tolerance = ABS_TOLERANCE + REL_TOLERANCE * Math.max(Math.abs(direct), Math.abs(completedSquare));
    return {
      direct,
      completedSquare,
      difference,
      equivalent: Math.abs(difference) <= tolerance,
      tolerance
    };
  }

  function calculateErrors(m, inputs) {
    assertFinite(m, "Current estimate");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const sensoryError = inputs.y - m;
    const priorError = inputs.muP - m;
    const weightedSensoryError = posterior.tauS * sensoryError;
    const weightedPriorError = posterior.tauP * priorError;
    return {
      predictedObservation: m,
      sensoryError,
      priorError,
      weightedSensoryError,
      weightedPriorError,
      negativeGradient: weightedSensoryError + weightedPriorError
    };
  }

  function calculateDynamicsDiagnostics(m, inputs) {
    assertFinite(m, "Current estimate");
    assertFinite(inputs.alpha, "Iteration step");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const errors = calculateErrors(m, inputs);
    const eta = inputs.alpha / posterior.lambda;
    const increment = eta * errors.negativeGradient;
    const nextEstimate = m + increment;
    const equivalentNextEstimate = m + inputs.alpha * (posterior.muPost - m);
    const updateDifference = nextEstimate - equivalentNextEstimate;
    const updateTolerance = ABS_TOLERANCE
      + REL_TOLERANCE * Math.max(Math.abs(nextEstimate), Math.abs(equivalentNextEstimate));
    const currentComponents = calculateObjectiveComponents(m, inputs);
    const nextComponents = calculateObjectiveComponents(nextEstimate, inputs);
    const minimumObjective = objectiveMinimum(inputs);
    const currentGap = objectiveGap(m, inputs);
    const nextGap = objectiveGap(nextEstimate, inputs);
    const currentResidual = convergenceResidual(m, inputs);
    const nextResidual = convergenceResidual(nextEstimate, inputs);
    const derivative = objectiveDerivative(m, inputs);
    const diagnostics = {
      currentEstimate: m,
      nextEstimate,
      equivalentNextEstimate,
      posteriorTarget: posterior.muPost,
      totalPrecision: posterior.lambda,
      curvature: posterior.lambda,
      sensoryError: errors.sensoryError,
      priorError: errors.priorError,
      weightedSensoryContribution: errors.weightedSensoryError,
      weightedPriorContribution: errors.weightedPriorError,
      negativeGradient: errors.negativeGradient,
      derivative,
      alpha: inputs.alpha,
      eta,
      increment,
      currentObjective: currentComponents.total,
      nextObjective: nextComponents.total,
      minimumObjective,
      currentObjectiveComponents: currentComponents,
      nextObjectiveComponents: nextComponents,
      currentGapDirect: currentGap.direct,
      currentGapCompletedSquare: currentGap.completedSquare,
      currentGapDifference: currentGap.difference,
      nextGapDirect: nextGap.direct,
      nextGapCompletedSquare: nextGap.completedSquare,
      nextGapDifference: nextGap.difference,
      currentResidual,
      nextResidual,
      currentConverged: currentResidual < CONVERGENCE_TOLERANCE,
      nextConverged: nextResidual < CONVERGENCE_TOLERANCE,
      updateDifference,
      updateTolerance,
      updateEquivalent: Math.abs(updateDifference) <= updateTolerance,
      gapEquivalent: currentGap.equivalent && nextGap.equivalent,
      posterior,
      errors
    };
    if (!Object.values(diagnostics).filter((value) => typeof value === "number").every(Number.isFinite)) {
      throw new RangeError("Dynamics diagnostics must remain finite.");
    }
    return diagnostics;
  }

  function oneStep(m, inputs) {
    assertFinite(m, "Current estimate");
    assertPositiveFinite(inputs.alpha, "Relaxation factor");
    const diagnostics = calculateDynamicsDiagnostics(m, inputs);
    if (!diagnostics.updateEquivalent) {
      throw new RangeError("The weighted-error and posterior-relaxation updates disagree.");
    }
    return {
      nextEstimate: diagnostics.nextEstimate,
      equivalentNextEstimate: diagnostics.equivalentNextEstimate,
      increment: diagnostics.increment,
      eta: diagnostics.eta,
      errors: diagnostics.errors,
      posterior: diagnostics.posterior,
      diagnostics
    };
  }

  function convergenceResidual(m, inputs) {
    assertFinite(m, "Current estimate");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const denominator = Math.max(Math.abs(inputs.y - inputs.muP), posterior.sigmaPost);
    return Math.abs(m - posterior.muPost) / denominator;
  }

  function closedFormEstimate(k, inputs) {
    if (!Number.isInteger(k) || k < 0) throw new RangeError("Iteration must be a nonnegative integer.");
    assertPositiveFinite(inputs.alpha, "Relaxation factor");
    return closedFormEstimateFrom(inputs.muP, k, inputs);
  }

  function closedFormEstimateFrom(mu0, k, inputs) {
    assertFinite(mu0, "Initial estimate");
    if (!Number.isInteger(k) || k < 0) throw new RangeError("Iteration must be a nonnegative integer.");
    assertFinite(inputs.alpha, "Iteration step");
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    return posterior.muPost + (1 - inputs.alpha) ** k * (mu0 - posterior.muPost);
  }

  function closedFormObjectiveGap(gap0, k, alpha) {
    if (!isFiniteNumber(gap0) || gap0 < 0) throw new RangeError("Initial objective gap must be finite and nonnegative.");
    if (!Number.isInteger(k) || k < 0) throw new RangeError("Iteration must be a nonnegative integer.");
    assertFinite(alpha, "Iteration step");
    return gap0 * (1 - alpha) ** (2 * k);
  }

  function generateTrajectory(inputs, options) {
    const config = options || {};
    const tolerance = config.tolerance === undefined ? CONVERGENCE_TOLERANCE : config.tolerance;
    const maxSteps = config.maxSteps === undefined ? SAFETY_LIMIT : config.maxSteps;
    if (!isFiniteNumber(tolerance) || tolerance <= 0) {
      throw new RangeError("Tolerance must be a finite number greater than zero.");
    }
    if (!Number.isInteger(maxSteps) || maxSteps < 0) {
      throw new RangeError("Maximum steps must be a nonnegative integer.");
    }
    const validation = validateInferenceValues(inputs);
    if (!validation.ok) throw new RangeError(`Invalid model inputs: ${JSON.stringify(validation.errors)}`);
    const estimates = [inputs.muP];
    let current = inputs.muP;
    let residual = convergenceResidual(current, inputs);
    let steps = 0;
    while (residual >= tolerance && steps < maxSteps) {
      current = oneStep(current, inputs).nextEstimate;
      estimates.push(current);
      steps += 1;
      residual = convergenceResidual(current, inputs);
    }
    return {
      estimates,
      iterations: steps,
      residual,
      converged: residual < tolerance,
      hitSafetyLimit: residual >= tolerance && steps >= maxSteps
    };
  }

  function calculatePlotBounds(inputs, extraCenters) {
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const sigmaMax = Math.max(inputs.sigmaP, inputs.sigmaS, posterior.sigmaPost);
    const centers = [inputs.muP, inputs.y, posterior.muPost];
    if (Array.isArray(extraCenters)) {
      for (const value of extraCenters) {
        if (isFiniteNumber(value)) centers.push(value);
      }
    }
    return {
      min: Math.min(...centers) - 4 * sigmaMax,
      max: Math.max(...centers) + 4 * sigmaMax,
      sigmaMax
    };
  }

  function gaussianPdf(x, mean, sd) {
    assertFinite(x, "State value");
    assertFinite(mean, "Distribution mean");
    assertPositiveFinite(sd, "Standard deviation");
    const z = (x - mean) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  function parseSeed(raw) {
    let value;
    try {
      if (typeof raw === "bigint") value = raw;
      else if (typeof raw === "number") {
        if (!Number.isSafeInteger(raw)) return { ok: false, error: "Enter an exact unsigned 64-bit integer." };
        value = BigInt(raw);
      } else if (typeof raw === "string") {
        const normalized = raw.trim();
        if (normalized === "") return { ok: false, error: "Enter a seed; blank input is not valid." };
        if (!/^(?:0[xX][0-9a-fA-F]+|[0-9]+)$/.test(normalized)) {
          return { ok: false, error: "Enter an unsigned 64-bit decimal or hexadecimal seed." };
        }
        value = BigInt(normalized);
      } else return { ok: false, error: "Enter an unsigned 64-bit decimal or hexadecimal seed." };
    } catch (error) {
      return { ok: false, error: "Enter an unsigned 64-bit decimal or hexadecimal seed." };
    }
    if (value < 0n || value > UINT64_MASK) {
      return { ok: false, error: `Enter a seed from 0 to ${UINT64_MASK.toString()}.` };
    }
    return {
      ok: true,
      value,
      canonical: value.toString(10),
      hexadecimal: `0x${value.toString(16).padStart(16, "0")}`
    };
  }

  function normalizeSeed(seed) {
    const parsed = parseSeed(seed);
    if (!parsed.ok) throw new RangeError(parsed.error);
    return parsed.value;
  }

  function nextUint32(state) {
    if (!state || typeof state.state !== "bigint" || typeof state.increment !== "bigint") {
      throw new TypeError("PCG32 state must contain BigInt state and increment values.");
    }
    const oldState = state.state;
    state.state = (oldState * PCG32_MULTIPLIER + state.increment) & UINT64_MASK;
    const xorshifted = Number((((oldState >> 18n) ^ oldState) >> 27n) & 0xffffffffn) >>> 0;
    const rotation = Number(oldState >> 59n) & 31;
    return ((xorshifted >>> rotation) | (xorshifted << ((-rotation) & 31))) >>> 0;
  }

  function PCG32(seed, stream) {
    const seedValue = normalizeSeed(seed);
    const streamValue = stream === undefined ? DEFAULT_STREAM : normalizeSeed(stream);
    const state = { state: 0n, increment: ((streamValue << 1n) | 1n) & UINT64_MASK };
    nextUint32(state);
    state.state = (state.state + seedValue) & UINT64_MASK;
    nextUint32(state);
    return state;
  }

  function uint32ToOpenUnit(r) {
    if (!Number.isInteger(r) || r < 0 || r > 0xffffffff) {
      throw new RangeError("Uniform source value must be an unsigned 32-bit integer.");
    }
    return (r + 0.5) / UINT32_SIZE;
  }

  function createNormalGenerator(seed, stream) {
    let seedValue = normalizeSeed(seed);
    const streamValue = stream === undefined ? DEFAULT_STREAM : normalizeSeed(stream);
    let pcg = PCG32(seedValue, streamValue);
    let cached = null;
    let index = 0;
    let uniformCount = 0;

    function nextNormal() {
      let value;
      if (cached !== null) {
        value = cached;
        cached = null;
      } else {
        const u1 = uint32ToOpenUnit(nextUint32(pcg));
        const u2 = uint32ToOpenUnit(nextUint32(pcg));
        uniformCount += 2;
        const magnitude = Math.sqrt(-2 * Math.log(u1));
        const angle = 2 * Math.PI * u2;
        value = magnitude * Math.cos(angle);
        cached = magnitude * Math.sin(angle);
      }
      if (!Number.isFinite(value)) throw new RangeError("Normal generation produced a non-finite value.");
      index += 1;
      return value;
    }

    function next() {
      const drawIndex = index;
      const z = nextNormal();
      return { index: drawIndex, z };
    }

    function reset(nextSeed) {
      if (nextSeed !== undefined) seedValue = normalizeSeed(nextSeed);
      pcg = PCG32(seedValue, streamValue);
      cached = null;
      index = 0;
      uniformCount = 0;
    }

    return Object.freeze({
      next,
      nextNormal,
      reset,
      getIndex: () => index,
      getUniformCount: () => uniformCount,
      getSeed: () => seedValue,
      getStream: () => streamValue
    });
  }

  function generateObservation(xStar, sigmaS, z) {
    assertFinite(xStar, "True state for simulation");
    assertPositiveFinite(sigmaS, "Observation uncertainty");
    assertFinite(z, "Standardized error");
    const epsilon = sigmaS * z;
    const y = xStar + epsilon;
    if (!Number.isFinite(epsilon) || !Number.isFinite(y)) {
      throw new RangeError("Generated observation values must be finite.");
    }
    return { z, epsilon, y };
  }

  function calculateSamplingTheory(muP, sigmaP, xStar, sigmaS) {
    assertFinite(muP, "Prior mean");
    assertFinite(xStar, "True state for simulation");
    const posteriorAtMeanObservation = calculatePosterior(muP, xStar, sigmaP, sigmaS);
    const posteriorMeanSd = posteriorAtMeanObservation.weightS * sigmaS;
    const posteriorMeanMean = posteriorAtMeanObservation.weightP * muP
      + posteriorAtMeanObservation.weightS * xStar;
    return {
      observation: { mean: xStar, sd: sigmaS, variance: sigmaS * sigmaS },
      posteriorMean: {
        mean: posteriorMeanMean,
        sd: posteriorMeanSd,
        variance: posteriorMeanSd * posteriorMeanSd
      },
      conditionalPosterior: {
        sd: posteriorAtMeanObservation.sigmaPost,
        variance: posteriorAtMeanObservation.variancePost
      },
      weightP: posteriorAtMeanObservation.weightP,
      weightS: posteriorAtMeanObservation.weightS
    };
  }

  function summarizeSamples(values) {
    if (!Array.isArray(values) || values.length === 0) throw new RangeError("At least one sample is required.");
    let mean = 0;
    let sumSquares = 0;
    let count = 0;
    let minimum = Infinity;
    let maximum = -Infinity;
    for (const value of values) {
      assertFinite(value, "Sample");
      if (value < minimum) minimum = value;
      if (value > maximum) maximum = value;
      count += 1;
      const delta = value - mean;
      mean += delta / count;
      sumSquares += delta * (value - mean);
    }
    return {
      n: count,
      mean,
      sampleVariance: count > 1 ? sumSquares / (count - 1) : 0,
      sampleSd: count > 1 ? Math.sqrt(sumSquares / (count - 1)) : 0,
      min: minimum,
      max: maximum
    };
  }

  function generateIndependentBatch(inputs, seed, n) {
    if (!inputs || typeof inputs !== "object") throw new TypeError("Batch inputs must be supplied as an object.");
    assertFinite(inputs.muP, "Prior mean");
    assertFinite(inputs.xStar, "True state for simulation");
    assertPositiveFinite(inputs.sigmaP, "Prior uncertainty");
    assertPositiveFinite(inputs.sigmaS, "Observation uncertainty");
    if (!Number.isInteger(n) || n < 1 || n > MAX_BATCH_SIZE) {
      throw new RangeError(`Batch size must be an integer from 1 to ${MAX_BATCH_SIZE}.`);
    }
    const parsedSeed = parseSeed(seed);
    if (!parsedSeed.ok) throw new RangeError(parsedSeed.error);
    const generator = createNormalGenerator(parsedSeed.value);
    const rows = new Array(n);
    const observations = new Array(n);
    const posteriorMeans = new Array(n);
    for (let trialIndex = 0; trialIndex < n; trialIndex += 1) {
      const z = generator.nextNormal();
      const generated = generateObservation(inputs.xStar, inputs.sigmaS, z);
      const posterior = calculatePosterior(inputs.muP, generated.y, inputs.sigmaP, inputs.sigmaS);
      rows[trialIndex] = {
        trialIndex,
        z,
        epsilon: generated.epsilon,
        y: generated.y,
        muPost: posterior.muPost,
        sigmaPost: posterior.sigmaPost
      };
      observations[trialIndex] = generated.y;
      posteriorMeans[trialIndex] = posterior.muPost;
    }
    return {
      n,
      seed: parsedSeed.canonical,
      indexRange: { start: 0, end: n - 1 },
      rows,
      observations,
      posteriorMeans,
      summaries: {
        observation: summarizeSamples(observations),
        posteriorMean: summarizeSamples(posteriorMeans)
      },
      theory: calculateSamplingTheory(inputs.muP, inputs.sigmaP, inputs.xStar, inputs.sigmaS)
    };
  }

  function generateGaussianCurve(mean, sd, bounds) {
    assertFinite(mean, "Distribution mean");
    assertPositiveFinite(sd, "Standard deviation");
    if (!bounds || !isFiniteNumber(bounds.min) || !isFiniteNumber(bounds.max) || bounds.max <= bounds.min) {
      throw new RangeError("Curve bounds must be finite and increasing.");
    }
    const maximumSpacing = sd / 8;
    const segments = Math.max(1, Math.ceil((bounds.max - bounds.min) / maximumSpacing));
    const values = new Array(segments + 1);
    for (let index = 0; index <= segments; index += 1) {
      values[index] = bounds.min + (bounds.max - bounds.min) * index / segments;
    }
    if (mean >= bounds.min && mean <= bounds.max && !values.includes(mean)) values.push(mean);
    values.sort((a, b) => a - b);
    return {
      mean,
      sd,
      maximumSpacing,
      points: values.map((x) => ({ x, density: gaussianPdf(x, mean, sd) }))
    };
  }

  function calculateHistogram(values, theory, options) {
    if (!Array.isArray(values) || values.length === 0) throw new RangeError("Histogram requires samples.");
    if (!theory || !isFiniteNumber(theory.mean)) throw new TypeError("Histogram theory requires a finite mean.");
    assertPositiveFinite(theory.sd, "Histogram theoretical SD");
    values.forEach((value) => assertFinite(value, "Histogram sample"));
    const config = options || {};
    const binCount = config.binCount === undefined
      ? Math.max(12, Math.min(48, Math.ceil(Math.sqrt(values.length))))
      : config.binCount;
    if (!Number.isInteger(binCount) || binCount < 1 || binCount > 200) {
      throw new RangeError("Histogram bin count must be an integer from 1 to 200.");
    }
    let min = Math.min(...values, theory.mean - 4 * theory.sd);
    let max = Math.max(...values, theory.mean + 4 * theory.sd);
    if (max === min) { min -= 0.5; max += 0.5; }
    const binWidth = (max - min) / binCount;
    const counts = new Array(binCount).fill(0);
    for (const value of values) {
      const index = value === max ? binCount - 1 : Math.floor((value - min) / binWidth);
      counts[Math.max(0, Math.min(binCount - 1, index))] += 1;
    }
    const bins = counts.map((count, index) => {
      const start = min + index * binWidth;
      const end = start + binWidth;
      const center = (start + end) / 2;
      return {
        index,
        start,
        end,
        center,
        count,
        proportion: count / values.length,
        density: count / (values.length * binWidth),
        theoreticalDensity: gaussianPdf(center, theory.mean, theory.sd),
        theoreticalExpectedCount: gaussianPdf(center, theory.mean, theory.sd) * binWidth * values.length
      };
    });
    return {
      n: values.length,
      scale: "density",
      min,
      max,
      binCount,
      binWidth,
      bins,
      countTotal: counts.reduce((sum, count) => sum + count, 0),
      empirical: summarizeSamples(values),
      theory: { mean: theory.mean, sd: theory.sd }
    };
  }

  function generateDistributionRenderData(inputs, extraCenters) {
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const bounds = calculatePlotBounds(inputs, extraCenters);
    const curves = {
      prior: generateGaussianCurve(inputs.muP, inputs.sigmaP, bounds),
      likelihood: generateGaussianCurve(inputs.y, inputs.sigmaS, bounds),
      posterior: generateGaussianCurve(posterior.muPost, posterior.sigmaPost, bounds)
    };
    const yMax = Math.max(...Object.values(curves).flatMap((curve) => curve.points.map((point) => point.density))) * 1.14;
    return {
      bounds: { ...bounds, yMin: 0, yMax },
      curves,
      markers: { prior: inputs.muP, observation: inputs.y, posterior: posterior.muPost },
      posterior
    };
  }

  function generateErrorRenderData(m, inputs, extraCenters) {
    const diagnostics = calculateDynamicsDiagnostics(m, inputs);
    const bounds = calculatePlotBounds(inputs, [...(extraCenters || []), m, diagnostics.nextEstimate]);
    return {
      bounds,
      currentEstimate: m,
      nextEstimate: diagnostics.nextEstimate,
      priorMean: inputs.muP,
      observation: inputs.y,
      sensoryError: diagnostics.sensoryError,
      priorError: diagnostics.priorError
    };
  }

  function generateEstimateTrajectoryData(trajectory, inputs) {
    if (!Array.isArray(trajectory) || trajectory.length === 0) throw new RangeError("Estimate trajectory requires at least one point.");
    trajectory.forEach((value) => assertFinite(value, "Trajectory estimate"));
    const posterior = calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const minValue = Math.min(...trajectory, posterior.muPost);
    const maxValue = Math.max(...trajectory, posterior.muPost);
    const spread = Math.max(maxValue - minValue, posterior.sigmaPost * 0.35, 1e-9);
    return {
      points: trajectory.map((estimate, iteration) => ({ iteration, estimate })),
      target: posterior.muPost,
      bounds: {
        xMin: 0,
        xMax: Math.max(10, trajectory.length - 1),
        yMin: minValue - 0.18 * spread,
        yMax: maxValue + 0.18 * spread
      }
    };
  }

  function generateObjectiveCurve(inputs, dynamicsState, options) {
    const state = dynamicsState || {};
    const currentEstimate = state.currentEstimate === undefined ? inputs.muP : state.currentEstimate;
    assertFinite(currentEstimate, "Current estimate");
    const diagnostics = calculateDynamicsDiagnostics(currentEstimate, inputs);
    const nextEstimate = state.nextEstimate === undefined ? diagnostics.nextEstimate : state.nextEstimate;
    assertFinite(nextEstimate, "Next estimate");
    const markedValues = [inputs.muP, inputs.y, diagnostics.posteriorTarget, currentEstimate, nextEstimate];
    const sigmaMax = Math.max(inputs.sigmaP, inputs.sigmaS, diagnostics.posterior.sigmaPost);
    const requested = options || {};
    const markedMin = Math.min(...markedValues);
    const markedMax = Math.max(...markedValues);
    const naturalSpan = Math.max(markedMax - markedMin, 2 * sigmaMax, 1e-9);
    let min = isFiniteNumber(requested.min) ? Math.min(requested.min, markedMin) : markedMin - 0.2 * naturalSpan;
    let max = isFiniteNumber(requested.max) ? Math.max(requested.max, markedMax) : markedMax + 0.2 * naturalSpan;
    if (!(max > min)) { min -= 0.5; max += 0.5; }
    const span = max - min;
    const segments = Math.max(256, Number.isInteger(requested.segments) ? requested.segments : 256);
    const xValues = Array.from({ length: segments + 1 }, (_, index) => min + span * index / segments);
    xValues.push(...markedValues);
    xValues.sort((a, b) => a - b);
    const uniqueX = xValues.filter((value, index) => index === 0 || value !== xValues[index - 1]);
    const points = uniqueX.map((x) => {
      const components = calculateObjectiveComponents(x, inputs);
      return { x, sensory: components.sensory, prior: components.prior, total: components.total };
    });
    const yValues = points.flatMap((point) => [point.sensory, point.prior, point.total]);
    const yMin = Math.min(0, ...yValues);
    const maximum = Math.max(...yValues);
    const yMax = maximum > yMin ? maximum + 0.08 * (maximum - yMin) : yMin + 1;
    return {
      points,
      bounds: { min, max, yMin, yMax },
      maximumSpacing: span / segments,
      markedValues: [...markedValues],
      markers: {
        priorMean: { x: inputs.muP, objective: objective(inputs.muP, inputs) },
        observation: { x: inputs.y, objective: objective(inputs.y, inputs) },
        target: { x: diagnostics.posteriorTarget, objective: diagnostics.minimumObjective },
        current: { x: currentEstimate, objective: diagnostics.currentObjective },
        next: { x: nextEstimate, objective: objective(nextEstimate, inputs) }
      },
      diagnostics
    };
  }

  return Object.freeze({
    UI_RANGES,
    DEFAULT_INPUTS,
    CONVERGENCE_TOLERANCE,
    SAFETY_LIMIT,
    MAX_BATCH_SIZE,
    UINT64_MASK,
    PCG32_MULTIPLIER,
    DEFAULT_STREAM,
    ABS_TOLERANCE,
    REL_TOLERANCE,
    isFiniteNumber,
    parseNumericInput,
    validateDirectControl,
    validateInferenceValues,
    validateInputs,
    precisionFromSd,
    calculatePrecisions,
    calculatePosterior,
    calculateObjectiveComponents,
    objective,
    objectiveDerivative,
    objectiveCurvature,
    objectiveMinimum,
    objectiveGap,
    calculateErrors,
    calculateDynamicsDiagnostics,
    oneStep,
    convergenceResidual,
    closedFormEstimate,
    closedFormEstimateFrom,
    closedFormObjectiveGap,
    generateTrajectory,
    calculatePlotBounds,
    gaussianPdf,
    parseSeed,
    PCG32,
    nextUint32,
    uint32ToOpenUnit,
    createNormalGenerator,
    generateObservation,
    calculateSamplingTheory,
    summarizeSamples,
    generateIndependentBatch,
    generateGaussianCurve,
    calculateHistogram,
    generateDistributionRenderData,
    generateErrorRenderData,
    generateEstimateTrajectoryData,
    generateObjectiveCurve
  });
});
