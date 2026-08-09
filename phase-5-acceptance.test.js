#!/usr/bin/env node
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const M = require("./phase-3-model.js");

const ROOT = __dirname;
const HTML_PATH = path.join(ROOT, "predictive-processing-version-3.html");
const html = fs.readFileSync(HTML_PATH, "utf8");
let assertions = 0;
const results = [];

function assert(condition, message) {
  assertions += 1;
  if (!condition) throw new Error(message);
}

function approx(actual, expected, message, tolerance = 1e-12) {
  assertions += 1;
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, file))).digest("hex");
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
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

runCase("P5-A", "frozen scientific and inherited verification payload", () => {
  const expected = {
    "phase-3-model.js": "0138bf232bae0bc3118fe94fc0aa982c82692703f0a5b270693deaf8b84a7406",
    "phase-3-acceptance.test.js": "96d17f7f748d04683b5a83e3afb3f04b0f4946d24d42bc13b8669f982ea2e4cb",
    "phase-3-browser.test.js": "012cd8fa4b3acfabc1ae1f4f7e6754194c5d0cce0b5c7dcdb90a0005ea30fc03",
    "build-phase-3.js": "a817ad59f8c1fc78e870512156f071bfd82defc973abfbbce692db70ee249a8a",
    "package.json": "67a0353216bd2f70cfee294bb0f91bcd908da484e30830fad92d6c63fcfb3eed",
    "package-lock.json": "ab82f662184fe81f58a4429383b29c169a771c2ce58a1d190b6a25fc8bf8d125"
  };
  for (const [file, hash] of Object.entries(expected)) assert(sha256(file) === hash, `${file} frozen hash`);
  return `${Object.keys(expected).length}/6 inherited scientific/build/test/package files retain approved hashes`;
});

runCase("P5-B", "embedded executable model equality", () => {
  const standalone = fs.readFileSync(path.join(ROOT, "phase-3-model.js"), "utf8");
  const match = html.match(/<script id="model-core">([\s\S]*?)<\/script>/);
  assert(Boolean(match), "embedded model-core script exists");
  const normalized = match[1].replace(/^\n/, "").replace(/\n  $/, "");
  assert(normalized === standalone, "normalized executable model source equals standalone bytes");
  assert(Buffer.byteLength(normalized) === 31464, "normalized executable model byte length");
  const context = {};
  vm.runInNewContext(match[1], context, { filename: "embedded-phase-5-model.js" });
  assert(Boolean(context.PPModel), "embedded model exposes PPModel");
  const random = seededRandom(0x5face005);
  for (let index = 0; index < 500; index += 1) {
    const inputs = {
      muP: -100 + 200 * random(),
      y: -500 + 1000 * random(),
      sigmaP: 1 + 49 * random(),
      sigmaS: 1 + 49 * random(),
      alpha: 0.05 + 0.95 * random()
    };
    const a = M.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    const b = context.PPModel.calculatePosterior(inputs.muP, inputs.y, inputs.sigmaP, inputs.sigmaS);
    for (const key of ["muPost", "sigmaPost", "weightP", "weightS", "tauP", "tauS", "tauPost"]) {
      approx(b[key], a[key], `embedded parity ${index}/${key}`, 0);
    }
  }
  return "31,464 executable bytes exactly equal; 500 full-precision posterior parity cases";
});

runCase("P5-C", "separate interface, observation-route, and dynamics concepts", () => {
  assert(/<fieldset>[\s\S]*?id="interface-mode-heading">Interface mode[\s\S]*?id="interface-mode-simple"[^>]*checked[\s\S]*?id="interface-mode-advanced"[\s\S]*?<\/fieldset>/.test(html), "native default-Simple interface fieldset");
  assert(/id="mode-direct"[^>]*name="observation-route"/.test(html), "direct observation route is separately named");
  assert(/id="mode-simulation"[^>]*name="observation-route"/.test(html), "simulation observation route is separately named");
  assert(/id="dynamics-view-estimate"[^>]*name="dynamics-view"/.test(html), "dynamics view is separately named");
  for (const label of ["Enter an observation", "Generate a simulated observation", "Estimate by iteration", "Objective and update"]) {
    assert(html.includes(label), `required distinct label: ${label}`);
  }
  assert(!/Direct mode|Simulation mode|observation mode selected/i.test(html), "visible status wording does not ambiguously call a route a mode");
  return "three state dimensions have separate native controls and unambiguous public wording";
});

runCase("P5-D", "Simple interface content and exact analytical movement", () => {
  for (const phrase of [
    "Starting expectation", "New evidence", "Prior uncertainty", "Evidence uncertainty",
    "Updated estimate", "Updated uncertainty", "How the estimate changes",
    "From expectation to updated estimate", "What influenced the result",
    "Model scope, limitations, and sources"
  ]) assert(html.includes(phrase), `Simple content missing: ${phrase}`);
  const movement = html.match(/function drawSimpleMovement\([\s\S]*?\n      }\n\n      function drawError/)?.[0] || "";
  assert(movement.includes("posterior.muPost"), "Simple movement uses analytical posterior mean");
  for (const prohibited of ["nextEstimate", "oneStep", "doStep", "alpha", "trajectory"]) {
    assert(!movement.includes(prohibited), `Simple movement excludes ${prohibited}`);
  }
  assert(html.includes("drawSimpleMovement(inputs, posterior, distributionData.bounds)"), "Simple render passes the exact posterior to movement view");
  assert(/data-interface="advanced" hidden>[\s\S]*?Iteration step/.test(html), "iteration step is Advanced-only at load");
  return "four exact inputs, four-value summary, three coordinated views, and analytical-only movement source pass";
});

runCase("P5-E", "presentation-only interface switching contract", () => {
  const block = html.match(/function selectInterfaceMode\([\s\S]*?\n      }\n      function resetTrajectory/)?.[0] || "";
  assert(block.includes("pausePlayback"), "switch handler contains playback pause rule");
  assert(block.includes("Focus moved to the Interface mode control"), "switch handler contains focus recovery announcement");
  for (const prohibited of [
    "nextNormal", "generateIndependentBatch", "resetTrajectory(", "resetBothTrajectories(",
    "doStep(", "applySeedValue(", "selectObservationRoute("
  ]) assert(!block.includes(prohibited), `interface switch must not invoke ${prohibited}`);
  assert(block.includes("state.interfaceMode = interfaceMode"), "switch changes only interface selection before render");
  assert(html.includes('document.querySelectorAll("[data-interface]")'), "interface visibility is controlled with semantic hidden state");
  return "switch path changes presentation, pauses scheduling when required, and contains no scientific/RNG/batch mutation call";
});

runCase("P5-F", "responsive shell and persistent footer contract", () => {
  assert(/\.shell \{[^}]*width: 100%[^}]*padding: 10px clamp\(16px, 2\.5vw, 48px\) 34px/.test(html), "near-full-width shell with responsive outer gutters");
  assert(!/\.shell \{[^}]*max-width/.test(html), "shell has no desktop max-width cap");
  assert(html.includes("@media (max-width: 780px)"), "one-column breakpoint exists");
  assert(html.includes("@media (max-width: 390px)"), "narrow stacking breakpoint exists");
  assert(html.includes("@media (min-width: 900px) and (min-height: 700px)"), "footer fixed-position eligibility query");
  assert(html.includes("--phase5-footer-space"), "dynamic footer reservation exists");
  for (const phrase of [
    "Created and developed by Adam Asmaeil", "Copyright © 2026 Adam Asmaeil",
    "Educational demonstration—not clinical, diagnostic, or independently validated scientific software."
  ]) assert(html.includes(phrase), `footer wording missing: ${phrase}`);
  for (const target of ["LICENSE", "THIRD_PARTY_NOTICES.md", "CITATION.cff"]) {
    assert(html.includes(`href="${target}"`), `footer link missing: ${target}`);
    assert(fs.existsSync(path.join(ROOT, target)), `footer target exists: ${target}`);
  }
  return "fluid shell, responsive breakpoints, dynamic footer reservation, exact attribution, and three local links pass";
});

runCase("P5-G", "offline, accessibility-source, and claim safeguards", () => {
  assert(!/<script[^>]+src\s*=/.test(html), "no external script");
  assert(!/<link[^>]+rel=["']stylesheet["']/.test(html), "no external stylesheet");
  assert(!/<(?:img|audio|video|source)[^>]+src=["']https?:/i.test(html), "no external media");
  for (const source of ["fetch(", "XMLHttpRequest", "WebSocket", "localStorage", "sessionStorage", "document.cookie"]) {
    assert(!html.includes(source), `runtime/persistence source absent: ${source}`);
  }
  assert((html.match(/aria-live="polite"/g) || []).length === 1, "exactly one polite live region");
  assert(html.includes("@media (prefers-reduced-motion: reduce)"), "reduced-motion CSS exists");
  const limitations = html.match(/<ol class="limitations-list">([\s\S]*?)<\/ol>/);
  assert(Boolean(limitations) && (limitations[1].match(/<li>/g) || []).length === 16, "all sixteen scientific limitations remain");
  for (const boundary of [
    "not a brain, biological, or clinical simulation",
    "not clinical, diagnostic, or independently validated scientific software",
    "It does not establish a neural implementation or biological realism",
    "It does not represent psychological, psychedelic, or clinical states"
  ]) assert(html.toLowerCase().includes(boundary.toLowerCase()), `scope boundary missing: ${boundary}`);
  return "single-file runtime, no persistence/network APIs, one live region, reduced motion, and frozen claim boundaries pass";
});

runCase("P5-H", "retained observation provenance, revised hero, and accessible tooltip contract", () => {
  assert(html.includes('<p class="eyebrow">Educational mathematical tool</p>'), "public eyebrow is exact");
  assert(!html.includes("Phase 5 interface"), "public eyebrow omits implementation phase");
  assert(/<details class="scope-disclosure">[\s\S]*?<p>Educational scalar Gaussian model—not a brain, biological, or clinical simulation\.<\/p>/.test(html), "scope sentence is ordinary disclosure body copy");
  assert(!/class="scope-notice"/.test(html), "scope sentence is not a hero banner");
  assert(/h1 \{[^}]*font-size: clamp\(2\.75rem, 4\.8vw, 5rem\)/.test(html), "binding responsive title typography");
  assert(html.includes("xStar: state.simulation.xStar, sigmaS: state.shared.sigmaS"), "generation-time xStar and sigmaS provenance saved");
  assert(html.includes("The current observation was generated with x* ="), "provenance notice template present");
  const applyBlock = html.match(/function applyControl\([\s\S]*?\n      }\n\n      for \(const key of controlKeys\)/)?.[0] || "";
  assert(!applyBlock.includes("state.simulation.generated = null"), "parameter changes do not clear the generated observation");
  assert(!applyBlock.includes("state.simulation.generator = null"), "parameter changes do not restart the generator");
  assert(applyBlock.includes('key === "sigmaS"'), "sigmaS retains a dedicated recalculation/reset path");
  assert(html.includes("activeGenerationXStar()"), "rendering uses saved observation truth provenance");
  const tooltipCount = (html.match(/target: ['"]/g) || []).length;
  assert(tooltipCount >= 21, "tooltips cover parameters and important outputs");
  for (const contract of [
    'button.className = "tooltip-button"', 'button.type = "button"', 'bubble.setAttribute("role", "tooltip")',
    'wrap.addEventListener("mouseenter"', 'wrap.addEventListener("mouseleave"', 'wrap.addEventListener("focusin"',
    'wrap.addEventListener("focusout"', 'button.addEventListener("click"', 'event.key === "Escape"',
    'document.addEventListener("pointerdown"', 'max-width: min(320px, calc(100vw - 16px))'
  ]) assert(html.includes(contract), `tooltip contract present: ${contract}`);
  assert(html.includes("future simulated observations") && html.includes("excluded from posterior inference"), "xStar tooltip states its scientific boundary");
  assert(html.includes("future simulated-observation noise") && html.includes("likelihood precision"), "sigmaS tooltip states both roles");
  return `${tooltipCount} accessible tooltip definitions; retained provenance and revised public hero source safeguards pass`;
});

const failures = results.filter((result) => !result.pass);
console.log("Phase 5 standalone interface acceptance suite");
console.log(`Environment: Node ${process.version}; ${process.platform} ${process.arch}`);
for (const result of results) console.log(`${result.pass ? "PASS" : "FAIL"} ${result.id} — ${result.name}: ${result.detail}`);
console.log(`Summary: ${results.length - failures.length}/${results.length} tests passed; ${assertions} assertions; ${failures.length} failures.`);
if (failures.length) process.exitCode = 1;
