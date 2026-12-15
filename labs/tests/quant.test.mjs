import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync, existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {results} from "../app/results.ts";
import {page} from "../app/content/pages.ts";
import {persists, noise, grouped} from "../app/content/quant.ts";

// public/quant.json is research/quant-layer-2026-12-15/results.json in tickerzhq/tickerz, byte for byte, as committed
// by tickerz PR 1831. To refresh, copy the file from a newer commit and update both lines.
const TICKERZ_COMMIT = "363b104535c5c66396292691faacbf7242fe0b7a";
const SHA256 = "33f0ba07cbe08ad2a63bedcd0dd2000acd332569524b231cf40ce045fed886e6";
const bytes = readFileSync(new URL("../public/quant.json", import.meta.url));
const study = JSON.parse(bytes);

test("the study data is the tickerz file from the pinned commit", () => {
  assert.match(TICKERZ_COMMIT, /^[0-9a-f]{40}$/);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), SHA256, `public/quant.json is not results.json at tickerz ${TICKERZ_COMMIT}`);
  assert.equal(study.read_at, "2026-12-15T00:27:14.547Z");
  assert.equal(study.holdout, null);
});

// Where a tickerz checkout sits beside typeshi (or TICKERZ_DIR names one) and holds the pinned commit, the bytes are
// that commit's file, so the commit above cannot go stale while the sha256 moves on.
const tickerz = process.env.TICKERZ_DIR ?? "../../tickerz";
const has = (() => { try { execFileSync("git", ["-C", tickerz, "cat-file", "-e", TICKERZ_COMMIT], {stdio: "pipe"}); return true; } catch { return false; } })();
test("the bytes are the file at the pinned tickerz commit", {skip: !(existsSync(tickerz) && has) && "no tickerz checkout with the commit"}, () => {
  const at = execFileSync("git", ["-C", tickerz, "show", `${TICKERZ_COMMIT}:research/quant-layer-2026-12-15/results.json`]);
  assert.ok(at.equals(bytes), "public/quant.json is not results.json at the pinned commit");
});

test("the figures the page states are the study's", () => {
  assert.ok(grouped, "a test is neither persistent nor noise, or a group is empty: the page's sentences need new words");
  assert.deepEqual(study.total, {rows: 14573, timely_first_prints: 934, scored: 765, surprises: 129});
  assert.equal(study.reversion_tests.length, 5);
  assert.equal(study.shuffles, 2000);
  assert.deepEqual(persists.map((t) => t.ticker).sort(), ["ICE", "MINTS", "SHELTER"]);
  assert.deepEqual(noise.map((t) => t.ticker).sort(), ["TRENCHES", "YESNO"]);
  for (const t of study.reversion_tests) assert.ok(Math.abs(t.p_bonferroni - Math.min(1, 5 * t.p)) < 0.002, t.ticker);
  const r = results.find((x) => x.id === "quant");
  assert.equal(r.value, "3 of 5");
  assert.deepEqual(r.figure, {kind: "ticks", hit: 3, of: 5});
});

test("the page says plainly what worked, what did not and what runs now", () => {
  const md = page("quant");
  for (const words of [
    "too young for a backtest",
    "$SHELTER, $ICE and $MINTS persist",
    "over the 5 tests",
    "$YESNO and $TRENCHES behave like noise",
    "| $SHELTER | 5 of 11 | 97.9% | 0.003 |",
    "Every result here is in sample",
    "December 16, 2026",
    "paper_rules.shi",
    "https://tickerz.com/data/paper-record.json",
    "https://tickerz.com/research/surprises-persist",
  ]) assert.ok(md.includes(words), words);
  assert.doesNotMatch(md, /[\u2013\u2014!]|NaN|undefined|e-\d/);
  assert.equal(results.find((x) => x.id === "quant").compare, "$SHELTER, $ICE and $MINTS persist. $YESNO and $TRENCHES behave like noise.");
});
