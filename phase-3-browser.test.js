#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium, webkit } = require("playwright");

const HTML_PATH = path.join(__dirname, "predictive-processing-version-3.html");
const AXE_SOURCE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const REQUESTED_ENGINES = (process.env.PHASE3_BROWSER_ENGINES || "Chromium,WebKit")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const SUPPORTED_ENGINES = new Set(["Chromium", "WebKit"]);
const CHROMIUM_EXECUTABLE = process.env.PHASE3_CHROMIUM_EXECUTABLE || chromium.executablePath();
const VIEWPORTS = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
  { width: 320, height: 568 }
];
const results = [];
const engineVersions = {};
let assertions = 0;

function assert(condition, message) {
  assertions += 1;
  if (!condition) throw new Error(message);
}

function approx(actual, expected, tolerance, message) {
  assertions += 1;
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${message}: expected ${expected} ± ${tolerance}, received ${actual}`);
  }
}

function contrastRatio(foreground, background) {
  const parse = (hex) => {
    const normalized = hex.trim().replace("#", "");
    if (!/^[0-9a-f]{6}$/i.test(normalized)) throw new Error(`Unsupported contrast color: ${hex}`);
    return [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16));
  };
  const luminance = (hex) => parse(hex).map((channel) => channel / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

async function caseRun(engine, id, name, body) {
  try {
    const detail = await body();
    results.push({ engine, id, name, pass: true, detail: detail || "all assertions passed" });
  } catch (error) {
    results.push({ engine, id, name, pass: false, detail: error.stack || error.message });
  }
}

function startServer() {
  const html = fs.readFileSync(HTML_PATH);
  const requestLog = [];
  const server = http.createServer((request, response) => {
    requestLog.push(request.url);
    if (request.url === "/" || request.url === "/predictive-processing-version-3.html") {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      response.end(html);
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("not found");
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        server,
        requestLog,
        url: `http://127.0.0.1:${address.port}/predictive-processing-version-3.html`
      });
    });
  });
}

async function runAxe(page, label) {
  const report = await page.evaluate(async () => {
    return axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
      }
    });
  });
  assert(report.violations.length === 0,
    `${label}: axe violations: ${report.violations.map((item) => `${item.id} (${item.nodes.length})`).join(", ")}`);
  return report.passes.length;
}

async function pageMetrics(page) {
  return page.evaluate(() => {
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };
    const controls = [...document.querySelectorAll("button,input,select")].filter(visible);
    const targetIssues = controls.map((element) => {
      let rect = element.getBoundingClientRect();
      if (element.type === "radio" && element.labels?.[0]) rect = element.labels[0].getBoundingClientRect();
      return { id: element.id, width: rect.width, height: rect.height };
    }).filter((item) => item.width < 24 || item.height < 24);
    const outside = [...document.querySelectorAll("button,input,select,canvas")].filter(visible).map((element) => {
      const rect = element.getBoundingClientRect();
      return { id: element.id, left: rect.left, right: rect.right };
    }).filter((item) => item.left < -1 || item.right > document.documentElement.clientWidth + 1);
    return {
      documentClientWidth: document.documentElement.clientWidth,
      documentScrollWidth: document.documentElement.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      targetIssues,
      outside
    };
  });
}

async function launchEngine(engine) {
  if (engine === "Chromium") {
    return chromium.launch({
      executablePath: CHROMIUM_EXECUTABLE,
      headless: true,
      args: process.env.PHASE3_CHROMIUM_EXECUTABLE ? ["--no-sandbox", "--disable-dev-shm-usage"] : []
    });
  }
  return webkit.launch({ headless: true });
}

async function runEngine(engine, url) {
  const browser = await launchEngine(engine);
  engineVersions[engine] = browser.version();
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  const consoleProblems = [];
  const requests = [];
  page.on("console", (message) => {
    if (message.type() === "warning" || message.type() === "error") consoleProblems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => consoleProblems.push(`pageerror: ${error.message}`));
  page.on("request", (request) => requests.push({ url: request.url(), type: request.resourceType() }));

  await caseRun(engine, "B1", "defaults, semantics, viewports, and automated WCAG audit", async () => {
    let axePasses = 0;
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(url, { waitUntil: "load" });
      await page.addScriptTag({ content: AXE_SOURCE });
      assert(await page.locator("#mode-direct").isChecked(), `${viewport.width}: direct mode is default`);
      assert(await page.locator("#summary-mu-post").textContent() === "64.000 U", `${viewport.width}: default posterior mean`);
      assert(await page.locator("#summary-sigma-post").textContent() === "4.472 U", `${viewport.width}: default posterior SD`);
      assert(await page.locator("#summary-current").textContent() === "40.000 U", `${viewport.width}: default current estimate`);
      const metrics = await pageMetrics(page);
      assert(metrics.documentClientWidth === metrics.documentScrollWidth, `${viewport.width}: document horizontal overflow`);
      assert(metrics.bodyClientWidth === metrics.bodyScrollWidth, `${viewport.width}: body horizontal overflow`);
      assert(metrics.targetIssues.length === 0, `${viewport.width}: pointer target issues ${JSON.stringify(metrics.targetIssues)}`);
      assert(metrics.outside.length === 0, `${viewport.width}: visible controls outside viewport ${JSON.stringify(metrics.outside)}`);
      if (viewport.width === 1440) {
        const modeSnapshot = await page.locator(".mode-panel").ariaSnapshot();
        assert(modeSnapshot.includes('radio "Choose observation directly" [checked]'), "direct mode role/name/checked state in accessibility tree");
        assert(modeSnapshot.includes('radio "Generate observation from a true state"'), "simulation mode role/name in accessibility tree");
        const colors = await page.evaluate(() => {
          const styles = getComputedStyle(document.documentElement);
          return Object.fromEntries(["--ink", "--muted", "--danger", "--focus", "--teal", "--blue", "--coral", "--gold", "--violet", "--surface", "--surface-soft"]
            .map((name) => [name, styles.getPropertyValue(name).trim()]));
        });
        for (const [name, foreground, background, minimum] of [
          ["primary text", colors["--ink"], colors["--surface"], 4.5],
          ["muted text on surface", colors["--muted"], colors["--surface"], 4.5],
          ["muted text on soft surface", colors["--muted"], colors["--surface-soft"], 4.5],
          ["validation text", colors["--danger"], "#fff4f1", 4.5],
          ["focus indicator", colors["--focus"], colors["--surface"], 3],
          ["canvas axis", "#71838a", "#ffffff", 3],
          ["teal series", colors["--teal"], "#ffffff", 3],
          ["blue series", colors["--blue"], "#ffffff", 3],
          ["coral series", colors["--coral"], "#ffffff", 3],
          ["gold series", colors["--gold"], "#ffffff", 3],
          ["violet series", colors["--violet"], "#ffffff", 3]
        ]) {
          const ratio = contrastRatio(foreground, background);
          assert(ratio >= minimum, `${name} contrast ${ratio.toFixed(3)} must be at least ${minimum}:1`);
        }
      }
      axePasses += await runAxe(page, `${engine} ${viewport.width}×${viewport.height} direct`);

      await page.getByLabel("Generate observation from a true state", { exact: true }).check();
      assert(await page.locator("#simulation-empty").isVisible(), `${viewport.width}: empty simulation state visible`);
      assert(await page.locator("#primary-summary").isHidden(), `${viewport.width}: no fabricated simulation inference`);
      axePasses += await runAxe(page, `${engine} ${viewport.width}×${viewport.height} simulation-empty`);
      await page.getByLabel("Seed", { exact: true }).fill("42");
      await page.getByRole("button", { name: "Apply seed", exact: true }).click();
      await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
      assert(await page.locator("#primary-summary").isVisible(), `${viewport.width}: generated inference visible`);
      if (viewport.width === 1440) {
        const generatedSnapshot = await page.locator("#generator-strip").ariaSnapshot();
        assert(generatedSnapshot.includes('region "Simulation generator result"'), "generated-result region in accessibility tree");
        assert(generatedSnapshot.includes("Normal draw index i: 0"), "generated draw index exposed in accessibility tree");
      }
      axePasses += await runAxe(page, `${engine} ${viewport.width}×${viewport.height} simulation-generated`);
    }
    return `four viewports × direct/empty/generated states; zero axe violations; ${axePasses} axe passes recorded`;
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(url, { waitUntil: "load" });

  await caseRun(engine, "B2", "seed, frozen observation, and sequence reset", async () => {
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    const automaticSeed = (await page.locator("#seed-input").inputValue()).trim();
    assert(/^\d+$/.test(automaticSeed), "automatic seed is displayed as uint64 decimal");
    assert(BigInt(automaticSeed) >= 0n && BigInt(automaticSeed) <= 0xffffffffffffffffn, "automatic seed within uint64");
    await page.getByLabel("Seed", { exact: true }).fill("42");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    assert(await page.locator("#next-index-readout").textContent() === "0", "applying seed resets index to zero");
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    assert(await page.locator("#generator-z").textContent() === "Standardized error zᵢ: −0.954337", "frozen first normal draw");
    assert(await page.locator("#generator-y").textContent() === "65.228 U", "frozen generated observation");
    assert(await page.locator("#generator-index").textContent() === "Normal draw index i: 0", "selected draw index zero");
    assert(await page.locator("#next-index-readout").textContent() === "1", "next index advanced exactly once");
    await page.getByRole("button", { name: "Reset sequence", exact: true }).click();
    assert(await page.locator("#next-index-readout").textContent() === "0", "reset sequence index zero");
    assert(await page.locator("#generator-y").textContent() === "—", "reset clears generated result");
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    assert(await page.locator("#generator-z").textContent() === "Standardized error zᵢ: −0.954337", "reset replays first draw");
    return "auto-seed displayed; seed 42 fixture, one-index advance, reset, and replay pass";
  });

  await caseRun(engine, "B3", "blank input, invalid seed, and valid-state preservation", async () => {
    const priorMean = page.getByLabel("Prior mean μp", { exact: true });
    const beforePosterior = await page.locator("#summary-mu-post").textContent();
    const beforeIndex = await page.locator("#next-index-readout").textContent();
    await priorMean.focus();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.press("Backspace");
    assert(await priorMean.inputValue() === "", "blank remains visible while focused");
    assert(await priorMean.getAttribute("aria-invalid") === "true", "blank marked invalid");
    assert((await page.locator("#muP-error").textContent()).includes("blank input"), "blank-specific inline error");
    assert(await page.locator("#summary-mu-post").textContent() === beforePosterior, "blank preserves posterior");
    assert(await page.locator("#next-index-readout").textContent() === beforeIndex, "blank preserves RNG index");
    await page.getByLabel("Generate observation from a true state", { exact: true }).click();
    assert(await priorMean.inputValue() === "40.0", "blur restores last valid mean");
    await page.getByLabel("Seed", { exact: true }).fill("-1");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    assert(await page.getByLabel("Seed", { exact: true }).getAttribute("aria-invalid") === "true", "negative seed marked invalid");
    assert(await page.locator("#next-index-readout").textContent() === beforeIndex, "invalid seed preserves RNG index");
    const numericFields = [
      { label: "Prior mean μp", id: "muP-number", error: "muP-error", expected: "40.0" },
      { label: "Observation y", id: "y-number", error: "y-error", expected: "70.0", mode: "direct" },
      { label: "Prior uncertainty (SD) σp", id: "sigmaP-number", error: "sigmaP-error", expected: "10.0" },
      { label: "Observation uncertainty (SD) σs", id: "sigmaS-number", error: "sigmaS-error", expected: "5.0" },
      { label: "Iteration step α", id: "alpha-number", error: "alpha-error", expected: "0.25" },
      { label: "True state for simulation x*", id: "xStar-number", error: "xStar-error", expected: "70.0", mode: "simulation" }
    ];
    for (const field of numericFields) {
      if (field.mode === "direct") await page.getByLabel("Choose observation directly", { exact: true }).check();
      if (field.mode === "simulation") await page.getByLabel("Generate observation from a true state", { exact: true }).check();
      const input = page.locator(`#${field.id}`);
      const indexBefore = await page.locator("#next-index-readout").textContent();
      const posteriorBefore = await page.locator("#summary-mu-post").textContent();
      await input.focus();
      await input.evaluate((element) => {
        element.value = "";
        element.dispatchEvent(new Event("input", { bubbles: true }));
      });
      assert(await input.getAttribute("aria-invalid") === "true", `${field.label}: blank marked invalid`);
      assert((await page.locator(`#${field.error}`).textContent()).includes("blank input"), `${field.label}: blank-specific error`);
      assert((await input.getAttribute("aria-describedby")).split(/\s+/).includes(field.error), `${field.label}: error programmatically linked`);
      const validationSnapshot = await page.locator(`[data-control="${field.id.split("-")[0]}"]`).ariaSnapshot();
      assert(validationSnapshot.includes("[invalid]"), `${field.label}: invalid state exposed in accessibility tree`);
      assert(validationSnapshot.includes("blank input"), `${field.label}: error exposed in accessibility tree`);
      assert(await page.locator("#next-index-readout").textContent() === indexBefore, `${field.label}: blank consumes no draw`);
      assert(await page.locator("#summary-mu-post").textContent() === posteriorBefore, `${field.label}: blank preserves inference`);
      await input.blur();
      assert(await input.inputValue() === field.expected, `${field.label}: blur restores last valid value`);
    }
    return "blank handling, linked errors, and valid-state preservation pass for all six numeric fields; negative seed preserves RNG; blur recovery pass";
  });

  await caseRun(engine, "B4", "mode isolation and state transition rules", async () => {
    await page.getByLabel("Seed", { exact: true }).fill("42");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    await page.getByRole("button", { name: "Step", exact: true }).click();
    const simulationSnapshot = {
      y: await page.locator("#generator-y").textContent(),
      iteration: await page.locator("#summary-iteration").textContent(),
      current: await page.locator("#summary-current").textContent(),
      nextIndex: await page.locator("#next-index-readout").textContent()
    };
    await page.getByLabel("Choose observation directly", { exact: true }).check();
    assert(await page.locator("#y-number").inputValue() === "70.0", "direct observation restored");
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "direct iteration isolated");
    assert(await page.locator("#summary-mu-post").textContent() === "64.000 U", "direct posterior restored");
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    assert(await page.locator("#generator-y").textContent() === simulationSnapshot.y, "simulation observation restored");
    assert(await page.locator("#summary-iteration").textContent() === simulationSnapshot.iteration, "simulation iteration restored");
    assert(await page.locator("#summary-current").textContent() === simulationSnapshot.current, "simulation estimate restored");
    assert(await page.locator("#next-index-readout").textContent() === simulationSnapshot.nextIndex, "mode switch consumes no draw");

    await page.getByLabel("True state for simulation x*", { exact: true }).fill("80");
    assert(await page.locator("#generator-y").textContent() === "—", "x* invalidates generated result");
    assert(await page.locator("#next-index-readout").textContent() === simulationSnapshot.nextIndex, "x* change consumes no draw");
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    const preservedY = await page.locator("#generator-y").textContent();
    const preservedIndex = await page.locator("#next-index-readout").textContent();
    await page.getByLabel("Prior mean μp", { exact: true }).fill("50");
    assert(await page.locator("#generator-y").textContent() === preservedY, "prior change preserves generated y");
    assert(await page.locator("#next-index-readout").textContent() === preservedIndex, "prior change preserves RNG index");
    assert(await page.locator("#summary-current").textContent() === "50.000 U", "prior change resets simulation trajectory");
    const posteriorAfterMuP = await page.locator("#summary-mu-post").textContent();
    await page.getByLabel("Prior uncertainty (SD) σp", { exact: true }).fill("12");
    assert(await page.locator("#generator-y").textContent() === preservedY, "prior-SD change preserves generated y");
    assert(await page.locator("#next-index-readout").textContent() === preservedIndex, "prior-SD change preserves RNG index");
    assert(await page.locator("#summary-mu-post").textContent() !== posteriorAfterMuP, "prior-SD change recomputes inference");
    const posteriorAfterSigmaP = await page.locator("#summary-mu-post").textContent();
    await page.getByLabel("Iteration step α", { exact: true }).fill("0.50");
    assert(await page.locator("#generator-y").textContent() === preservedY, "alpha change preserves generated y");
    assert(await page.locator("#next-index-readout").textContent() === preservedIndex, "alpha change preserves RNG index");
    assert(await page.locator("#summary-mu-post").textContent() === posteriorAfterSigmaP, "alpha change preserves analytical result");
    await page.getByRole("combobox", { name: "Animation cadence", exact: true }).selectOption("140");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(180);
    const nextIndexBeforeGenerateDuringPlay = Number(await page.locator("#next-index-readout").textContent());
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    assert(await page.getByRole("button", { name: "Pause", exact: true }).isDisabled(), "generation pauses playback");
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "generation resets iteration to zero");
    assert(await page.locator("#summary-current").textContent() === "50.000 U", "generation resets m0 to prior mean");
    assert(Number(await page.locator("#next-index-readout").textContent()) === nextIndexBeforeGenerateDuringPlay + 1, "generation advances exactly one normal index");
    const indexBeforeSigmaS = await page.locator("#next-index-readout").textContent();
    await page.getByLabel("Observation uncertainty (SD) σs", { exact: true }).fill("6");
    assert(await page.locator("#generator-y").textContent() === "—", "sigmaS change invalidates generated result");
    assert(await page.locator("#batch-meta").textContent() === "No batch generated yet.", "sigmaS change invalidates batch result");
    assert(await page.locator("#next-index-readout").textContent() === indexBeforeSigmaS, "sigmaS change consumes no draw");
    await page.getByLabel("Prior uncertainty (SD) σp", { exact: true }).fill("10");
    return "mode isolation; x*/sigmaS invalidation; muP/sigmaP/alpha transitions; generation-during-Play pause/reset/one-draw contract pass";
  });

  await caseRun(engine, "B5", "out-of-range generated observation and expanded plots", async () => {
    await page.getByLabel("Prior mean μp", { exact: true }).fill("40");
    await page.getByLabel("True state for simulation x*", { exact: true }).fill("100");
    await page.getByLabel("Observation uncertainty (SD) σs", { exact: true }).fill("10");
    await page.getByLabel("Seed", { exact: true }).fill("813855");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    const generatedY = Number.parseFloat(await page.locator("#generator-y").textContent());
    assert(generatedY > 145, `generated observation exceeds direct range: ${generatedY}`);
    assert(await page.locator("#generator-y").textContent() === "145.766 U", "unclamped generated y displayed");
    assert(await page.locator("#summary-mu-post").textContent() === "92.883 U", "exact out-of-range posterior displayed");
    const domain = await page.locator("#plot-domain").textContent();
    assert(domain.includes("185.77 U"), `plot expands past observation: ${domain}`);
    assert(await page.locator("#direct-y-control").isHidden(), "direct slider not reused for generated value");
    return "seed 813855 first z>4.5: y=145.766 survives inference and DOM; plot expands to 185.77";
  });

  await caseRun(engine, "B6", "independent 10,000-trial batch, performance, and view terminology", async () => {
    const batchSize = page.getByRole("combobox", { name: "Independent trial count", exact: true });
    const nextIndexBefore = await page.locator("#next-index-readout").textContent();
    const iterationBefore = await page.locator("#summary-iteration").textContent();
    for (const n of ["100", "1000", "10000"]) {
      await batchSize.selectOption(n);
      await page.getByRole("button", { name: "Run independent trials", exact: true }).click();
      assert((await page.locator("#batch-meta").textContent()).includes(`n = ${Number(n).toLocaleString("en-US")}`), `batch choice ${n} displayed`);
      assert((await page.locator("#batch-meta").textContent()).includes(`index range 0…${Number(n) - 1}`), `batch choice ${n} index range displayed`);
    }
    await page.evaluate(() => {
      window.__phase3LongTasks = [];
      if ("PerformanceObserver" in window) {
        const observer = new PerformanceObserver((list) => {
          window.__phase3LongTasks.push(...list.getEntries().map((entry) => entry.duration));
        });
        try { observer.observe({ type: "longtask", buffered: true }); } catch (error) { /* unsupported engine */ }
      }
    });
    const elapsed = [];
    for (let run = 0; run < 3; run += 1) {
      const started = await page.evaluate(() => performance.now());
      await page.getByRole("button", { name: "Run independent trials", exact: true }).click();
      elapsed.push(await page.evaluate((start) => performance.now() - start, started));
    }
    elapsed.sort((a, b) => a - b);
    const median = elapsed[1];
    const longTasks = await page.evaluate(() => window.__phase3LongTasks || []);
    const longest = longTasks.length ? Math.max(...longTasks) : 0;
    assert(median < 1000, `median batch time ${median} ms must be under 1,000 ms`);
    assert(longest <= 500, `longest main-thread task ${longest} ms must be <=500 ms`);
    assert((await page.locator("#batch-meta").textContent()).includes("n = 10,000"), "batch n displayed");
    assert((await page.locator("#batch-meta").textContent()).includes("index range 0…9999"), "batch index range displayed");
    const batchSnapshot = await page.locator("#batch-panel").ariaSnapshot();
    assert(batchSnapshot.includes('combobox "Independent trial count"'), "batch count role/name in accessibility tree");
    assert(batchSnapshot.includes('img "Histogram and theoretical density for independent trials; detailed comparison follows"'), "batch chart name in accessibility tree");
    assert(batchSnapshot.includes('table "Empirical and theoretical repeated-trial comparison"'), "batch table name in accessibility tree");
    assert(await page.locator("#next-index-readout").textContent() === nextIndexBefore, "batch does not advance single-trial index");
    assert(await page.locator("#summary-iteration").textContent() === iterationBefore, "batch does not change numerical iteration");
    assert(await page.locator("#batch-view-heading").textContent() === "Observation sampling distribution", "observation view label");
    const empiricalObservationMean = await page.locator("#batch-empirical-mean").textContent();
    await page.getByLabel("One-observation posterior means", { exact: true }).check();
    assert(await page.locator("#batch-view-heading").textContent() === "Sampling distribution of one-observation posterior means", "posterior-mean sampling label");
    const theoreticalPosteriorMeanBefore = await page.locator("#batch-theory-mean").textContent();
    await page.getByLabel("Prior mean μp", { exact: true }).fill("41");
    assert((await page.locator("#batch-meta").textContent()).includes("n = 10,000"), "prior change preserves and recomputes the seed-defined batch");
    await page.getByLabel("Observations", { exact: true }).check();
    assert(await page.locator("#batch-empirical-mean").textContent() === empiricalObservationMean, "prior change preserves identical generated observations");
    await page.getByLabel("One-observation posterior means", { exact: true }).check();
    assert(await page.locator("#batch-theory-mean").textContent() !== theoreticalPosteriorMeanBefore, "prior change recomputes posterior-mean theory");
    const theoreticalAfterMuP = await page.locator("#batch-theory-mean").textContent();
    await page.getByLabel("Prior uncertainty (SD) σp", { exact: true }).fill("11");
    assert(await page.locator("#batch-theory-mean").textContent() !== theoreticalAfterMuP, "prior-SD change recomputes posterior-mean theory");
    await page.getByLabel("Observations", { exact: true }).check();
    assert(await page.locator("#batch-empirical-mean").textContent() === empiricalObservationMean, "prior-SD change preserves identical generated observations");
    await page.getByLabel("One-observation posterior means", { exact: true }).check();
    assert(await page.locator("#next-index-readout").textContent() === nextIndexBefore, "batch recomputation does not advance the single-trial generator");
    assert(await page.locator("#conditional-sd").textContent() !== await page.locator("#across-trial-sd").textContent(), "conditional and across-trial SDs distinct");
    return `three 10,000-trial runs: median=${median.toFixed(1)} ms; longest reported long task=${longest.toFixed(1)} ms`;
  });

  await caseRun(engine, "B7", "quiet live region, user-initiated motion, and reduced motion", async () => {
    await page.evaluate(() => {
      window.__phase3StatusMutations = 0;
      const region = document.querySelector("#status-message");
      const observer = new MutationObserver(() => { window.__phase3StatusMutations += 1; });
      observer.observe(region, { childList: true, characterData: true, subtree: true });
    });
    await page.getByRole("combobox", { name: "Animation cadence", exact: true }).selectOption("140");
    const beforePlay = await page.locator("#summary-iteration").textContent();
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(650);
    const afterPlay = await page.locator("#summary-iteration").textContent();
    const statusDuringPlay = await page.locator("#status-message").textContent();
    const mutationCountDuringPlay = await page.evaluate(() => window.__phase3StatusMutations);
    assert(beforePlay !== afterPlay, "play advances numerical iterations");
    assert(statusDuringPlay === "Numerical playback started.", "play ticks do not replace status message");
    assert(mutationCountDuringPlay <= 2, `play should announce once, observed ${mutationCountDuringPlay} mutations`);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const pausedIteration = await page.locator("#summary-iteration").textContent();
    await page.waitForTimeout(350);
    assert(await page.locator("#summary-iteration").textContent() === pausedIteration, "pause preserves numerical state");
    await page.getByRole("button", { name: "Run to convergence", exact: true }).click();
    assert(await page.locator("#summary-convergence").textContent() === "numerically converged", "run to convergence reaches declared tolerance");
    await page.getByRole("button", { name: "Reset trajectory", exact: true }).click();
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "reset trajectory restores iteration zero");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reduced = await page.evaluate(() => ({
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      transitionDuration: getComputedStyle(document.querySelector("button")).transitionDuration
    }));
    assert(reduced.scrollBehavior === "auto", "reduced motion disables smooth scrolling");
    return `play advanced without tick announcements; ${mutationCountDuringPlay} live-region mutations; pause and reduced motion pass`;
  });

  await caseRun(engine, "B8", "keyboard semantics and focus visibility", async () => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByLabel("Choose observation directly", { exact: true }).check();
    const sequence = await page.evaluate(() => [...document.querySelectorAll("button,input,select,summary,a[href],[tabindex]")]
      .filter((element) => {
        const style = getComputedStyle(element); const rect = element.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && !element.disabled && rect.width > 0 && rect.height > 0 && element.tabIndex >= 0;
      }).map((element) => ({ id: element.id || element.tagName, tabIndex: element.tabIndex })).slice(0, 80));
    assert(sequence.length >= 20, "logical native focus sequence exposes all direct functions");
    assert(sequence.every((item) => item.tabIndex === 0), "no positive tabindex distorts order");
    await page.evaluate(() => { scrollTo(0, 0); document.activeElement?.blur(); });
    const focusChecks = [];
    const seenFocus = new Set();
    for (let index = 0; index < Math.min(sequence.length + 4, 50); index += 1) {
      await page.keyboard.press("Tab");
      await page.locator(":focus").scrollIntoViewIfNeeded();
      const focusState = await page.evaluate(() => {
        const element = document.activeElement;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          id: element.id || element.className || element.tagName,
          outline: style.outlineStyle,
          width: style.outlineWidth,
          top: rect.top,
          bottom: rect.bottom,
          viewport: innerHeight
        };
      });
      if (focusState.id === "BODY" || seenFocus.has(focusState.id)) break;
      seenFocus.add(focusState.id);
      focusChecks.push(focusState);
    }
    assert(focusChecks.length >= 5, `too few native keyboard focus stops: ${JSON.stringify(focusChecks)}`);
    assert(focusChecks.every((item) => item.outline === "solid" && Number.parseFloat(item.width) >= 3), `keyboard focus checks ${JSON.stringify(focusChecks)}`);
    assert(focusChecks.every((item) => item.bottom > 0 && item.top < item.viewport), `focused control obscured ${JSON.stringify(focusChecks)}`);
    await page.locator("#mode-direct").focus();
    await page.keyboard.press("ArrowRight");
    assert(await page.locator("#mode-simulation").isChecked(), "native radio group switches with ArrowRight");
    await page.getByLabel("Choose observation directly", { exact: true }).check();
    await page.locator("#step-button").focus();
    const iterationBefore = await page.locator("#summary-iteration").textContent();
    await page.keyboard.press("Enter");
    assert(await page.locator("#summary-iteration").textContent() !== iterationBefore, "Step works from keyboard Enter");
    return `${sequence.length} native focus stops; ${focusChecks.length} visible keyboard-focus checks; focus unobscured; radio and Step keyboard operation pass`;
  });

  await caseRun(engine, "B11", "dynamics view, diagnostics, and presentation-only state", async () => {
    await page.goto(url, { waitUntil: "load" });
    assert(await page.getByLabel("Estimate by iteration", { exact: true }).isChecked(), "estimate view is default");
    assert(await page.getByLabel("Objective and update", { exact: true }).isChecked() === false, "objective view is not default");
    const before = await page.evaluate(() => ({
      mode: document.querySelector("#mode-direct").checked,
      current: document.querySelector("#summary-current").textContent,
      iteration: document.querySelector("#summary-iteration").textContent,
      posterior: document.querySelector("#summary-mu-post").textContent,
      nextIndex: document.querySelector("#next-index-readout").textContent,
      batch: document.querySelector("#batch-meta").textContent,
      status: document.querySelector("#status-message").textContent
    }));
    await page.getByLabel("Objective and update", { exact: true }).check();
    const after = await page.evaluate(() => ({
      mode: document.querySelector("#mode-direct").checked,
      current: document.querySelector("#summary-current").textContent,
      iteration: document.querySelector("#summary-iteration").textContent,
      posterior: document.querySelector("#summary-mu-post").textContent,
      nextIndex: document.querySelector("#next-index-readout").textContent,
      batch: document.querySelector("#batch-meta").textContent,
      status: document.querySelector("#status-message").textContent
    }));
    assert(JSON.stringify(after) === JSON.stringify(before), `view switch changed non-presentation state: ${JSON.stringify({ before, after })}`);
    assert(await page.locator("#estimate-legend").isHidden(), "estimate legend hidden in objective view");
    assert(await page.locator("#objective-legend").isVisible(), "objective legend visible");
    assert((await page.locator("#convergence-canvas").getAttribute("aria-label")).includes("Objective and update"), "canvas name follows selected view");
    assert((await page.locator("#dynamics-chart-summary").textContent()).includes("Current objective"), "objective text alternative is current");
    const tableSnapshot = await page.locator("#dynamics-summary-table").ariaSnapshot();
    for (const value of ["Current numerical estimate", "Analytical target", "Derived raw step", "Objective gap", "Convergence residual"]) {
      assert(tableSnapshot.includes(value), `dynamics table exposes ${value}`);
    }
    await page.getByRole("button", { name: "Step", exact: true }).click();
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 1", "Step increments k once in objective view");
    assert(await page.locator("#summary-current").textContent() === "46.000 U", "Step preserves golden first estimate");
    assert(await page.getByLabel("Objective and update", { exact: true }).isChecked(), "Step preserves selected view");
    await page.getByRole("button", { name: "Reset trajectory", exact: true }).click();
    assert(await page.getByLabel("Objective and update", { exact: true }).isChecked(), "Reset preserves selected view");
    return "default estimate view; objective presentation switch preserves all scientific/RNG/batch/status state; table/canvas alternatives and golden Step pass";
  });

  await caseRun(engine, "B12", "alpha boundaries, precision extremes, and objective descent", async () => {
    await page.goto(url, { waitUntil: "load" });
    const alpha = page.getByLabel("Iteration step α", { exact: true });
    assert(await alpha.getAttribute("min") === "0.05" && await alpha.getAttribute("max") === "1" && await alpha.getAttribute("step") === "0.05", "alpha number control range");
    assert(await page.locator("#alpha-range").getAttribute("min") === "0.05" && await page.locator("#alpha-range").getAttribute("max") === "1" && await page.locator("#alpha-range").getAttribute("step") === "0.05", "alpha range control range");
    await page.getByLabel("Objective and update", { exact: true }).check();
    await alpha.fill("0.05");
    const gapBefore = Number.parseFloat(await page.locator("#diag-gap").textContent());
    await page.getByRole("button", { name: "Step", exact: true }).click();
    const gapAfter = Number.parseFloat(await page.locator("#diag-gap").textContent());
    assert(gapAfter < gapBefore, `alpha=.05 objective descends: ${gapBefore} -> ${gapAfter}`);
    await alpha.fill("1");
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "alpha change resets active trajectory");
    await page.getByRole("button", { name: "Step", exact: true }).click();
    assert(await page.locator("#summary-current").textContent() === await page.locator("#summary-mu-post").textContent(), "alpha=1 reaches analytical target in one step");
    assert(await page.locator("#summary-convergence").textContent() === "numerically converged", "alpha=1 convergence state");
    const validCurrent = await page.locator("#summary-current").textContent();
    await alpha.focus(); await alpha.fill("1.05");
    assert(await alpha.getAttribute("aria-invalid") === "true", "alpha>1 rejected");
    assert(await page.locator("#summary-current").textContent() === validCurrent, "invalid alpha preserves valid dynamics");
    await alpha.blur();
    await page.getByLabel("Prior mean μp", { exact: true }).fill("25");
    await page.getByLabel("Observation y", { exact: true }).fill("25");
    assert(await page.locator("#diag-current").textContent() === "25.000 U" && await page.locator("#diag-next").textContent() === "25.000 U", "coincident means stationary");
    for (const [sigmaP, sigmaS] of [[1, 50], [50, 1]]) {
      await page.getByLabel("Prior uncertainty (SD) σp", { exact: true }).fill(String(sigmaP));
      await page.getByLabel("Observation uncertainty (SD) σs", { exact: true }).fill(String(sigmaS));
      for (const id of ["diag-curvature", "diag-eta", "diag-objective", "diag-gap"]) {
        assert(Number.isFinite(Number.parseFloat(await page.locator(`#${id}`).textContent())), `finite ${id} at sigmaP=${sigmaP},sigmaS=${sigmaS}`);
      }
    }
    return "alpha=.05 descent, alpha=1 one-step target, out-of-range rejection, coincident means, and both precision-dominance extremes pass";
  });

  await caseRun(engine, "B13", "WCAG and responsive state matrix", async () => {
    let axePasses = 0;
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(url, { waitUntil: "load" });
      await page.addScriptTag({ content: AXE_SOURCE });
      await page.getByLabel("Objective and update", { exact: true }).check();
      axePasses += await runAxe(page, `${engine} ${viewport.width} objective-default`);
      const priorMean = page.getByLabel("Prior mean μp", { exact: true });
      await priorMean.focus();
      await priorMean.evaluate((element) => { element.value = ""; element.dispatchEvent(new Event("input", { bubbles: true })); });
      axePasses += await runAxe(page, `${engine} ${viewport.width} validation-objective`);
      await priorMean.blur();
      await page.getByLabel("Generate observation from a true state", { exact: true }).check();
      await page.getByLabel("Seed", { exact: true }).fill("813855");
      await page.getByRole("button", { name: "Apply seed", exact: true }).click();
      await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
      await page.getByLabel("Objective and update", { exact: true }).check();
      await page.getByRole("combobox", { name: "Independent trial count", exact: true }).selectOption("100");
      await page.getByRole("button", { name: "Run independent trials", exact: true }).click();
      axePasses += await runAxe(page, `${engine} ${viewport.width} generated-outlier-objective-batch`);
      await page.getByRole("combobox", { name: "Animation cadence", exact: true }).selectOption("140");
      await page.getByRole("button", { name: "Play", exact: true }).click();
      await page.waitForTimeout(180);
      axePasses += await runAxe(page, `${engine} ${viewport.width} objective-playing`);
      await page.getByRole("button", { name: "Pause", exact: true }).click();
      await page.getByRole("button", { name: "Run to convergence", exact: true }).click();
      axePasses += await runAxe(page, `${engine} ${viewport.width} objective-converged`);
      const metrics = await pageMetrics(page);
      assert(metrics.documentClientWidth === metrics.documentScrollWidth, `${viewport.width}: state-matrix document overflow`);
      assert(metrics.bodyClientWidth === metrics.bodyScrollWidth, `${viewport.width}: state-matrix body overflow`);
      assert(metrics.targetIssues.length === 0, `${viewport.width}: state-matrix pointer targets ${JSON.stringify(metrics.targetIssues)}`);
      assert(metrics.outside.length === 0, `${viewport.width}: state-matrix visible elements outside viewport ${JSON.stringify(metrics.outside)}`);
    }
    return `four viewports × objective, validation, generated outlier, batch, playing, and converged states; zero axe violations; ${axePasses} axe passes`;
  });

  await caseRun(engine, "B14", "dynamics performance and rapid-state stress", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url, { waitUntil: "load" });
    const timings = await page.evaluate(() => {
      const result = {};
      let started = performance.now();
      document.querySelector("#step-button").click();
      result.step = performance.now() - started;
      started = performance.now();
      document.querySelector("#dynamics-view-objective").click();
      result.objective = performance.now() - started;
      started = performance.now();
      window.dispatchEvent(new Event("resize"));
      result.resizeDispatch = performance.now() - started;
      return result;
    });
    assert(timings.step < 50, `Step application task ${timings.step} ms`);
    assert(timings.objective < 50, `objective-data/render task ${timings.objective} ms`);
    assert(timings.resizeDispatch < 50, `resize dispatch ${timings.resizeDispatch} ms`);
    // Initialize simulation output before rapidly switching modes. In the
    // simulation empty state the model panels (including the dynamics radios)
    // are intentionally hidden, so attempting to check those radios there
    // tests an impossible interaction instead of rapid visible-state changes.
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    await page.getByLabel("Choose observation directly", { exact: true }).check();
    for (let cycle = 0; cycle < 12; cycle += 1) {
      await page.getByLabel(cycle % 2 ? "Estimate by iteration" : "Objective and update", { exact: true }).check();
      await page.getByLabel(cycle % 2 ? "Choose observation directly" : "Generate observation from a true state", { exact: true }).check();
    }
    await page.getByLabel("Choose observation directly", { exact: true }).check();
    await page.getByLabel("Objective and update", { exact: true }).check();
    await page.getByRole("combobox", { name: "Animation cadence", exact: true }).selectOption("140");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(360);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    const paused = await page.locator("#summary-iteration").textContent();
    await page.waitForTimeout(260);
    assert(await page.locator("#summary-iteration").textContent() === paused, "rapid-state stress leaves no stale timer");
    const iteration = Number((await page.locator("#summary-iteration").textContent()).match(/\d+$/)[0]);
    assert(iteration >= 2 && iteration <= 5, `no duplicate cadence updates after stress: k=${iteration}`);
    assert(await page.getByLabel("Objective and update", { exact: true }).isChecked(), "rapid mode changes preserve selected view");
    return `Step=${timings.step.toFixed(2)} ms; objective=${timings.objective.toFixed(2)} ms; resize dispatch=${timings.resizeDispatch.toFixed(2)} ms; rapid mode/view/play stress deterministic`;
  });

  await caseRun(engine, "B15", "quiet view redraws and current semantic alternative", async () => {
    await page.goto(url, { waitUntil: "load" });
    await page.evaluate(() => {
      window.__phase3ViewStatusMutations = 0;
      const observer = new MutationObserver(() => { window.__phase3ViewStatusMutations += 1; });
      observer.observe(document.querySelector("#status-message"), { childList: true, characterData: true, subtree: true });
    });
    for (let index = 0; index < 10; index += 1) {
      await page.getByLabel(index % 2 ? "Estimate by iteration" : "Objective and update", { exact: true }).check();
    }
    assert(await page.evaluate(() => window.__phase3ViewStatusMutations) === 0, "view redraws do not mutate live region");
    await page.getByLabel("Objective and update", { exact: true }).check();
    const before = await page.locator("#dynamics-chart-summary").textContent();
    await page.getByRole("button", { name: "Step", exact: true }).click();
    const after = await page.locator("#dynamics-chart-summary").textContent();
    assert(before !== after && after.includes("k = 1") && after.includes("Current objective"), "semantic alternative follows actual stored step");
    assert(await page.locator("#diag-view").textContent() === "Objective and update", "table identifies selected view");
    assert(await page.locator("#diag-convergence").textContent() === "Not yet converged", "table identifies convergence state");
    return "ten presentation redraws produce zero live-region mutations; chart summary and semantic table track stored objective state";
  });

  await caseRun(engine, "B9", "offline runtime, console cleanliness, and resource inventory", async () => {
    const nonDocuments = requests.filter((request) => request.type !== "document" && !request.url.startsWith("data:"));
    assert(nonDocuments.length === 0, `unexpected runtime requests: ${JSON.stringify(nonDocuments)}`);
    assert(consoleProblems.length === 0, `console warnings/errors: ${consoleProblems.join(" | ")}`);
    const resources = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
    assert(resources.every((resource) => resource.startsWith("data:") || resource === ""), `runtime resources loaded: ${resources.join(", ")}`);
    return "zero application subresource requests; zero console warnings/errors; self-contained runtime";
  });

  await context.close();

  await caseRun(engine, "B10", "automatic-seed failure recovery", async () => {
    const failureContext = await browser.newContext();
    await failureContext.addInitScript(() => {
      try { Object.defineProperty(Crypto.prototype, "getRandomValues", { configurable: true, value: undefined }); }
      catch (error) { Object.defineProperty(globalThis, "crypto", { configurable: true, value: {} }); }
    });
    const failurePage = await failureContext.newPage();
    await failurePage.goto(url, { waitUntil: "load" });
    await failurePage.getByLabel("Generate observation from a true state", { exact: true }).check();
    const errorText = await failurePage.locator("#seed-error").textContent();
    assert(errorText.includes("Automatic seeding is unavailable"), `automatic-seed recovery message: ${errorText}`);
    assert(await failurePage.getByLabel("Seed", { exact: true }).getAttribute("aria-invalid") === "true", "seed field marked invalid when crypto unavailable");
    await failurePage.getByLabel("Seed", { exact: true }).fill("42");
    await failurePage.getByRole("button", { name: "Apply seed", exact: true }).click();
    assert(await failurePage.locator("#next-index-readout").textContent() === "0", "manual seed recovers from crypto failure");
    await failureContext.close();
    return "Web Crypto failure is explicit; manual uint64 seed restores operation";
  });

  await browser.close();
}

(async () => {
  assert(REQUESTED_ENGINES.length > 0, "At least one browser engine must be requested.");
  for (const engine of REQUESTED_ENGINES) {
    assert(SUPPORTED_ENGINES.has(engine), `Unsupported browser engine requested: ${engine}`);
  }
  const { server, requestLog, url } = await startServer();
  try {
    for (const engine of REQUESTED_ENGINES) await runEngine(engine, url);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  const failures = results.filter((result) => !result.pass);
  console.log("Phase 3 browser and accessibility suite");
  console.log(`Environment: Node ${process.version}; Playwright ${require("playwright/package.json").version}; axe-core ${require("axe-core/package.json").version}; ${process.platform} ${process.arch}`);
  console.log(`Browsers: ${REQUESTED_ENGINES.map((engine) => `${engine} ${engineVersions[engine]}`).join("; ")}`);
  for (const result of results) {
    console.log(`${result.pass ? "PASS" : "FAIL"} ${result.engine} ${result.id} — ${result.name}: ${result.detail}`);
  }
  console.log(`Summary: ${results.length - failures.length}/${results.length} cases passed; ${assertions} assertions; ${failures.length} failures.`);
  if (failures.length) process.exitCode = 1;
})().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
