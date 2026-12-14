// The readings both experiments use, and the seeded generator. See README.md.
//
// A reading is (index, band, direction) from compression/data/indices-2026-12-14.json, the
// public GET https://tickerz.com/api/indices as read on 2026-12-14. For each index, the earlier
// two thirds of its banded periods train and the last third test.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const SNAPSHOT = "data/indices-2026-12-14.json";
export const BANDS = ["Quiet", "Normal", "Elevated", "High", "Rare"];
export const DIRECTIONS = ["down", "flat", "up"];

export const raw = readFileSync(new URL(SNAPSHOT, import.meta.url));
export const snapshot = JSON.parse(raw);
export const sha256 = createHash("sha256").update(raw).digest("hex");
export const tickers = snapshot.indices.map(x => x.ticker).sort();
export const train = [];
export const test = [];
for (const index of snapshot.indices) {
  const rows = [];
  for (let i = 1; i < index.spark.length; i++) {
    const now = index.spark[i];
    if (!now.band) continue;
    const step = Math.sign(now.value - index.spark[i - 1].value);
    rows.push({ ticker: index.ticker, band: now.band, direction: DIRECTIONS[step + 1] });
  }
  const cut = Math.ceil((rows.length * 2) / 3);
  train.push(...rows.slice(0, cut));
  test.push(...rows.slice(cut));
}
export const key = r => `${r.ticker} ${r.band} ${r.direction}`;

export function generator(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Shannon entropy in bits of the values f takes over rows. */
export function entropy(rows, f = key) {
  const c = new Map();
  for (const r of rows) c.set(f(r), (c.get(f(r)) ?? 0) + 1);
  let h = 0;
  for (const n of c.values()) h -= (n / rows.length) * Math.log2(n / rows.length);
  return h;
}

export const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
export const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
