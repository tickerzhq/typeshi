// The brand kit (scripts/brand-kit.mjs, `npm run brand`) makes favicon.ico, apple-icon.png, the manifest's icons
// and public/brand/kit from brand/mark.svg and brand/brand.tokens.json. These tests fail when a kit file is out of
// date, when the kit's colors leave the site's tokens, or when the mark is no longer the tab icon's fn.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { ICONS } from "./icons.mjs";
import { build, site } from "./tokens.mjs";

const { colors } = build();
const tokens = JSON.parse(readFileSync(join(site, "../brand/brand.tokens.json"), "utf8"));
const hex = (name) => tokens.color[name].$value.hex;

test("every kit file and every icon it makes match the sources (run npm run brand)", () => {
  const run = spawnSync(process.execPath, ["scripts/brand-kit.mjs", "--tokens", "../brand/brand.tokens.json", "--check"], {
    cwd: site,
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

test("the kit's colors are the site's tokens", () => {
  assert.equal(hex("accent-fill"), colors.dark["accent-fill"]);
  assert.equal(hex("accent-fill"), colors.light["accent-fill"]);
  assert.equal(hex("text-on-accent"), colors.dark["text-on-accent"]);
});

test("brand/mark.svg is the tab icon's fn, copied exactly", () => {
  const fn = (svg) => svg.match(/<path [^>]*\/>/)?.[0];
  const tab = ICONS.find((i) => i.path === "src/app/icon.svg").svg;
  const mark = readFileSync(join(site, "../brand/mark.svg"), "utf8");
  assert.ok(fn(tab), "the tab icon has no fn path");
  assert.equal(fn(mark), fn(tab));
});
