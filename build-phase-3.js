#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const directory = __dirname;
const modelPath = path.join(directory, "phase-3-model.js");
const htmlPath = path.join(directory, "predictive-processing-version-3.html");
const model = fs.readFileSync(modelPath, "utf8");
const html = fs.readFileSync(htmlPath, "utf8");
const block = /(<script id="model-core">)\n[\s\S]*?\n(  <\/script>)/;

if (!block.test(html)) throw new Error("The model-core script block is missing.");
const output = html.replace(block, `$1\n${model}\n$2`);
fs.writeFileSync(htmlPath, output, "utf8");
console.log(`Embedded ${path.basename(modelPath)} in ${path.basename(htmlPath)}.`);
