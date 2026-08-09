#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const M = require("./phase-3-model.js");

const ABS_TOL = 1e-12;
const REL_TOL = 1e-10;
let assertions = 0;
const results = [];

function approx(actual, expected, message, absolute = ABS_TOL, relative = REL_TOL) {
  assertions += 1;
  const tolerance = absolute + relative * Math.max(Math.abs(actual), Math.abs(expected));
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message}: expected ${expected}, received ${actual}, tolerance ${tolerance}`);
  }
}

function assert(condition, message) {
  assertions += 1;
  if (!condition) throw new Error(message);
}

function assertThrows(body, message) {
  assertions += 1;
  let threw = false;
  try { body(); } catch (error) { threw = true; }
  if (!threw) throw new Error(message);
}

function runCase(id, name, body) {
  try {
    const detail = body();
    results.push({ id, name, pass: true, detail: detail || "all assertions passed" });
  } catch (error) {
    results.push({ id, name, pass: false, detail: error.stack || error.message });
  }
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

runCase("A", "Phase 1 golden case", () => {
  const inputs = { muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 };
  const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
  approx(posterior.tauP, 0.01, "prior precision");
  approx(posterior.tauS, 0.04, "sensory precision");
  approx(posterior.weightP, 0.2, "prior weight");
  approx(posterior.weightS, 0.8, "observation weight");
  approx(posterior.muPost, 64, "posterior mean");
  approx(posterior.variancePost, 20, "posterior variance");
  const trajectory = [inputs.muP];
  for (let i = 0; i < 3; i += 1) trajectory.push(M.oneStep(trajectory.at(-1), inputs).nextEstimate);
  [40, 46, 50.5, 53.875].forEach((expected, index) => approx(trajectory[index], expected, `m_${index}`));
  return `tau_p=.01; tau_s=.04; w_p=.2; w_s=.8; mu_post=64; variance_post=20; trajectory=${trajectory.join(",")}`;
});

runCase("B", "Phase 1 equal uncertainty", () => {
  const posterior = M.calculatePosterior(20, 80, 10, 10);
  approx(posterior.weightP, 0.5, "equal prior weight");
  approx(posterior.weightS, 0.5, "equal observation weight");
  approx(posterior.muPost, 50, "equal-uncertainty posterior mean");
  approx(posterior.variancePost, 50, "equal-uncertainty posterior variance");
  return "w_p=w_s=.5; mu_post=50; variance_post=50";
});

runCase("C", "Phase 1 coincident means", () => {
  const inputs = { muP: 25, y: 25, sigmaP: 7, sigmaS: 19, alpha: 0.35 };
  const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
  approx(posterior.muPost, 25, "coincident posterior mean");
  let estimate = inputs.muP;
  for (let k = 0; k < 40; k += 1) {
    approx(estimate, 25, `coincident m_${k}`);
    estimate = M.oneStep(estimate, inputs).nextEstimate;
  }
  assert(posterior.variancePost < Math.min(inputs.sigmaP ** 2, inputs.sigmaS ** 2), "posterior variance contracts");
  return "mu_post and m_0..m_39 remain 25";
});

runCase("D", "Phase 1 precision dominance", () => {
  const towardObservation = M.calculatePosterior(0, 100, 20, 2);
  const towardPrior = M.calculatePosterior(0, 100, 2, 20);
  approx(towardObservation.weightS, 100 / 101, "dominant sensory weight");
  approx(towardObservation.muPost, 10000 / 101, "sensory-dominant mean");
  approx(towardPrior.weightP, 100 / 101, "dominant prior weight");
  approx(towardPrior.muPost, 100 / 101, "prior-dominant mean");
  return `forward=${towardObservation.muPost}; swapped=${towardPrior.muPost}`;
});

runCase("E", "Phase 1 common variance scaling", () => {
  const base = M.calculatePosterior(-32, 61, 7, 13);
  for (const c of [0.5, 2, 4.25]) {
    const scaled = M.calculatePosterior(-32, 61, 7 * c, 13 * c);
    approx(scaled.weightP, base.weightP, `w_p invariant c=${c}`);
    approx(scaled.weightS, base.weightS, `w_s invariant c=${c}`);
    approx(scaled.muPost, base.muPost, `mu_post invariant c=${c}`);
    approx(scaled.variancePost, base.variancePost * c ** 2, `variance scale c=${c}`);
    approx(scaled.tauP, base.tauP / c ** 2, `tau_p scale c=${c}`);
    approx(scaled.tauS, base.tauS / c ** 2, `tau_s scale c=${c}`);
  }
  return "weights/mean invariant; variances/precisions scale for c={.5,2,4.25}";
});

runCase("F", "Phase 1 convergence law", () => {
  const base = { muP: -45, y: 83, sigmaP: 11, sigmaS: 6, alpha: 0.25 };
  for (const alpha of [0.05, 0.25, 0.6, 1]) {
    const inputs = { ...base, alpha };
    const target = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS).muPost;
    let estimate = inputs.muP;
    let lastAbsError = Math.abs(estimate - target);
    for (let k = 0; k <= 50; k += 1) {
      approx(estimate, target + (1 - alpha) ** k * (inputs.muP - target), `closed form alpha=${alpha} k=${k}`);
      const absError = Math.abs(estimate - target);
      assert(absError <= lastAbsError + ABS_TOL, `monotonic error alpha=${alpha} k=${k}`);
      lastAbsError = absError;
      if (k < 50) estimate = M.oneStep(estimate, inputs).nextEstimate;
    }
  }
  return "closed form and monotonic absolute error through k=50";
});

runCase("G", "Phase 1 objective minimum", () => {
  const inputs = { muP: 17, y: -62, sigmaP: 14, sigmaS: 3, alpha: 0.4 };
  const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
  approx(M.objectiveDerivative(posterior.muPost, inputs), 0, "derivative at posterior mean");
  approx(M.objectiveCurvature(inputs), posterior.tauPost, "objective curvature");
  assert(M.objectiveCurvature(inputs) > 0, "curvature positive");
  assert(M.objective(posterior.muPost - 0.01, inputs) > M.objective(posterior.muPost, inputs), "objective rises left");
  assert(M.objective(posterior.muPost + 0.01, inputs) > M.objective(posterior.muPost, inputs), "objective rises right");
  return `J'(mu_post)≈0; J''=${M.objectiveCurvature(inputs)} > 0`;
});

runCase("H", "Phase 1 posterior invariants and rendering independence", () => {
  const random = seededRandom(0x51a7c0de);
  for (let i = 0; i < 500; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -100 + 200 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const before = JSON.stringify(inputs);
    const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    approx(posterior.weightP + posterior.weightS, 1, `weight sum ${i}`);
    assert(posterior.weightP > 0 && posterior.weightP < 1, `prior weight bounds ${i}`);
    assert(posterior.weightS > 0 && posterior.weightS < 1, `observation weight bounds ${i}`);
    assert(posterior.muPost >= Math.min(inputs.muP, inputs.y) - ABS_TOL, `posterior lower ${i}`);
    assert(posterior.muPost <= Math.max(inputs.muP, inputs.y) + ABS_TOL, `posterior upper ${i}`);
    approx(posterior.tauPost, posterior.tauP + posterior.tauS, `precision sum ${i}`);
    assert(posterior.variancePost < Math.min(inputs.sigmaP ** 2, inputs.sigmaS ** 2), `variance contraction ${i}`);
    const bounds = M.calculatePlotBounds(inputs);
    approx(bounds.min, Math.min(inputs.muP, inputs.y, posterior.muPost) - 4 * bounds.sigmaMax, `plot min ${i}`);
    approx(bounds.max, Math.max(inputs.muP, inputs.y, posterior.muPost) + 4 * bounds.sigmaMax, `plot max ${i}`);
    assert(JSON.stringify(inputs) === before, `bounds do not mutate ${i}`);
  }
  assert(M.validateInputs({ muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 }).ok, "defaults validate");
  for (const candidate of [
    { muP: 40, y: 70, sigmaP: 0, sigmaS: 5, alpha: 0.25 },
    { muP: 40, y: 70, sigmaP: 10, sigmaS: Infinity, alpha: 0.25 },
    { muP: -101, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 },
    { muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 1.01 }
  ]) assert(!M.validateInputs(candidate).ok, "invalid direct case rejected");
  return "500 deterministic randomized Phase 1 cases; no mutation; invalid direct inputs rejected";
});

runCase("I", "embedded parity and preserved public controls", () => {
  const htmlPath = path.join(__dirname, "predictive-processing-version-3.html");
  assert(fs.existsSync(htmlPath), "Version 2 distributable is missing");
  const html = fs.readFileSync(htmlPath, "utf8");
  for (const label of [
    "Prior mean", "Observation", "Prior uncertainty (SD)", "Observation uncertainty (SD)",
    "Iteration step", "Posterior mean", "Current estimate", "Observation weight"
  ]) assert(html.includes(label), `required preserved label missing: ${label}`);
  for (const id of ["reset-button", "step-button", "play-button", "pause-button", "converge-button"]) {
    assert(html.includes(`id="${id}"`), `trajectory action missing: ${id}`);
  }
  const embeddedMatch = html.match(/<script id="model-core">([\s\S]*?)<\/script>/);
  assert(Boolean(embeddedMatch), "embedded model core missing");
  const context = {};
  vm.runInNewContext(embeddedMatch[1], context, { filename: "embedded-phase-3-model.js" });
  assert(Boolean(context.PPModel), "embedded model core did not expose PPModel");
  const embedded = context.PPModel;
  const random = seededRandom(0x2c02da7a);
  for (let i = 0; i < 500; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -180 + 360 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const a = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const b = embedded.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    for (const key of ["tauP", "tauS", "tauPost", "variancePost", "sigmaPost", "weightP", "weightS", "muPost"]) {
      approx(b[key], a[key], `embedded posterior parity ${i} ${key}`);
    }
    approx(embedded.oneStep(inputs.muP, inputs).nextEstimate, M.oneStep(inputs.muP, inputs).nextEstimate, `embedded step parity ${i}`);
  }
  const pcg = embedded.PCG32(42n, 54n);
  const vector = Array.from({ length: 6 }, () => embedded.nextUint32(pcg).toString(16).padStart(8, "0"));
  assert(vector.join(" ") === "a15c02b7 7b47f409 ba1d3330 83d2f293 bfa4784b cbed606e", "embedded PCG vector");
  return "500 randomized standalone/embedded cases plus RNG fixture; Phase 1 controls preserved";
});

runCase("J", "generator golden case", () => {
  const generated = M.generateObservation(100, 10, 4.5);
  approx(generated.epsilon, 45, "epsilon=sigma_s*z");
  approx(generated.y, 145, "y=x*+epsilon");
  const posterior = M.calculatePosterior(40, generated.y, 10, 10);
  approx(posterior.muPost, 92.5, "posterior for generated y=145");
  const zero = M.generateObservation(-13.25, 7, 0);
  assert(Object.is(zero.epsilon, 0) || Object.is(zero.epsilon, -0), "z=0 gives epsilon=0");
  approx(zero.y, -13.25, "z=0 gives y=x*");
  return "z=4.5 -> epsilon=45, y=145, mu_post=92.5; injected z=0 remains explicit";
});

runCase("K", "inference non-leakage", () => {
  const random = seededRandom(0x4ea22c11);
  for (let inferenceCase = 0; inferenceCase < 100; inferenceCase += 1) {
    const muP = -100 + 200 * random();
    const y = -250 + 500 * random();
    const sigmaP = 1 + 49 * random();
    const sigmaS = 1 + 49 * random();
    const alpha = 0.05 + 0.95 * random();
    const baseline = M.calculatePosterior(muP, y, sigmaP, sigmaS);
    const baselineStep = M.oneStep(muP, { muP, y, sigmaP, sigmaS, alpha });
    for (let metadataCase = 0; metadataCase < 100; metadataCase += 1) {
      const metadata = {
        xStar: -1e6 + 2e6 * random(), epsilon: -1e6 + 2e6 * random(),
        seed: BigInt(Math.floor(random() * 1e9)), index: Math.floor(random() * 10000),
        batchMean: -1e6 + 2e6 * random()
      };
      assert(Number.isFinite(metadata.xStar + metadata.epsilon + Number(metadata.seed) + metadata.index + metadata.batchMean), `metadata finite ${inferenceCase}/${metadataCase}`);
      const posterior = M.calculatePosterior(muP, y, sigmaP, sigmaS);
      const step = M.oneStep(muP, { muP, y, sigmaP, sigmaS, alpha });
      approx(posterior.muPost, baseline.muPost, `metadata-independent mean ${inferenceCase}/${metadataCase}`);
      approx(posterior.variancePost, baseline.variancePost, `metadata-independent variance ${inferenceCase}/${metadataCase}`);
      approx(step.nextEstimate, baselineStep.nextEstimate, `metadata-independent recurrence ${inferenceCase}/${metadataCase}`);
    }
  }
  assert(M.calculatePosterior.length === 4, "posterior accepts only muP, y, sigmaP, sigmaS");
  assert(M.oneStep.length === 2, "recurrence accepts estimate and inference inputs only");
  return "100 inference cases × 100 metadata variants; posterior and recurrence unchanged";
});

runCase("L", "PCG32 conformance, open interval, and reset", () => {
  const state = M.PCG32(42n, 54n);
  const actual = Array.from({ length: 6 }, () => M.nextUint32(state).toString(16).padStart(8, "0"));
  assert(actual.join(" ") === "a15c02b7 7b47f409 ba1d3330 83d2f293 bfa4784b cbed606e", "PCG32 frozen vector");
  assert(M.uint32ToOpenUnit(0) > 0, "r=0 converts above zero");
  assert(M.uint32ToOpenUnit(0xffffffff) < 1, "r=2^32-1 converts below one");
  assertThrows(() => M.uint32ToOpenUnit(-1), "negative uniform source rejected");
  assertThrows(() => M.uint32ToOpenUnit(0x100000000), "oversized uniform source rejected");
  const generator = M.createNormalGenerator(0xffffffffffffffffn);
  const prefix = Array.from({ length: 1001 }, () => generator.nextNormal());
  generator.reset();
  prefix.forEach((expected, index) => approx(generator.nextNormal(), expected, `reset replay ${index}`, 0, 0));
  return "integer fixture exact; uniform endpoints open; 1,001 normal draws replay exactly";
});

runCase("M", "Box–Muller conformance and pair caching", () => {
  const expected = [
    -0.95433697680742191, 0.11102823609965012, -0.79500634283990712,
    -0.074835523119122074, 0.21960053811239061, -0.72860660841590474
  ];
  const generator = M.createNormalGenerator(42n);
  expected.forEach((value, index) => approx(generator.nextNormal(), value, `normal fixture ${index}`));
  assert(generator.getIndex() === 6, "six normal indices consumed");
  assert(generator.getUniformCount() === 6, "six uniforms consumed for three cached pairs");
  generator.reset(42n);
  const first = generator.next();
  const second = generator.next();
  assert(first.index === 0 && second.index === 1, "draw indices are 0 then 1");
  approx(first.z, expected[0], "first indexed draw");
  approx(second.z, expected[1], "cached indexed draw");
  assert(generator.getUniformCount() === 2, "cached second normal consumes no new uniforms");
  return "six frozen normals; both outputs used in order; cache/index reset verified";
});

runCase("N", "batch prefix stability and independent trials", () => {
  const inputs = { muP: -12.5, sigmaP: 14, xStar: 33.25, sigmaS: 6.5 };
  const batches = [100, 1000, 10000].map((n) => M.generateIndependentBatch(inputs, 42n, n));
  for (let index = 0; index < 100; index += 1) {
    assert(JSON.stringify(batches[0].rows[index]) === JSON.stringify(batches[1].rows[index]), `100/1000 prefix row ${index}`);
    assert(JSON.stringify(batches[0].rows[index]) === JSON.stringify(batches[2].rows[index]), `100/10000 prefix row ${index}`);
  }
  for (let index = 0; index < 1000; index += 1) {
    assert(JSON.stringify(batches[1].rows[index]) === JSON.stringify(batches[2].rows[index]), `1000/10000 prefix row ${index}`);
  }
  const expectedSigmaPost = M.calculatePosterior(inputs.muP, 0, inputs.sigmaP, inputs.sigmaS).sigmaPost;
  for (const row of batches[2].rows) {
    const exact = M.calculatePosterior(inputs.muP, row.y, inputs.sigmaP, inputs.sigmaS);
    approx(row.muPost, exact.muPost, `independent row mean ${row.trialIndex}`, 0, 0);
    approx(row.sigmaPost, expectedSigmaPost, `constant row sigma ${row.trialIndex}`, 0, 0);
  }
  const reversed = [...batches[0].rows].reverse();
  reversed.forEach((row) => {
    const exact = M.calculatePosterior(inputs.muP, row.y, inputs.sigmaP, inputs.sigmaS);
    approx(row.muPost, exact.muPost, `permutation-only row ${row.trialIndex}`, 0, 0);
  });
  const changedPrior = { ...inputs, muP: inputs.muP + 10, sigmaP: inputs.sigmaP + 3 };
  const recomputed = M.generateIndependentBatch(changedPrior, 42n, 100);
  let changedPosteriorCount = 0;
  recomputed.rows.forEach((row, index) => {
    approx(row.y, batches[0].rows[index].y, `prior-only recomputation preserves observation ${index}`, 0, 0);
    approx(row.z, batches[0].rows[index].z, `prior-only recomputation preserves normal draw ${index}`, 0, 0);
    const exact = M.calculatePosterior(changedPrior.muP, row.y, changedPrior.sigmaP, changedPrior.sigmaS);
    approx(row.muPost, exact.muPost, `prior-only recomputation updates posterior ${index}`, 0, 0);
    if (row.muPost !== batches[0].rows[index].muPost) changedPosteriorCount += 1;
  });
  assert(changedPosteriorCount === 100, "prior-only recomputation must update every posterior mean");

  const extremes = [
    { muP: -100, sigmaP: 1, xStar: -100, sigmaS: 1 },
    { muP: 100, sigmaP: 50, xStar: 100, sigmaS: 50 },
    { muP: -100, sigmaP: 50, xStar: 100, sigmaS: 1 },
    { muP: 100, sigmaP: 1, xStar: -100, sigmaS: 50 }
  ];
  for (const seed of [0n, M.UINT64_MASK]) {
    for (const extremeInputs of extremes) {
      for (const n of [100, 1000, 10000]) {
        const extremeBatch = M.generateIndependentBatch(extremeInputs, seed, n);
        assert(extremeBatch.rows.length === n, `extreme batch row count seed=${seed} n=${n}`);
        assert(extremeBatch.rows.every((row) => [row.z, row.epsilon, row.y, row.muPost, row.sigmaPost].every(Number.isFinite)), `all extreme batch rows finite seed=${seed} n=${n}`);
        assert([extremeBatch.summaries.observation.mean, extremeBatch.summaries.observation.sampleVariance,
          extremeBatch.summaries.posteriorMean.mean, extremeBatch.summaries.posteriorMean.sampleVariance,
          extremeBatch.theory.observation.mean, extremeBatch.theory.observation.sd,
          extremeBatch.theory.posteriorMean.mean, extremeBatch.theory.posteriorMean.sd]
          .every(Number.isFinite), `extreme batch summaries/theory finite seed=${seed} n=${n}`);
      }
    }
  }
  const fullPrecisionBatch = M.generateIndependentBatch(inputs, 42n, 100);
  assert(fullPrecisionBatch.rows.some((row) => row.muPost !== Number(row.muPost.toFixed(3))), "batch rows retain more than display precision");
  assert(fullPrecisionBatch.summaries.observation.mean === M.summarizeSamples(fullPrecisionBatch.observations).mean, "batch summary retains full Number precision");
  return "100/1,000/10,000 prefixes identical; every row uses unchanged one-observation posterior; prior-only recomputation preserves draws; seed/parameter/batch extrema remain finite; full precision retained";
});

runCase("O", "analytical sampling distributions", () => {
  const random = seededRandom(0xa11f3c42);
  for (let i = 0; i < 500; i += 1) {
    const muP = -100 + 200 * random();
    const xStar = -100 + 200 * random();
    const sigmaP = 1 + 49 * random();
    const sigmaS = 1 + 49 * random();
    const theory = M.calculateSamplingTheory(muP, sigmaP, xStar, sigmaS);
    const posterior = M.calculatePosterior(muP, xStar, sigmaP, sigmaS);
    approx(theory.observation.mean, xStar, `observation mean ${i}`);
    approx(theory.observation.sd, sigmaS, `observation sd ${i}`);
    approx(theory.posteriorMean.mean, posterior.weightP * muP + posterior.weightS * xStar, `posterior-mean mean ${i}`);
    approx(theory.posteriorMean.sd, posterior.weightS * sigmaS, `posterior-mean sd ${i}`);
    approx(theory.conditionalPosterior.sd, posterior.sigmaPost, `conditional posterior sd ${i}`);
    assert(Math.abs(theory.posteriorMean.sd - theory.conditionalPosterior.sd) > ABS_TOL || sigmaP === sigmaS, `distinct SD quantities calculated ${i}`);
  }
  return "500 randomized exact affine-transform derivations; conditional and across-trial SDs separate";
});

runCase("P", "deterministic statistical smoke", () => {
  const generator = M.createNormalGenerator(42n);
  const values = new Array(200000);
  for (let i = 0; i < values.length; i += 1) values[i] = generator.nextNormal();
  const summary = M.summarizeSamples(values);
  assert(Math.abs(summary.mean) < 0.01, `mean smoke bound: ${summary.mean}`);
  assert(Math.abs(summary.sampleVariance - 1) < 0.02, `variance smoke bound: ${summary.sampleVariance}`);
  return `n=200000; mean=${summary.mean}; unbiased variance=${summary.sampleVariance}; gross-defect check only, not RNG certification`;
});

runCase("Q", "unbounded generated observation", () => {
  const generated = M.generateObservation(100, 10, 4.5);
  assert(generated.y === 145, "generated y is not clamped");
  assert(!M.validateDirectControl("y", generated.y).ok, "y=145 remains outside direct teaching control");
  const inference = { muP: 40, y: generated.y, sigmaP: 10, sigmaS: 10, alpha: 0.25 };
  assert(M.validateInferenceValues(inference).ok, "finite generated y=145 is valid for inference");
  approx(M.calculatePosterior(inference.muP, inference.y, inference.sigmaP, inference.sigmaS).muPost, 92.5, "exact unclamped posterior");
  const bounds = M.calculatePlotBounds(inference, [100]);
  assert(bounds.min < 40 && bounds.max > 145, "plot expands around all centers");
  return "x*=100, sigma_s=10, z=4.5 -> y=145 accepted; mu_post=92.5; bounds expand";
});

runCase("R", "blank-safe numeric and seed parsing", () => {
  for (const raw of ["", " ", "\n\t", "Infinity", "NaN", "1x", null, undefined]) {
    assert(!M.parseNumericInput(raw).ok, `numeric input rejected: ${String(raw)}`);
  }
  for (const raw of ["0", "-0", "40", " 40.5 ", 12.25]) assert(M.parseNumericInput(raw).ok, `numeric input accepted: ${raw}`);
  for (const key of ["muP", "y", "xStar", "sigmaP", "sigmaS", "alpha"]) {
    assert(!M.parseNumericInput("   ").ok, `blank rejected before ${key} coercion`);
  }
  for (const raw of ["", " ", "-1", "0x", "0xgg", "1.5", "18446744073709551616", null, undefined]) {
    assert(!M.parseSeed(raw).ok, `seed rejected: ${String(raw)}`);
  }
  for (const [raw, expected] of [["0", "0"], ["42", "42"], ["0x2a", "42"], ["0xffffffffffffffff", "18446744073709551615"]]) {
    const parsed = M.parseSeed(raw);
    assert(parsed.ok && parsed.canonical === expected, `seed accepted/canonicalized: ${raw}`);
  }
  return "blank/whitespace/non-finite inputs and malformed seeds rejected before coercion; uint64 decimal/hex canonicalized";
});

runCase("S", "render-data and histogram accuracy", () => {
  const inputs = { muP: -100, y: 100, sigmaP: 50, sigmaS: 1, alpha: 0.25 };
  const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
  const bounds = M.calculatePlotBounds(inputs);
  for (const descriptor of [
    { mean: inputs.muP, sd: inputs.sigmaP },
    { mean: inputs.y, sd: inputs.sigmaS },
    { mean: posterior.muPost, sd: posterior.sigmaPost }
  ]) {
    const curve = M.generateGaussianCurve(descriptor.mean, descriptor.sd, bounds);
    const meanPoint = curve.points.find((point) => point.x === descriptor.mean);
    assert(Boolean(meanPoint), `curve includes exact mean ${descriptor.mean}`);
    approx(meanPoint.density, 1 / (descriptor.sd * Math.sqrt(2 * Math.PI)), `exact peak ${descriptor.mean}`);
    for (let index = 1; index < curve.points.length; index += 1) {
      const left = curve.points[index - 1].x;
      const right = curve.points[index].x;
      if (right >= descriptor.mean - 4 * descriptor.sd && left <= descriptor.mean + 4 * descriptor.sd) {
        assert(right - left <= descriptor.sd / 8 + 1e-12, `curve spacing ${descriptor.mean}/${index}`);
      }
    }
  }
  const batch = M.generateIndependentBatch({ muP: 40, sigmaP: 10, xStar: 100, sigmaS: 10 }, 42n, 10000);
  for (const [values, theory] of [
    [batch.observations, batch.theory.observation],
    [batch.posteriorMeans, batch.theory.posteriorMean]
  ]) {
    const histogram = M.calculateHistogram(values, theory);
    assert(histogram.countTotal === values.length, "histogram counts all samples");
    approx(histogram.bins.reduce((sum, bin) => sum + bin.density * histogram.binWidth, 0), 1, "histogram density integrates to one");
    assert(histogram.min <= Math.min(...values) && histogram.max >= Math.max(...values), "histogram bounds include all samples");
    assert(histogram.scale === "density", "histogram/theoretical overlay declares density scale");
  }
  return "exact curve means/peaks; SD/8 spacing at extreme; all 10,000 samples counted with compatible density scaling";
});

runCase("T", "mode and UI state-machine contract", () => {
  const html = fs.readFileSync(path.join(__dirname, "predictive-processing-version-3.html"), "utf8");
  for (const id of [
    "mode-direct", "mode-simulation", "apply-seed-button", "generate-button", "reset-sequence-button",
    "batch-size", "run-batch-button", "batch-view-observations", "batch-view-posterior"
  ]) assert(html.includes(`id="${id}"`), `state control missing: ${id}`);
  for (const label of [
    "Choose observation directly", "Generate observation from a true state", "True state for simulation",
    "Standardized error", "Realized observation error", "Generated observation", "Normal draw index",
    "Independent trial count", "Observation sampling distribution",
    "Sampling distribution of one-observation posterior means"
  ]) assert(html.includes(label), `controlled simulation label missing: ${label}`);
  assert(html.includes("No observation generated yet."), "empty simulation state label missing");
  assert(html.includes("Trials are not sequential updates"), "independent-trial statement missing");
  return "native mode/generator/batch controls and frozen labels present";
});

runCase("U", "accessibility and live-region source safeguards", () => {
  const html = fs.readFileSync(path.join(__dirname, "predictive-processing-version-3.html"), "utf8");
  assert(/<fieldset[^>]*>[\s\S]*?id="mode-direct"[\s\S]*?id="mode-simulation"[\s\S]*?<\/fieldset>/.test(html), "native mode fieldset missing");
  assert(!/role=["']tab(?:list)?["']/.test(html), "custom tab semantics prohibited");
  const canvasTags = [...html.matchAll(/<canvas\b[^>]*>/g)].map((match) => match[0]);
  assert(canvasTags.length >= 4, "four or more named canvases required");
  canvasTags.forEach((tag, index) => {
    assert(/role="img"/.test(tag), `canvas role ${index}`);
    assert(/aria-label="[^"]+"/.test(tag), `canvas name ${index}`);
    assert(/aria-describedby="[^"]+"/.test(tag), `canvas summary association ${index}`);
  });
  const liveRegions = [...html.matchAll(/aria-live="polite"/g)];
  assert(liveRegions.length === 1, `exactly one polite status region expected, found ${liveRegions.length}`);
  assert(html.includes("@media (prefers-reduced-motion: reduce)"), "reduced-motion rule missing");
  return `${canvasTags.length} canvases named and summary-associated; one polite status region; native modes; reduced motion`;
});

runCase("V", "semantic, offline, and claim safeguards", () => {
  const htmlPath = path.join(__dirname, "predictive-processing-version-3.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const modelSource = fs.readFileSync(path.join(__dirname, "phase-3-model.js"), "utf8");
  const protectedText = [...html.matchAll(/<(?:label|legend|h1|h2|h3|button|output|dt|th|option)[^>]*>([\s\S]*?)<\/(?:label|legend|h1|h2|h3|button|output|dt|th|option)>/gi)]
    .map((match) => match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase())
    .join("\n");
  for (const term of [
    "prediction strength", "effective precision", "noise drag", "updated belief", "sampled signal",
    "normal perception", "anxiety", "meditation", "psychosis", "psychedelic state", "ego dissolution",
    "neural learning rate", "true posterior distribution"
  ]) assert(!protectedText.includes(term), `prohibited public label: ${term}`);
  assert(!modelSource.includes("Math" + ".random"), "stochastic core must not use ambient random source");
  assert(!/(?:noise|sine)Drift/.test(modelSource), "deterministic sine/noise drift must be absent");
  assert(!/function\s+clamp\s*\(/.test(modelSource), "model clamp helper must be absent");
  assert(!/<script[^>]+src\s*=/.test(html), "no external script");
  assert(!/<link[^>]+rel=["']stylesheet["']/.test(html), "no external stylesheet");
  assert(!/<img[^>]+src=["']https?:/.test(html), "no remote image");
  for (const phrase of [
    "scalar", "static", "linear-Gaussian", "generator truth", "independent trials", "not a brain or clinical simulation",
    "Conditional posterior uncertainty", "Across-trial posterior-mean variability"
  ]) assert(html.toLowerCase().includes(phrase.toLowerCase()), `scope phrase missing: ${phrase}`);
  const limitations = html.match(/<ol class="limitations-list">([\s\S]*?)<\/ol>/);
  assert(Boolean(limitations), "limitations list missing");
  assert((limitations[1].match(/<li>/g) || []).length === 16, "all sixteen Phase 3 scientific limitations must be visible");
  for (const href of [
    "https://doi.org/10.6028/NIST.TN.1900", "https://doi.org/10.1214/aoms/1177706645",
    "https://www.pcg-random.org/pdf/hmc-cs-2014-0905.pdf", "https://www.pcg-random.org/download.html",
    "https://doi.org/10.6028/NIST.SP.800-22r1a", "https://www.nist.gov/pml/nist-technical-note-1297",
    "https://doi.org/10.1038/415429a", "https://www.w3.org/TR/WCAG22/"
  ]) assert(html.includes(`href="${href}"`), `required source link missing: ${href}`);
  return "controlled labels clean; no hidden stochastic drift/clamp; no external runtime asset; preserved scope, sixteen Phase 3 limitations, and authoritative source links present";
});

runCase("W", "objective identity", () => {
  const random = seededRandom(0x3f0b1ec7);
  for (let i = 0; i < 2000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -300 + 600 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const muA = -400 + 800 * random();
    const muB = -400 + 800 * random();
    const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const components = M.calculateObjectiveComponents(muA, inputs);
    approx(components.total, components.sensory + components.prior, `component sum ${i}`);
    const negativeLogDifference = 0.5 * posterior.piS * ((inputs.y - muA) ** 2 - (inputs.y - muB) ** 2)
      + 0.5 * posterior.piP * ((muA - inputs.muP) ** 2 - (muB - inputs.muP) ** 2);
    approx(M.objective(muA, inputs) - M.objective(muB, inputs), negativeLogDifference, `negative-log difference ${i}`);
    approx(posterior.piP, posterior.tauP, `pi/tau prior alias ${i}`, 0, 0);
    approx(posterior.piS, posterior.tauS, `pi/tau observation alias ${i}`, 0, 0);
  }
  return "2,000 randomized component-sum, Gaussian negative-log-posterior-difference, and precision-alias checks";
});

runCase("X", "derivative and curvature", () => {
  const random = seededRandom(0x63dd2471);
  for (let i = 0; i < 2000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -250 + 500 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const mu = -300 + 600 * random();
    const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const expectedDerivative = posterior.piS * (mu - inputs.y) + posterior.piP * (mu - inputs.muP);
    approx(M.objectiveDerivative(mu, inputs), expectedDerivative, `analytic derivative ${i}`);
    approx(M.objectiveCurvature(inputs), posterior.piP + posterior.piS, `constant curvature ${i}`);
    assert(M.objectiveCurvature(inputs) > 0, `positive curvature ${i}`);
    const h = 1e-4 * Math.max(1, Math.abs(mu));
    const finiteDifference = (M.objective(mu + h, inputs) - M.objective(mu - h, inputs)) / (2 * h);
    approx(finiteDifference, expectedDerivative, `finite-difference corroboration ${i}`, 2e-7, 2e-7);
  }
  return "2,000 randomized analytic derivative, finite-difference corroboration, and positive constant-curvature checks";
});

runCase("Y", "posterior minimizer", () => {
  const random = seededRandom(0x9e6a2045);
  for (let i = 0; i < 2000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -300 + 600 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const solved = (posterior.piS * inputs.y + posterior.piP * inputs.muP) / (posterior.piP + posterior.piS);
    approx(solved, posterior.muPost, `stationary solution/posterior parity ${i}`);
    approx(M.objectiveDerivative(posterior.muPost, inputs), 0, `derivative at target ${i}`);
    approx(M.objectiveMinimum(inputs), M.objective(posterior.muPost, inputs), `minimum value ${i}`, 0, 0);
  }
  return "2,000 randomized stationary-point, analytical-posterior, zero-derivative, and minimum-value checks";
});

runCase("Z", "update equivalence", () => {
  const random = seededRandom(0x815af19b);
  for (let i = 0; i < 3000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -500 + 1000 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const mu = -500 + 1000 * random();
    const d = M.calculateDynamicsDiagnostics(mu, inputs);
    approx(d.eta, inputs.alpha / (d.posterior.piP + d.posterior.piS), `derived eta ${i}`);
    approx(d.increment, d.eta * (d.weightedSensoryContribution + d.weightedPriorContribution), `raw gradient increment ${i}`);
    approx(d.nextEstimate, mu + d.increment, `authoritative weighted update ${i}`);
    approx(d.nextEstimate, d.equivalentNextEstimate, `posterior-relaxation parity ${i}`);
    assert(d.updateEquivalent, `update parity flag ${i}`);
    approx(M.oneStep(mu, inputs).nextEstimate, d.nextEstimate, `oneStep delegates to diagnostics ${i}`, 0, 0);
  }
  return "3,000 randomized raw-step, weighted-error, posterior-relaxation, and oneStep-authority checks";
});

runCase("AA", "closed-form convergence", () => {
  const base = { muP: -47, y: 129, sigmaP: 13, sigmaS: 4, alpha: 0.25 };
  for (const alpha of [0.05, 0.25, 0.6, 1]) {
    const inputs = { ...base, alpha };
    const target = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS).muPost;
    for (const mu0 of [inputs.muP, -300, 0, 275.5]) {
      let estimate = mu0;
      for (let k = 0; k <= 200; k += 1) {
        approx(estimate, M.closedFormEstimateFrom(mu0, k, inputs), `general closed form alpha=${alpha} mu0=${mu0} k=${k}`);
        approx(estimate - target, (1 - alpha) ** k * (mu0 - target), `error recurrence alpha=${alpha} mu0=${mu0} k=${k}`);
        if (k < 200) estimate = M.oneStep(estimate, inputs).nextEstimate;
      }
    }
    for (let k = 0; k <= 200; k += 1) approx(M.closedFormEstimate(k, inputs), M.closedFormEstimateFrom(inputs.muP, k, inputs), `inherited/general closed form parity alpha=${alpha} k=${k}`, 0, 0);
  }
  return "general and inherited closed forms plus exact error recurrence through k=200 for four permitted alpha fixtures";
});

runCase("AB", "stability boundaries", () => {
  const base = { muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 };
  const target = M.calculatePosterior(base.muP, base.y, base.sigmaP, base.sigmaS).muPost;
  const mu0 = -20;
  const estimate = (alpha, k) => M.closedFormEstimateFrom(mu0, k, { ...base, alpha });
  approx(estimate(0, 10), mu0, "alpha=0 stagnation", 0, 0);
  assert(estimate(0.5, 1) > mu0 && estimate(0.5, 1) < target, "0<alpha<1 moves toward target without crossing");
  approx(estimate(1, 1), target, "alpha=1 reaches target");
  approx(estimate(1, 2), target, "alpha=1 remains stationary");
  assert(Math.sign(estimate(1.5, 1) - target) === -Math.sign(mu0 - target), "1<alpha<2 crosses target");
  assert(Math.abs(estimate(1.5, 1) - target) < Math.abs(mu0 - target), "1<alpha<2 contracts error");
  approx(estimate(2, 2), mu0, "alpha=2 two-cycle returns to initial estimate");
  approx(Math.abs(estimate(2, 1) - target), Math.abs(mu0 - target), "alpha=2 preserves error magnitude");
  assert(Math.abs(estimate(-0.1, 10) - target) > Math.abs(mu0 - target), "alpha<0 diverges");
  assert(Math.abs(estimate(2.1, 10) - target) > Math.abs(mu0 - target), "alpha>2 diverges");
  for (const alpha of [0, 1.5, 2, -0.1, 2.1]) assert(!M.validateInferenceValues({ ...base, alpha }).ok, `UI validation rejects alpha=${alpha}`);
  return "stagnation, monotone convergence, one-step solution, oscillatory convergence, two-cycle, divergence, and UI rejection boundaries";
});

runCase("AC", "objective contraction", () => {
  const random = seededRandom(0xf332a489);
  for (let i = 0; i < 3000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -500 + 1000 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const mu = -500 + 1000 * random();
    const d = M.calculateDynamicsDiagnostics(mu, inputs);
    approx(d.currentGapDirect, d.currentGapCompletedSquare, `current completed-square gap ${i}`);
    approx(d.nextGapDirect, d.nextGapCompletedSquare, `next completed-square gap ${i}`);
    approx(d.nextGapCompletedSquare, (1 - inputs.alpha) ** 2 * d.currentGapCompletedSquare, `per-step gap contraction ${i}`);
    approx(M.closedFormObjectiveGap(d.currentGapCompletedSquare, 1, inputs.alpha), d.nextGapCompletedSquare, `closed-form gap one step ${i}`);
    assert(Math.abs(d.nextEstimate - d.posteriorTarget) <= Math.abs(mu - d.posteriorTarget) + 1e-12, `absolute error nonincrease ${i}`);
    assert(d.nextGapCompletedSquare <= d.currentGapCompletedSquare + 1e-12, `objective gap nonincrease ${i}`);
  }
  return "3,000 randomized completed-square identities, exact contraction, closed-form gap, and monotonicity checks";
});

runCase("AD", "stopping rule", () => {
  const inputs = { muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 };
  const run = M.generateTrajectory(inputs);
  assert(run.converged && !run.hitSafetyLimit, "default run converges below inherited threshold");
  assert(run.residual < M.CONVERGENCE_TOLERANCE, "convergence claim requires residual below threshold");
  let current = inputs.muP;
  run.estimates.forEach((expected, index) => {
    approx(current, expected, `Step/Run prefix parity ${index}`, 0, 0);
    if (index < run.estimates.length - 1) current = M.oneStep(current, inputs).nextEstimate;
  });
  const limited = M.generateTrajectory({ ...inputs, alpha: 0.05 }, { tolerance: 1e-30, maxSteps: 1 });
  assert(!limited.converged && limited.hitSafetyLimit && limited.iterations === 1, "safety-limit result warns without convergence claim");
  approx(M.convergenceResidual(inputs.muP, inputs), Math.abs(inputs.muP - 64) / Math.max(Math.abs(inputs.y - inputs.muP), Math.sqrt(20)), "inherited dimensionless residual");
  return `default converged at k=${run.iterations}; exact Step/Run prefix; forced one-step safety-limit warning without false convergence`;
});

runCase("AE", "simulation non-leakage", () => {
  const random = seededRandom(0x47db62b1);
  for (let inferenceCase = 0; inferenceCase < 100; inferenceCase += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -400 + 800 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const mu = -300 + 600 * random();
    const baselineObjective = M.objective(mu, inputs);
    const baselineDiagnostics = M.calculateDynamicsDiagnostics(mu, inputs);
    const baselineTrajectory = M.generateTrajectory(inputs, { maxSteps: 200 });
    for (let metadataCase = 0; metadataCase < 100; metadataCase += 1) {
      const metadata = {
        xStar: -1e6 + 2e6 * random(), error: -1e6 + 2e6 * random(),
        seed: BigInt(Math.floor(random() * 1e9)), drawIndex: Math.floor(random() * 10000),
        batchSize: [100, 1000, 10000][metadataCase % 3], batchMean: -1e6 + 2e6 * random()
      };
      assert(Number.isFinite(metadata.xStar + metadata.error + Number(metadata.seed) + metadata.drawIndex + metadata.batchSize + metadata.batchMean), `metadata finite ${inferenceCase}/${metadataCase}`);
      approx(M.objective(mu, inputs), baselineObjective, `metadata-independent objective ${inferenceCase}/${metadataCase}`, 0, 0);
      const diagnostics = M.calculateDynamicsDiagnostics(mu, inputs);
      for (const key of ["nextEstimate", "derivative", "currentObjective", "currentGapDirect", "currentResidual"]) {
        approx(diagnostics[key], baselineDiagnostics[key], `metadata-independent diagnostics ${key} ${inferenceCase}/${metadataCase}`, 0, 0);
      }
      assert(JSON.stringify(M.generateTrajectory(inputs, { maxSteps: 200 })) === JSON.stringify(baselineTrajectory), `metadata-independent trajectory ${inferenceCase}/${metadataCase}`);
    }
  }
  return "100 fixed-inference cases × 100 generator/batch metadata variants leave objective, diagnostics, trajectory, and convergence unchanged";
});

runCase("AF", "Phase 2 independence", () => {
  const inputs = { muP: 40, y: 70, sigmaP: 10, sigmaS: 5, alpha: 0.25 };
  const before = M.calculateDynamicsDiagnostics(50.5, inputs);
  for (const n of [100, 1000, 10000]) {
    const batch = M.generateIndependentBatch({ muP: inputs.muP, sigmaP: inputs.sigmaP, xStar: 75, sigmaS: inputs.sigmaS }, 42n, n);
    assert(batch.rows.length === n, `batch size ${n}`);
    for (const row of batch.rows) {
      for (const prohibited of ["iteration", "trajectory", "alpha", "eta", "objective", "updatedPrior", "previousTrial"]) {
        assert(!Object.hasOwn(row, prohibited), `batch row ${row.trialIndex} excludes ${prohibited}`);
      }
      const posterior = M.calculatePosterior(inputs.muP, row.y, inputs.sigmaP, inputs.sigmaS);
      approx(row.muPost, posterior.muPost, `batch row remains analytical ${n}/${row.trialIndex}`, 0, 0);
    }
    const after = M.calculateDynamicsDiagnostics(50.5, inputs);
    assert(JSON.stringify(after) === JSON.stringify(before), `batch ${n} leaves active dynamics unchanged`);
  }
  return "100/1,000/10,000 row schemas contain no iterative/sequential fields; every row is analytical and active diagnostics stay unchanged";
});

runCase("AG", "dynamics state-machine contract", () => {
  const html = fs.readFileSync(path.join(__dirname, "predictive-processing-version-3.html"), "utf8");
  for (const id of [
    "dynamics-view-estimate", "dynamics-view-objective", "reset-button", "step-button", "play-button",
    "pause-button", "converge-button", "cadence-select", "mode-direct", "mode-simulation"
  ]) assert(html.includes(`id="${id}"`), `dynamics state control missing: ${id}`);
  assert(/id="dynamics-view-estimate"[^>]*value="estimate"[^>]*checked/.test(html), "estimate view is the page-load default");
  assert(html.includes("state.dynamicsView = event.target.value"), "view selector updates presentation state");
  const viewHandler = html.match(/for \(const radio of \[\$\("dynamics-view-estimate"\)[\s\S]*?\n      \}/);
  assert(Boolean(viewHandler), "native dynamics-view handler missing");
  for (const prohibited of ["doStep(", "resetTrajectory(", "nextNormal(", "generateIndependentBatch("]) {
    assert(!viewHandler[0].includes(prohibited), `view switch must not invoke ${prohibited}`);
  }
  assert(html.includes("state.timer = setInterval(() => doStep"), "Play invokes the shared step function");
  assert(html.includes("while (M.convergenceResidual") && html.includes("doStep({ deferRender: true"), "Run to convergence reuses shared step function");
  return "native default view, presentation-only switching, shared Step/Play/Run path, and preserved mode/transport controls verified in source";
});

runCase("AH", "objective rendering", () => {
  const random = seededRandom(0x2bd611c0);
  for (let i = 0; i < 1000; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -1000 + 2000 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const current = -1000 + 2000 * random();
    const curve = M.generateObjectiveCurve(inputs, { currentEstimate: current });
    const posterior = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const exactMarks = [inputs.muP, inputs.y, posterior.muPost, current, curve.diagnostics.nextEstimate];
    exactMarks.forEach((value) => assert(curve.points.some((point) => point.x === value), `exact marked x included ${i}/${value}`));
    assert(curve.bounds.min <= Math.min(...exactMarks) && curve.bounds.max >= Math.max(...exactMarks), `bounds include marks ${i}`);
    assert(curve.maximumSpacing <= (curve.bounds.max - curve.bounds.min) / 256 + 1e-12, `maximum spacing rule ${i}`);
    for (let index = 1; index < curve.points.length; index += 1) {
      assert(curve.points[index].x > curve.points[index - 1].x, `objective x sorted/deduplicated ${i}/${index}`);
      assert(curve.points[index].x - curve.points[index - 1].x <= curve.maximumSpacing + 1e-12, `objective adjacent spacing ${i}/${index}`);
    }
    curve.points.forEach((point, index) => approx(point.total, point.sensory + point.prior, `objective component parity ${i}/${index}`));
    approx(curve.markers.target.objective, M.objectiveMinimum(inputs), `target objective minimum ${i}`);
    approx(M.objectiveDerivative(curve.markers.target.x, inputs), 0, `target derivative zero ${i}`);
    assert(curve.bounds.yMin <= Math.min(...curve.points.map((point) => point.total)), `y bounds begin below displayed minimum ${i}`);
    assert(curve.bounds.yMax >= Math.max(...curve.points.flatMap((point) => [point.total, point.sensory, point.prior])), `y bounds include all curves ${i}`);
  }
  const outlier = M.generateObjectiveCurve({ muP: 40, y: 145.766, sigmaP: 10, sigmaS: 10, alpha: 0.25 }, { currentEstimate: 40 });
  assert(outlier.bounds.max > 145.766 && outlier.points.some((point) => point.x === 145.766), "generated outlier remains exact and visible");
  return "1,000 randomized exact marks, component sums, sorted spacing, bounds, minimizer/derivative, plus unclamped outlier rendering";
});

runCase("AI", "accessibility and live-region safeguards", () => {
  const html = fs.readFileSync(path.join(__dirname, "predictive-processing-version-3.html"), "utf8");
  assert(/<fieldset class="dynamics-view">[\s\S]*?Estimate by iteration[\s\S]*?Objective and update[\s\S]*?<\/fieldset>/.test(html), "native dynamics view fieldset with exact labels");
  assert(!/role=["']tab(?:list)?["']/.test(html), "no custom tab semantics");
  const dynamicsCanvas = html.match(/<canvas id="convergence-canvas"[^>]*>/)?.[0] || "";
  assert(/role="img"/.test(dynamicsCanvas), "dynamics canvas role");
  assert(/aria-label="[^"]+"/.test(dynamicsCanvas), "dynamics canvas name");
  assert(/aria-describedby="[^"]*dynamics-chart-summary[^"]*dynamics-summary-table/.test(dynamicsCanvas), "dynamics canvas linked to summary and table");
  assert(/<table id="dynamics-summary-table">[\s\S]*?<\/table>/.test(html), "semantic dynamics table present");
  for (const id of ["diag-current", "diag-target", "diag-next", "diag-sensory-error", "diag-prior-error", "diag-weighted-sensory", "diag-weighted-prior", "diag-negative-gradient", "diag-derivative", "diag-curvature", "diag-alpha", "diag-eta", "diag-increment", "diag-objective", "diag-minimum", "diag-gap", "diag-residual", "diag-convergence"]) {
    assert(html.includes(`id="${id}"`), `essential dynamics table value ${id}`);
  }
  assert((html.match(/aria-live="polite"/g) || []).length === 1, "one polite live region");
  assert(html.includes("@media (prefers-reduced-motion: reduce)"), "reduced-motion rule");
  assert(!/<body[^>]*onload=/i.test(html), "no autoplay handler");
  assert(/\.dynamics-table-wrap \{[^}]*overflow-x: auto/.test(html) && /class="dynamics-table-wrap" tabindex="0"/.test(html), "internally scrollable table is keyboard focusable");
  return "native view semantics, named/described canvas, complete semantic table, one polite region, reduced motion, no autoplay, and focusable overflow";
});

runCase("AJ", "claims, embedded parity, and packaging", () => {
  const htmlPath = path.join(__dirname, "predictive-processing-version-3.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  const modelSource = fs.readFileSync(path.join(__dirname, "phase-3-model.js"), "utf8");
  const embeddedMatch = html.match(/<script id="model-core">([\s\S]*?)<\/script>/);
  assert(Boolean(embeddedMatch), "embedded Phase 3 model core");
  const context = {};
  vm.runInNewContext(embeddedMatch[1], context, { filename: "embedded-phase-3-model.js" });
  const embedded = context.PPModel;
  const random = seededRandom(0x718f5c2a);
  for (let i = 0; i < 1500; i += 1) {
    const inputs = {
      muP: -100 + 200 * random(), y: -500 + 1000 * random(),
      sigmaP: 1 + 49 * random(), sigmaS: 1 + 49 * random(), alpha: 0.05 + 0.95 * random()
    };
    const mu = -500 + 1000 * random();
    const standalone = M.calculateDynamicsDiagnostics(mu, inputs);
    const inPage = embedded.calculateDynamicsDiagnostics(mu, inputs);
    for (const key of ["nextEstimate", "equivalentNextEstimate", "derivative", "curvature", "eta", "increment", "currentObjective", "nextObjective", "minimumObjective", "currentGapDirect", "currentGapCompletedSquare", "currentResidual"]) {
      approx(inPage[key], standalone[key], `embedded Phase 3 parity ${i}/${key}`);
    }
    const standaloneCurve = M.generateObjectiveCurve(inputs, { currentEstimate: mu });
    const embeddedCurve = embedded.generateObjectiveCurve(inputs, { currentEstimate: mu });
    assert(JSON.stringify(embeddedCurve) === JSON.stringify(standaloneCurve), `embedded objective render-data parity ${i}`);
  }
  for (const phrase of [
    "Quadratic negative-log-posterior objective", "Analytical posterior", "Current numerical estimate",
    "Iteration step", "Numerical iteration", "Precision-weighted", "Objective gap", "Numerically converged", "Derived raw step"
  ]) assert(html.toLowerCase().includes(phrase.toLowerCase()), `required Phase 3 term ${phrase}`);
  for (const prohibited of [
    "brain update", "perceptual time", "belief neuron", "biological precision", "attention setting",
    "psychedelic state", "ego dissolution", "expected free energy", "kalman filter", "github actions"
  ]) assert(!html.toLowerCase().includes(prohibited), `prohibited public construct ${prohibited}`);
  for (const href of [
    "https://www.cs.ubc.ca/~murphyk/Papers/bayesGauss.pdf", "https://web.stanford.edu/~boyd/cvxbook/",
    "https://doi.org/10.1038/4580", "https://doi.org/10.1016/j.jmp.2015.11.003",
    "https://doi.org/10.1098/rstb.2005.1622", "https://www.w3.org/TR/WCAG22/"
  ]) assert(html.includes(`href="${href}"`), `Phase 3 source ${href}`);
  assert(!/<script[^>]+src\s*=/.test(html) && !/<link[^>]+rel=["']stylesheet["']/.test(html), "single-file runtime has no external script/style");
  assert(!modelSource.includes("document.") && !modelSource.includes("window."), "pure model has no DOM access");
  assert(!modelSource.includes("setInterval") && !modelSource.includes("setTimeout"), "pure model has no timers");
  assert(!modelSource.includes("toFixed("), "pure model performs no display rounding");
  assert(!modelSource.includes("Math" + ".random"), "pure model has no ambient random source");
  return "1,500 standalone/embedded diagnostics and objective-render parity cases; controlled terminology, sources, purity, and offline packaging pass";
});

const failures = results.filter((result) => !result.pass);
console.log("Phase 3 standalone acceptance suite");
console.log(`Environment: Node ${process.version}; ${process.platform} ${process.arch}`);
console.log(`Tolerance: |a-b| <= ${ABS_TOL} + ${REL_TOL} * max(|a|,|b|)`);
for (const result of results) {
  console.log(`${result.pass ? "PASS" : "FAIL"} ${result.id} — ${result.name}: ${result.detail}`);
}
console.log(`Summary: ${results.length - failures.length}/${results.length} tests passed; ${assertions} assertions; ${failures.length} failures.`);
if (failures.length) process.exitCode = 1;
