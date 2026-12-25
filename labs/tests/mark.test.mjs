// Labs wears the Tickerz mark as tickerz.com draws it (founder, Dec 15 2026: "the logo on labs is different").
// The tab icon is tickerz.com's public/favicon.svg, the bone tape-3 mark on an ink squircle (Dec 16 2026); the nav
// and /mark.svg are the tape-3 mark, never the retired solid mark or a teal one. Copy new files from tickerz after
// its npm run brand:sync changes them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the tab icon is the Tickerz squircle", () => {
  const icon = read("app/icon.svg");
  assert.match(icon, /<path d="M 1200 600 [^"]+ Z" fill="#060606"\/>/, "an ink squircle ground");
  assert.ok(!/<rect width="1200"|<circle/.test(icon), "no square field and no disc");
  assert.match(icon, /clip-path="url\(#tkz-clip\)" fill="#EBEBEB"/);
  assert.ok(!/#42d8cc/i.test(icon), "no teal mark");
});

test("the nav and /mark.svg draw the tape-3 mark", () => {
  const page = read("app/Plate.tsx");
  assert.match(page, /clipPath="url\(#labs-mark\)" fill="currentColor"><rect x="100" y="328\.333"/);
  assert.ok(!/fill="currentColor"><path d="M160 320H580/.test(page), "the solid mark is retired");
  const mark = read("public/mark.svg");
  assert.match(mark, /clip-path=/);
  assert.match(mark, /fill="#EBEBEB"/);
});
