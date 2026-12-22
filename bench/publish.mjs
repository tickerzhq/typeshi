#!/usr/bin/env node
// Copies the newest publishable run of each suite into the site's scoreboard page.
// Publishable: measured (mode "real") or a live model run (mode "live"), from a clean tree at a commit.
// Dry runs and runs made with uncommitted changes never reach the page.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadRuns } from "./lib/common.mjs";

const SUITES = ["exploits", "roundtrip", "speed", "targets", "tools", "fixrate", "verify", "evolve"];
const ok = (r) => (r.mode === "real" || r.mode === "live") && !r.dirty && /^[0-9a-f]{40}$/.test(r.commit);

const latest = {};
for (const r of loadRuns().filter(ok).sort((a, b) => a.date.localeCompare(b.date))) latest[r.suite] = r;

const slim = (r) => {
  if (!r) return null;
  const base = { date: r.date, commit: r.commit, mode: r.mode, summary: r.summary ?? null };
  switch (r.suite) {
    case "exploits": return { ...base, cases: r.cases.map(({ exploit, lost, expected, refused, matched }) => ({ exploit, lost, expected, refused, matched })), comparators: r.comparators };
    case "roundtrip": return { ...base, views: r.views.map(({ view, programs, lossless }) => ({ view, programs, lossless })), checker: r.checker ? { good: r.checker.good.map(({ tree, passes }) => ({ tree, passes })), bad: r.checker.bad.map(({ tree, property, expect, why, refused, codes, matched }) => ({ tree, property, expect, why, refused, codes, matched })) } : null };
    case "speed": return { ...base, check: r.check, sourceSize: r.sourceSize, unmeasured: r.unmeasured };
    case "targets": return { ...base, rules: r.rules, solanaProgram: r.solanaProgram };
    case "tools": return { ...base, tools: r.tools };
    case "fixrate": return { ...base, model: r.model, spend: r.spend, comparators: r.comparators };
    case "verify": return { ...base, model: r.model, algoveri: Object.fromEntries(Object.entries(r.algoveri).map(([k, v]) => [k, { ...v, rows: undefined }])), verifythis: r.verifythis, tools: r.tools };
    case "evolve": return { ...base, spend: r.spend };
    default: return base;
  }
};

const out = { generated: "bench/publish.mjs", suites: Object.fromEntries(SUITES.map((s) => [s, slim(latest[s])])) };
const file = join(ROOT, "site/src/app/scoreboard/runs.json");
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(`wrote ${file.replace(ROOT + "/", "")}: ${SUITES.filter((s) => latest[s]).join(", ") || "no publishable runs"}`);
