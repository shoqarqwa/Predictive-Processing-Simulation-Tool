#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium, webkit } = require("playwright");

const HTML_PATH = path.join(__dirname, "predictive-processing-version-3.html");
const AXE_SOURCE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 375, height: 812 },
  { width: 320, height: 568 }
];
const REQUESTED_ENGINES = (process.env.PHASE5_BROWSER_ENGINES || "Chromium,WebKit")
  .split(",").map((value) => value.trim()).filter(Boolean);
const results = [];
const versions = {};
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

async function canvasFingerprint(page, selector) {
  return page.locator(selector).evaluate((canvas) => {
    const data = canvas.toDataURL("image/png");
    let hash = 2166136261;
    for (let index = 0; index < data.length; index += 97) {
      hash ^= data.charCodeAt(index);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return { hash, width: canvas.width, height: canvas.height };
  });
}

async function runCase(engine, id, name, body) {
  try {
    const detail = await body();
    results.push({ engine, id, name, pass: true, detail: detail || "all assertions passed" });
  } catch (error) {
    results.push({ engine, id, name, pass: false, detail: error.stack || error.message });
  }
}

function startServer() {
  const html = fs.readFileSync(HTML_PATH);
  const requests = [];
  const server = http.createServer((request, response) => {
    requests.push(request.url);
    if (request.url === "/" || request.url === "/predictive-processing-version-3.html") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      response.end(html);
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain" });
    response.end("not found");
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve({
        server,
        requests,
        url: `http://127.0.0.1:${server.address().port}/predictive-processing-version-3.html`
      });
    });
  });
}

async function runAxe(page, label) {
  const report = await page.evaluate(async () => axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }
  }));
  assert(report.violations.length === 0,
    `${label}: axe violations ${report.violations.map((item) => `${item.id} (${item.nodes.length})`).join(", ")}`);
  return report.passes.length;
}

async function geometry(page) {
  return page.evaluate(() => {
    const visible = (element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    };
    const outside = [...document.querySelectorAll("button,input,select,summary,canvas,.surface")]
      .filter(visible)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { id: element.id || element.className || element.tagName, left: rect.left, right: rect.right };
      })
      .filter((item) => item.left < -1 || item.right > document.documentElement.clientWidth + 1);
    const footer = document.querySelector("#site-footer");
    const footerRect = footer.getBoundingClientRect();
    const fixed = getComputedStyle(footer).position === "fixed";
    const shell = document.querySelector(".shell");
    const shellRect = shell.getBoundingClientRect();
    const shellStyle = getComputedStyle(shell);
    return {
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyClientWidth: document.body.clientWidth,
      bodyScrollWidth: document.body.scrollWidth,
      outside,
      shell: {
        left: shellRect.left,
        right: shellRect.right,
        paddingLeft: Number.parseFloat(shellStyle.paddingLeft),
        paddingRight: Number.parseFloat(shellStyle.paddingRight)
      },
      footer: {
        fixed,
        height: footerRect.height,
        bottom: footerRect.bottom,
        viewport: innerHeight,
        bodyPaddingBottom: Number.parseFloat(getComputedStyle(document.body).paddingBottom)
      }
    };
  });
}

async function stateSnapshot(page) {
  return page.evaluate(() => {
    const text = (id) => document.querySelector(id)?.textContent || "";
    const value = (id) => document.querySelector(id)?.value || "";
    const checked = (id) => Boolean(document.querySelector(id)?.checked);
    return {
      interfaceSimple: checked("#interface-mode-simple"),
      interfaceAdvanced: checked("#interface-mode-advanced"),
      directRoute: checked("#mode-direct"),
      simulationRoute: checked("#mode-simulation"),
      dynamicsEstimate: checked("#dynamics-view-estimate"),
      dynamicsObjective: checked("#dynamics-view-objective"),
      muP: value("#muP-number"), y: value("#y-number"), sigmaP: value("#sigmaP-number"),
      sigmaS: value("#sigmaS-number"), alpha: value("#alpha-number"), xStar: value("#xStar-number"),
      seed: value("#seed-input"), generatedY: text("#generator-y"), generatedZ: text("#generator-z"),
      generatorIndex: text("#next-index-readout"), current: text("#summary-current"),
      iteration: text("#summary-iteration"), posterior: text("#summary-mu-post"),
      posteriorFull: document.querySelector("#summary-mu-post")?.dataset.fullPrecision || "",
      trajectory: text("#trajectory-state"), batchMeta: text("#batch-meta"),
      batchHeading: text("#batch-view-heading"), alphaInvalid: document.querySelector("#alpha-number")?.getAttribute("aria-invalid"),
      alphaError: text("#alpha-error")
    };
  });
}

async function launch(engine) {
  if (engine === "Chromium") return chromium.launch({ headless: true });
  if (engine === "WebKit") return webkit.launch({ headless: true });
  throw new Error(`Unsupported engine ${engine}`);
}

async function runEngine(engine, url) {
  const browser = await launch(engine);
  versions[engine] = browser.version();
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  const runtimeRequests = [];
  const consoleProblems = [];
  page.on("request", (request) => runtimeRequests.push({ url: request.url(), type: request.resourceType() }));
  page.on("console", (message) => {
    if (["warning", "error"].includes(message.type())) consoleProblems.push(`${message.type()}: ${message.text()}`);
  });
  page.on("pageerror", (error) => consoleProblems.push(`pageerror: ${error.message}`));

  await runCase(engine, "P5-B1", "default Simple interface, required viewports, reflow, footer, and WCAG", async () => {
    let axePasses = 0;
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(url, { waitUntil: "load" });
      await page.addScriptTag({ content: AXE_SOURCE });
      assert(await page.locator("#interface-mode-simple").isChecked(), `${viewport.width}: Simple default`);
      assert(!await page.locator("#interface-mode-advanced").isChecked(), `${viewport.width}: Advanced not default`);
      assert(await page.getByLabel("Enter an observation", { exact: true }).isChecked(), `${viewport.width}: direct route default`);
      assert(await page.locator("#simple-summary").isVisible(), `${viewport.width}: Simple summary visible`);
      assert(await page.locator("#primary-summary").isHidden(), `${viewport.width}: numerical summary hidden`);
      assert(await page.locator("#simple-movement-panel").isVisible(), `${viewport.width}: exact movement visible`);
      assert(await page.locator("#alpha-number").isHidden(), `${viewport.width}: alpha hidden`);
      const metrics = await geometry(page);
      assert(metrics.clientWidth === metrics.scrollWidth, `${viewport.width}: document overflow ${JSON.stringify(metrics)}`);
      assert(metrics.bodyClientWidth === metrics.bodyScrollWidth, `${viewport.width}: body overflow ${JSON.stringify(metrics)}`);
      assert(metrics.outside.length === 0, `${viewport.width}: elements outside viewport ${JSON.stringify(metrics.outside)}`);
      const expectedGutter = Math.min(48, Math.max(16, viewport.width * 0.025));
      assert(Math.abs(metrics.shell.paddingLeft - expectedGutter) <= 1, `${viewport.width}: left outer gutter ${JSON.stringify(metrics.shell)}`);
      assert(Math.abs(metrics.shell.paddingRight - expectedGutter) <= 1, `${viewport.width}: right outer gutter ${JSON.stringify(metrics.shell)}`);
      const expectsFixed = viewport.width >= 900 && viewport.height >= 700;
      assert(metrics.footer.fixed === expectsFixed, `${viewport.width}×${viewport.height}: footer positioning`);
      if (expectsFixed) {
        assert(Math.abs(metrics.footer.bottom - metrics.footer.viewport) <= 1, `${viewport.width}: fixed footer at viewport bottom`);
        assert(metrics.footer.bodyPaddingBottom >= metrics.footer.height, `${viewport.width}: footer space reserved`);
      } else assert(metrics.footer.bodyPaddingBottom === 0, `${viewport.width}: flow footer has no body reservation`);
      axePasses += await runAxe(page, `${engine} ${viewport.width}×${viewport.height} Simple`);
    }
    return `five required viewports; fluid reflow; fixed/flow footer contract; zero axe violations; ${axePasses} axe passes`;
  });

  await runCase(engine, "P5-B2", "full-precision Simple/Advanced parity and input preservation", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url, { waitUntil: "load" });
    await page.locator("#muP-number").fill("-12.3");
    await page.locator("#y-number").fill("81.7");
    await page.locator("#sigmaP-number").fill("13.4");
    await page.locator("#sigmaS-number").fill("6.2");
    const simple = await page.evaluate(() => ({
      muPost: document.querySelector("#simple-summary-mu-post").dataset.fullPrecision,
      sigmaPost: document.querySelector("#simple-summary-sigma-post").dataset.fullPrecision,
      muP: document.querySelector("#simple-summary-mu-p").dataset.fullPrecision,
      y: document.querySelector("#simple-summary-y").dataset.fullPrecision
    }));
    await page.getByLabel("Advanced", { exact: true }).check();
    assert(await page.locator("#primary-summary").isVisible(), "Advanced analytical/numerical summary visible");
    assert(await page.locator("#alpha-number").isVisible(), "Advanced alpha visible");
    assert(await page.locator("#simple-movement-panel").isHidden(), "Simple movement hidden in Advanced");
    const advanced = await page.evaluate(() => ({
      muPost: document.querySelector("#summary-mu-post").dataset.fullPrecision,
      sigmaPost: document.querySelector("#summary-sigma-post").dataset.fullPrecision,
      muP: document.querySelector("#muP-number").value,
      y: document.querySelector("#y-number").value,
      sigmaP: document.querySelector("#sigmaP-number").value,
      sigmaS: document.querySelector("#sigmaS-number").value,
      alpha: document.querySelector("#alpha-number").value
    }));
    assert(advanced.muPost === simple.muPost, "posterior mean full-precision parity");
    assert(advanced.sigmaPost === simple.sigmaPost, "posterior SD full-precision parity");
    assert(advanced.muP === "-12.3" && advanced.y === "81.7" && advanced.sigmaP === "13.4" && advanced.sigmaS === "6.2", "input values preserved");
    assert(advanced.alpha === "0.25", "hidden alpha preserved");
    await page.getByLabel("Simple", { exact: true }).check();
    assert(await page.locator("#simple-summary-mu-post").getAttribute("data-full-precision") === simple.muPost, "round-trip posterior exact");
    return `muPost=${simple.muPost}; sigmaPost=${simple.sigmaPost}; all inputs and alpha preserved`;
  });

  await runCase(engine, "P5-B3", "generator non-consumption and deterministic Simple generation", async () => {
    await page.goto(url, { waitUntil: "load" });
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    await page.getByLabel("Seed", { exact: true }).fill("42");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    assert(await page.locator("#next-index-readout").textContent() === "0", "seed starts index zero");
    for (let cycle = 0; cycle < 8; cycle += 1) {
      await page.getByLabel(cycle % 2 ? "Advanced" : "Simple", { exact: true }).check();
    }
    await page.getByLabel("Simple", { exact: true }).check();
    assert(await page.locator("#next-index-readout").textContent() === "0", "interface switching consumes no draw");
    await page.getByRole("button", { name: "Generate new observation", exact: true }).click();
    assert(await page.locator("#generator-y").textContent() === "65.228 U", "Simple uses frozen first draw");
    assert(await page.locator("#next-index-readout").textContent() === "1", "Generate consumes exactly one draw");
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByLabel("Simple", { exact: true }).check();
    assert(await page.locator("#next-index-readout").textContent() === "1", "round trip preserves generator index");
    await page.getByRole("button", { name: "Generate new observation", exact: true }).click();
    assert(await page.locator("#generator-y").textContent() === "70.555 U", "Simple uses frozen cached second draw");
    assert(await page.locator("#next-index-readout").textContent() === "2", "second Generate consumes one additional draw");
    return "eight switches consumed zero draws; two Generate activations produced frozen indices 0 and 1";
  });

  await runCase(engine, "P5-B4", "complete state, batch, trajectory, view, and validation preservation", async () => {
    await page.goto(url, { waitUntil: "load" });
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    await page.getByLabel("Seed", { exact: true }).fill("42");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    await page.getByRole("button", { name: "Step", exact: true }).click();
    await page.getByLabel("Objective and update", { exact: true }).check();
    await page.getByRole("combobox", { name: "Independent trial count", exact: true }).selectOption("100");
    await page.getByRole("button", { name: "Run independent trials", exact: true }).click();
    const before = await stateSnapshot(page);
    for (let cycle = 0; cycle < 10; cycle += 1) {
      await page.getByLabel(cycle % 2 ? "Advanced" : "Simple", { exact: true }).check();
    }
    await page.getByLabel("Advanced", { exact: true }).check();
    const after = await stateSnapshot(page);
    const normalizedBefore = { ...before, interfaceSimple: false, interfaceAdvanced: true };
    assert(JSON.stringify(after) === JSON.stringify(normalizedBefore), `state changed: ${JSON.stringify({ before, after })}`);
    await page.locator("#alpha-number").fill("1.05");
    assert(await page.locator("#alpha-number").getAttribute("aria-invalid") === "true", "advanced validation active");
    const error = await page.locator("#alpha-error").textContent();
    await page.getByLabel("Simple", { exact: true }).check();
    assert(await page.locator("#alpha-number").isHidden(), "invalid Advanced control hidden");
    await page.getByLabel("Advanced", { exact: true }).check();
    assert(await page.locator("#alpha-number").getAttribute("aria-invalid") === "true", "validation state restored");
    assert(await page.locator("#alpha-error").textContent() === error, "validation message preserved");
    return "generated observation, index, trajectory, objective view, batch, inputs, and validation survive repeated switching";
  });

  await runCase(engine, "P5-B5", "playback pause without extra step and hidden-focus recovery", async () => {
    await page.goto(url, { waitUntil: "load" });
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByRole("combobox", { name: "Animation cadence", exact: true }).selectOption("700");
    await page.evaluate(() => {
      document.querySelector("#play-button").click();
      document.querySelector("#interface-mode-simple").click();
    });
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "switch applies no extra step");
    assert((await page.locator("#status-message").textContent()).includes("playback was paused"), "pause reason announced once");
    await page.waitForTimeout(800);
    assert(await page.locator("#summary-iteration").textContent() === "numerical iteration k = 0", "no stale timer step");
    await page.getByLabel("Advanced", { exact: true }).check();
    assert(await page.getByRole("button", { name: "Pause", exact: true }).isDisabled(), "Pause disabled after interface pause");
    await page.locator("#alpha-number").focus();
    await page.evaluate(() => document.querySelector("#interface-mode-simple").click());
    assert(await page.evaluate(() => document.activeElement.id) === "interface-mode-simple", "focus moved to Interface mode control");
    assert((await page.locator("#status-message").textContent()).includes("Focus moved"), "focus move announced");
    return "synchronous switch preserves k=0, clears timer, and restores focus when Advanced content is hidden";
  });

  await runCase(engine, "P5-B6", "hidden-control accessibility, keyboard operation, reduced motion, and focus", async () => {
    await page.goto(url, { waitUntil: "load" });
    const controlsSnapshot = await page.locator(".controls").ariaSnapshot();
    assert(!controlsSnapshot.includes("Iteration step"), "hidden alpha absent from accessibility tree");
    assert(!controlsSnapshot.includes('textbox "Seed"'), "hidden seed absent from accessibility tree");
    const hidden = await page.evaluate(() => [...document.querySelectorAll('[data-interface="advanced"]')]
      .every((element) => element.hidden && !element.matches(":focus-within")));
    assert(hidden, "all Advanced-only containers hidden and unfocused");
    await page.locator("#interface-mode-simple").focus();
    await page.keyboard.press("ArrowRight");
    assert(await page.locator("#interface-mode-advanced").isChecked(), "Interface mode keyboard radio operation");
    await page.locator("#mode-direct").focus();
    await page.keyboard.press("ArrowRight");
    assert(await page.locator("#mode-simulation").isChecked(), "observation route keyboard radio operation");
    await page.emulateMedia({ reducedMotion: "reduce" });
    const motion = await page.evaluate(() => ({
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
      transition: getComputedStyle(document.querySelector("button")).transitionDuration
    }));
    assert(motion.scroll === "auto", "reduced motion disables smooth scroll");
    await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
    await page.locator("#interface-mode-advanced").focus();
    const outline = await page.locator("#interface-mode-advanced").evaluate((element) => getComputedStyle(element).outlineStyle);
    assert(outline !== "none", "focus remains visible under forced colors");
    await page.emulateMedia({ forcedColors: "none" });
    return "hidden controls absent from tree/focus, both radio dimensions keyboard-operable, reduced motion and forced-color focus pass";
  });

  await runCase(engine, "P5-B7", "footer obstruction, link accessibility, and narrow-flow behavior", async () => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 375, height: 812 }, { width: 320, height: 568 }]) {
      await page.setViewportSize(viewport);
      await page.goto(url, { waitUntil: "load" });
      const links = await page.locator("#site-footer a").allTextContents();
      assert(JSON.stringify(links) === JSON.stringify(["Apache License 2.0", "Third-party notices", "How to cite"]), `${viewport.width}: footer links`);
      const hrefs = await page.locator("#site-footer a").evaluateAll((items) => items.map((item) => item.getAttribute("href")));
      assert(JSON.stringify(hrefs) === JSON.stringify(["LICENSE", "THIRD_PARTY_NOTICES.md", "CITATION.cff"]), `${viewport.width}: local footer targets`);
      await page.locator("#site-footer a[href='LICENSE']").focus();
      const focused = await page.locator(":focus").boundingBox();
      assert(Boolean(focused) && focused.y >= 0 && focused.y + focused.height <= viewport.height + 1, `${viewport.width}: footer link focus visible`);
      const metrics = await geometry(page);
      assert(metrics.clientWidth === metrics.scrollWidth && metrics.outside.length === 0, `${viewport.width}: footer creates no overflow`);
      if (metrics.footer.fixed) {
        await page.getByLabel("Advanced", { exact: true }).check();
        await page.locator("#model-scope-details a[href='https://www.w3.org/TR/WCAG22/']").focus();
        const contentRect = await page.locator(":focus").boundingBox();
        const footerRect = await page.locator("#site-footer").boundingBox();
        assert(contentRect.y + contentRect.height <= footerRect.y + 1, "focused content remains above fixed footer");
      }
    }
    return "three local links, keyboard focus, fixed-footer clearance, narrow flow, and zero overflow pass";
  });

  await runCase(engine, "P5-B10", "retained generated observation, provenance, PRNG isolation, and posterior recalculation", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url, { waitUntil: "load" });
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    await page.getByLabel("Seed", { exact: true }).fill("42");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    const retainedYText = await page.locator("#generator-y").textContent();
    const retainedY = Number(await page.locator("#simple-summary-y").getAttribute("data-full-precision"));
    assert(Number.isFinite(retainedY), "retained generated observation exposes full precision");
    assert(await page.locator("#next-index-readout").textContent() === "1", "one generation consumes one draw");

    await page.getByLabel("Simple", { exact: true }).check();
    const initialSimpleGraph = await canvasFingerprint(page, "#distribution-canvas");
    await page.locator("#sigmaS-number").fill("8");
    assert(await page.locator("#generator-y").textContent() === retainedYText, "Simple sigmaS change retains generated y");
    assert(await page.locator("#next-index-readout").textContent() === "1", "Simple sigmaS change consumes no draw");
    assert(await page.locator("#simulation-empty").isHidden(), "Simple sigmaS change does not restore empty state");
    assert(await page.locator("#model-panels").isVisible(), "Simple graphs remain visible after sigmaS change");
    const simplePosteriorSigma8 = Number(await page.locator("#simple-summary-mu-post").getAttribute("data-full-precision"));
    const simplePosteriorSdSigma8 = Number(await page.locator("#simple-summary-sigma-post").getAttribute("data-full-precision"));
    const tauP = 1 / (10 ** 2), tauS8 = 1 / (8 ** 2);
    const expectedSigma8 = (tauP * 40 + tauS8 * retainedY) / (tauP + tauS8);
    const expectedSdSigma8 = Math.sqrt(1 / (tauP + tauS8));
    approx(simplePosteriorSigma8, expectedSigma8, 1e-12, "retained-y posterior after sigmaS=8");
    approx(simplePosteriorSdSigma8, expectedSdSigma8, 1e-12, "posterior SD after sigmaS=8");
    const sigmaChangedGraph = await canvasFingerprint(page, "#distribution-canvas");
    assert(initialSimpleGraph.hash !== sigmaChangedGraph.hash, "likelihood/posterior graph updates for retained y when sigmaS changes");
    const noticeAfterSigma = await page.locator("#observation-provenance-notice").textContent();
    assert(noticeAfterSigma === "The current observation was generated with x* = 70.000 and σs = 5.000. New simulation settings will apply when you generate another observation.", "exact saved provenance notice after sigmaS change");

    const posteriorBeforeXStar = simplePosteriorSigma8;
    await page.locator("#xStar-number").fill("80");
    assert(await page.locator("#generator-y").textContent() === retainedYText, "Simple xStar change retains generated y");
    assert(await page.locator("#next-index-readout").textContent() === "1", "Simple xStar change consumes no draw");
    assert(Number(await page.locator("#simple-summary-mu-post").getAttribute("data-full-precision")) === posteriorBeforeXStar, "Simple xStar change leaves posterior exact");
    const xStarChangedGraph = await canvasFingerprint(page, "#distribution-canvas");
    assert(xStarChangedGraph.hash === sigmaChangedGraph.hash && xStarChangedGraph.width === sigmaChangedGraph.width, "Simple xStar change preserves the retained-observation graph");
    assert(await page.locator("#generator-xstar").textContent() === "70.000 U", "current observation retains saved xStar provenance");

    await page.getByLabel("Advanced", { exact: true }).check();
    assert(Number(await page.locator("#summary-mu-post").getAttribute("data-full-precision")) === posteriorBeforeXStar, "Advanced matches Simple at full precision");
    await page.locator("#sigmaS-number").fill("7");
    const advancedPosteriorSigma7 = Number(await page.locator("#summary-mu-post").getAttribute("data-full-precision"));
    const tauS7 = 1 / (7 ** 2);
    const expectedSigma7 = (tauP * 40 + tauS7 * retainedY) / (tauP + tauS7);
    approx(advancedPosteriorSigma7, expectedSigma7, 1e-12, "Advanced retained-y posterior after sigmaS=7");
    assert(await page.locator("#next-index-readout").textContent() === "1", "Advanced sigmaS change consumes no draw");
    const advancedDistributionBeforeXStar = await canvasFingerprint(page, "#distribution-canvas");
    const advancedErrorBeforeXStar = await canvasFingerprint(page, "#error-canvas");
    await page.locator("#xStar-number").fill("90");
    assert(Number(await page.locator("#summary-mu-post").getAttribute("data-full-precision")) === advancedPosteriorSigma7, "Advanced xStar change leaves posterior exact");
    assert(await page.locator("#next-index-readout").textContent() === "1", "Advanced xStar change consumes no draw");
    const advancedDistributionAfterXStar = await canvasFingerprint(page, "#distribution-canvas");
    const advancedErrorAfterXStar = await canvasFingerprint(page, "#error-canvas");
    assert(advancedDistributionAfterXStar.hash === advancedDistributionBeforeXStar.hash, "Advanced distribution graph retains generation provenance when xStar changes");
    assert(advancedErrorAfterXStar.hash === advancedErrorBeforeXStar.hash, "Advanced error graph retains generation provenance when xStar changes");

    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    assert(await page.locator("#next-index-readout").textContent() === "2", "explicit regeneration consumes exactly the next draw");
    assert(await page.locator("#observation-provenance-notice").isHidden(), "new observation updates provenance and removes notice");
    assert(await page.locator("#generator-xstar").textContent() === "90.000 U", "new observation records current xStar provenance");
    assert(await page.locator("#generator-y").textContent() !== retainedYText, "explicit regeneration replaces the observation");
    return "Simple and Advanced retain y/graphs/index across sigmaS and xStar changes; posterior math and provenance are exact; only Generate advances the stream";
  });

  await runCase(engine, "P5-B11", "accessible tooltip hover, focus, click, touch, Escape, and viewport containment", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url, { waitUntil: "load" });
    const help = page.getByRole("button", { name: "Help for starting expectation", exact: true });
    const bubble = page.locator("#phase5-tooltip-1");
    assert(await page.locator(".tooltip-button").count() >= 21, "parameter and output tooltip inventory present");
    await help.hover();
    assert(await bubble.isVisible() && await help.getAttribute("aria-expanded") === "true", "mouse hover opens tooltip");
    await page.locator("h1").hover();
    assert(await bubble.isHidden(), "mouse leave closes tooltip");
    await help.focus();
    assert(await bubble.isVisible(), "keyboard focus opens tooltip");
    await page.keyboard.press("Escape");
    assert(await bubble.isHidden() && await help.getAttribute("aria-expanded") === "false", "Escape closes tooltip");
    await help.focus();
    await page.locator("#interface-mode-simple").focus();
    assert(await bubble.isHidden(), "focus departure closes tooltip");
    await help.click();
    assert(await bubble.isVisible(), "click opens tooltip");
    await help.click();
    assert(await bubble.isHidden(), "second click toggles tooltip closed");
    await help.click();
    await page.locator("h1").click();
    assert(await bubble.isHidden(), "outside click closes tooltip");
    await page.getByLabel("Advanced", { exact: true }).check();
    await help.focus();
    assert((await bubble.textContent()).includes("Prior mean μp"), "Advanced tooltip exposes statistical terminology");
    await page.keyboard.press("Escape");

    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(url, { waitUntil: "load" });
    await page.mouse.move(0, 0);
    for (const interfaceName of ["Simple", "Advanced"]) {
      await page.getByLabel(interfaceName, { exact: true }).check();
      await page.mouse.move(0, 0);
      const visibleButtons = page.locator(".tooltip-button:visible");
      const count = await visibleButtons.count();
      assert(count > 0, `${interfaceName}: visible tooltip buttons`);
      for (let index = 0; index < count; index += 1) {
        const button = visibleButtons.nth(index);
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const describedBy = await button.getAttribute("aria-describedby");
        const selectedBubble = page.locator(`#${describedBy}`);
        assert(await button.getAttribute("aria-expanded") === "true" && await selectedBubble.isVisible(), `${interfaceName} tooltip ${index + 1} opens before containment measurement`);
        const box = await selectedBubble.boundingBox();
        assert(Boolean(box) && box.x >= 7 && box.x + box.width <= 313 && box.y >= 7 && box.y + box.height <= 561, `${interfaceName} tooltip ${index + 1} inside 320×568 viewport: ${JSON.stringify(box)}`);
        const metrics = await geometry(page);
        assert(metrics.clientWidth === metrics.scrollWidth && metrics.bodyClientWidth === metrics.bodyScrollWidth, `${interfaceName} tooltip ${index + 1} creates no horizontal overflow`);
        await page.keyboard.press("Escape");
        assert(await selectedBubble.isHidden() && await button.getAttribute("aria-expanded") === "false", `${interfaceName} tooltip ${index + 1} closes with Escape`);
      }
    }

    const touchContext = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true });
    const touchPage = await touchContext.newPage();
    await touchPage.goto(url, { waitUntil: "load" });
    const touchHelp = touchPage.getByRole("button", { name: "Help for starting expectation", exact: true });
    const touchSecond = touchPage.getByRole("button", { name: "Help for new evidence", exact: true });
    const touchBubble = touchPage.locator("#phase5-tooltip-1");
    const touchSecondBubble = touchPage.locator("#phase5-tooltip-2");
    await touchHelp.tap();
    assert(await touchBubble.isVisible() && await touchHelp.getAttribute("aria-expanded") === "true", "genuine touch opens tooltip");
    const touchBox = await touchBubble.boundingBox();
    assert(Boolean(touchBox) && touchBox.x >= 7 && touchBox.x + touchBox.width <= 313 && touchBox.y >= 7 && touchBox.y + touchBox.height <= 561, `touch tooltip contained in 320×568 viewport: ${JSON.stringify(touchBox)}`);
    await touchHelp.tap();
    assert(await touchBubble.isHidden() && await touchHelp.getAttribute("aria-expanded") === "false", "second genuine touch toggles tooltip closed");
    await touchHelp.tap();
    await touchSecond.tap();
    assert(await touchBubble.isHidden() && await touchHelp.getAttribute("aria-expanded") === "false"
      && await touchSecondBubble.isVisible() && await touchSecond.getAttribute("aria-expanded") === "true", "touch transfers open state to another tooltip");
    await touchPage.locator("h1").tap();
    assert(await touchSecondBubble.isHidden() && await touchSecond.getAttribute("aria-expanded") === "false", "outside touch closes tooltip");
    await touchHelp.tap();
    await touchPage.keyboard.press("Escape");
    assert(await touchBubble.isHidden() && await touchHelp.getAttribute("aria-expanded") === "false", "Escape closes touch-opened tooltip without reopening it");
    await touchContext.close();
    return "hover, mouseleave, focus, focusout, click toggle, outside click, Escape, touch toggle, mode-specific copy, and 320px containment pass";
  });

  await runCase(engine, "P5-B9", "complete Advanced interface, responsive states, generator replay, batch, and convergence", async () => {
    let axePasses = 0;
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(url, { waitUntil: "load" });
      await page.addScriptTag({ content: AXE_SOURCE });
      await page.getByLabel("Advanced", { exact: true }).check();
      for (const selector of ["#primary-summary", "#distribution-canvas", "#error-canvas", "#weight-heading", "#convergence-canvas", ".readout-details", "#model-scope-details"]) {
        assert(await page.locator(selector).isVisible(), `${viewport.width}: Advanced element visible ${selector}`);
      }
      const metrics = await geometry(page);
      assert(metrics.clientWidth === metrics.scrollWidth, `${viewport.width}: Advanced document overflow ${JSON.stringify(metrics)}`);
      assert(metrics.bodyClientWidth === metrics.bodyScrollWidth, `${viewport.width}: Advanced body overflow ${JSON.stringify(metrics)}`);
      assert(metrics.outside.length === 0, `${viewport.width}: Advanced elements outside viewport ${JSON.stringify(metrics.outside)}`);
      axePasses += await runAxe(page, `${engine} ${viewport.width}×${viewport.height} Advanced`);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url, { waitUntil: "load" });
    await page.addScriptTag({ content: AXE_SOURCE });
    await page.getByLabel("Advanced", { exact: true }).check();
    await page.getByLabel("Generate observation from a true state", { exact: true }).check();
    await page.locator("#xStar-number").fill("100");
    await page.locator("#sigmaS-number").fill("10");
    await page.getByLabel("Seed", { exact: true }).fill("813855");
    await page.getByRole("button", { name: "Apply seed", exact: true }).click();
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    const firstObservation = await page.locator("#generator-y").textContent();
    assert(firstObservation === "145.766 U", "unbounded frozen generated observation survives Advanced rendering");
    assert((await page.locator("#plot-domain").textContent()).includes("185.77 U"), "distribution domain expands for outlier");
    await page.getByRole("combobox", { name: "Independent trial count", exact: true }).selectOption("10000");
    await page.getByRole("button", { name: "Run independent trials", exact: true }).click();
    assert((await page.locator("#batch-meta").textContent()).includes("n = 10,000"), "10,000 independent trials available");
    await page.getByLabel("Objective and update", { exact: true }).check();
    await page.getByRole("button", { name: "Step", exact: true }).click();
    await page.getByRole("button", { name: "Run to convergence", exact: true }).click();
    assert(await page.locator("#convergence-tag").textContent() === "Converged", "Advanced convergence controls retained");
    await page.getByRole("button", { name: "Reset sequence", exact: true }).click();
    assert(await page.locator("#next-index-readout").textContent() === "0", "sequence reset returns to index zero");
    await page.getByRole("button", { name: "Generate next observation", exact: true }).click();
    assert(await page.locator("#generator-y").textContent() === firstObservation, "reset replays exact frozen observation");
    axePasses += await runAxe(page, `${engine} generated/batch/converged Advanced state`);
    return `five Advanced viewports and generated/batch/converged state; frozen outlier replay; zero axe violations; ${axePasses} axe passes`;
  });

  await runCase(engine, "P5-B8", "runtime network isolation and console cleanliness", async () => {
    const nonDocuments = runtimeRequests.filter((request) => request.type !== "document" && !request.url.startsWith("data:"));
    assert(nonDocuments.length === 0, `runtime subresource requests ${JSON.stringify(nonDocuments)}`);
    assert(consoleProblems.length === 0, `console problems ${consoleProblems.join(" | ")}`);
    const resources = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
    assert(resources.every((name) => name.startsWith("data:") || name === ""), `resource entries ${resources.join(", ")}`);
    return "zero runtime subresource requests, zero console warnings/errors, and no external resource entries";
  });

  await context.close();
  await browser.close();
}

(async () => {
  const { server, url } = await startServer();
  try {
    for (const engine of REQUESTED_ENGINES) await runEngine(engine, url);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  const failures = results.filter((result) => !result.pass);
  console.log("Phase 5 browser, responsive, state, and accessibility suite");
  console.log(`Environment: Node ${process.version}; Playwright ${require("playwright/package.json").version}; axe-core ${require("axe-core/package.json").version}; ${process.platform} ${process.arch}`);
  console.log(`Browsers: ${REQUESTED_ENGINES.map((engine) => `${engine} ${versions[engine]}`).join("; ")}`);
  for (const result of results) console.log(`${result.pass ? "PASS" : "FAIL"} ${result.engine} ${result.id} — ${result.name}: ${result.detail}`);
  console.log(`Summary: ${results.length - failures.length}/${results.length} cases passed; ${assertions} assertions; ${failures.length} failures.`);
  if (failures.length) process.exitCode = 1;
})().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
