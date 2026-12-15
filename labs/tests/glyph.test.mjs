// One icon set, as on tickerz.com: only app/Glyph.tsx imports Phosphor, and no text arrow stands in for an icon.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, readdirSync, statSync} from "node:fs";
import {join, dirname} from "node:path";
import {fileURLToPath} from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "../app");
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
});

test("only Glyph.tsx imports an icon package", () => {
  const others = files(app).filter((p) => !p.endsWith("/Glyph.tsx") && /@phosphor-icons/.test(readFileSync(p, "utf8")));
  assert.deepEqual(others, []);
});

test("no text arrow is used as an icon after a link's words", () => {
  // ↗ out, ↓ download, ← back at the start of a link: Glyph out, download and back draw these.
  const hits = files(app).flatMap((p) => readFileSync(p, "utf8").split("\n")
    .map((line, i) => (/ [↗↓]["<]|[ "]↗|>← /.test(line) ? `${p}:${i + 1}` : null)).filter(Boolean));
  assert.deepEqual(hits, []);
});
