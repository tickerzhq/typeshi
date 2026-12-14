#!/usr/bin/env node
// Neuralese: a third dialect, searched rather than designed.
//
// A dialect is a table (src/dialect.rs, `Table`): a word for some slang keywords, each at the place
// where that keyword counts, and the Rust forms the slang renames that it writes as Rust. This
// search proposes words for every keyword in `dialect::WORDS` and a form for every entry of
// `dialect::RUST_FORMS`, and scores a table by o200k_base tokens over the 13 native fixtures and
// the shipped examples, every program written in that dialect by the compiler's own rewrite.
//
// A table is accepted only if
//   (a) the compiler's side conditions hold (`table_check`): every word a Rust identifier, not a
//       keyword, not a name the compiler already uses, unique, and no word an identifier anywhere
//       in any program of the corpus; and
//   (b) the real compiler (the committed wasm) emits byte-identical Rust for every program it
//       accepted in the slang, and the same SHI codes for every program it refused.
//
// Coordinate descent, seeded and deterministic: each generation visits the keys in a seeded order
// and keeps the accepted candidate with the fewest tokens, until a generation changes nothing.
// Two runs: words the compiler already reads (plain or slang, no opt-in needed), and invented
// words too. A file in a table with an invented word must open with `#![dialect(neuralese)]`, and
// that line's tokens count against it in every file.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { encode } from "../../site/node_modules/gpt-tokenizer/esm/encoding/o200k_base.js";
import { initSync, plain, rewrite_with, table_check, transpile, transpile_with } from "../../site/src/wasm/typeshi_wasm.js";
import { CORPUS, NEGATIVES, codeView, renderCode } from "./tree.mjs";

initSync({ module: readFileSync(new URL("../../site/public/typeshi.wasm", import.meta.url)) });
const ROOT = new URL("../../", import.meta.url);

export const SEED = 20261214;
export const OPT_IN = "#![dialect(neuralese)]\n";
export const EXAMPLES = ["degen_desk", "lend", "print_feed", "vault"];

// The keys, as in src/dialect.rs. WORDS lists `ticker` twice (`unit`, `price`): one key here.
export const WORDS = [
  ["program", "stealth_launch", "Block"], ["account", "frame", "Block"], ["accounts", "cap_table", "Block"],
  ["event", "alpha_leak", "Block"], ["rule", "no_cap", "Block"], ["allowance", "pocket_money", "Block"],
  ["errors", "cope", "BareBlock"], ["unit", "ticker", "Alias"], ["price", "ticker", "Alias"],
  ["instruction", "lock_in", "Fn"], ["entry", "ape", "Fn"], ["internal", "few_understand", "Fn"],
  ["declare_id", "gm", "Macro"], ["transfer", "send_it", "Macro"], ["transfer_lamports", "full_send", "Macro"],
  ["mint", "printer_go_brrr", "Macro"], ["burn", "lp_burned", "Macro"], ["get", "per_my_last_email", "Macro"],
  ["set", "mark_to_market", "Macro"], ["add", "number_go_up", "Macro"], ["require", "trust_me_bro", "Macro"],
  ["forbid", "margin_call", "Macro"], ["not_before", "wen", "Macro"], ["not_after", "touch_grass", "Macro"],
  ["lamports", "bags", "Macro"], ["log", "probably_nothing", "Macro"], ["fail", "its_so_over", "Macro"],
  ["mints", "printer_go_brrr", "Attr"], ["owed", "iou", "Attr"], ["immutable", "on_god", "Attr"],
];
export const RUST_FORMS = ["if", "else", ">", "true", "false", "init", "close", "Result<()>", "Result<T>", "Ok(())",
  "pub const", "pub type", "\"why\"", "// moves money"];

const KEYS = [];
for (const [p, slang, place] of WORDS) {
  const key = slang + "@" + place;
  const k = KEYS.find(k => k.key === key);
  if (k) k.plain.push(p); else KEYS.push({ key, slang, place, plain: [p] });
}

/** mulberry32: a small seeded generator, so every run proposes the same candidates. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ALPHA = "abcdefghijklmnopqrstuvwxyz";
/** Invented words for one key: prefixes and initials of its slang and plain words, every single
 * letter, and a seeded sample of two- and three-letter words. */
function invent(k, random) {
  const out = new Set();
  for (const w of [k.slang, ...k.plain]) {
    for (let n = 1; n < Math.min(w.length, 7); n++) out.add(w.slice(0, n));
    const parts = w.split("_").filter(Boolean);
    if (parts.length > 1) out.add(parts.map(x => x[0]).join(""));
  }
  for (const c of ALPHA) out.add(c);
  for (let i = 0; i < 12; i++) {
    const len = 2 + Math.floor(random() * 2);
    out.add(Array.from({ length: len }, () => ALPHA[Math.floor(random() * 26)]).join(""));
  }
  for (const w of [k.slang, ...k.plain]) out.delete(w);
  return [...out].sort();
}

/** The corpus: 13 fixtures in the slang and the shipped examples, each with the slang verdict. */
export function corpus() {
  const view = codeView("n0");
  const programs = [
    ...CORPUS.map(t => ({ name: t.name, kind: "fixture", expect: null, slang: renderCode(t, view) })),
    ...NEGATIVES.map(n => ({ name: n.tree.name, kind: "fixture", expect: n.expect, slang: renderCode(n.tree, view) })),
    ...EXAMPLES.map(e => ({
      name: e, kind: "example", expect: null,
      slang: readFileSync(new URL(`examples/trenches/programs/${e}/src/lib.shi`, ROOT), "utf8"),
    })),
  ];
  for (const p of programs) {
    p.verdict = verdict(JSON.parse(transpile(p.slang, false)));
    if (p.expect ? p.verdict.ok || !p.verdict.codes.includes(p.expect) : !p.verdict.ok) {
      throw Error(p.name + ": the slang does not compile as the fixture says");
    }
  }
  return programs;
}

const codes = o => o.diags.filter(d => d.severity === "error").map(d => d.code ?? d.message).sort().join(",");
const verdict = o => (o.ok ? { ok: true, rust: o.rust } : { ok: false, codes: codes(o) });
const sameVerdict = (a, b) => a.ok === b.ok && (a.ok ? a.rust === b.rust : a.codes === b.codes);
const tokens = s => encode(s).length;

/** The table JSON `dialect::Table::parse` reads, from a choice for every key. */
export function tableOf(choice) {
  const words = [];
  for (const k of KEYS) {
    const w = choice.words[k.key];
    if (w && w !== k.slang) words.push([w, k.slang, k.place]);
  }
  const rust = RUST_FORMS.filter(r => choice.rust[r]);
  return { words, rust };
}
const json = t => JSON.stringify(t);
const invented = t => t.words.some(([w, slang, place]) => !KEYS.find(k => k.slang === slang && k.place === place).plain.includes(w));

const identsOf = s => new Set(s.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []);

/** Every program in a dialect, memoized. A program's rewrite, side check and compile depend only on
 * the table entries whose word or slang name occurs in its text, so those entries are the key. */
export class Judge {
  constructor(programs) {
    this.programs = programs.map((p, at) => ({ ...p, at, idents: identsOf(p.slang) }));
    this.memo = new Map();
  }
  key(p, table, extra) {
    // `term_sheet` is written with the word for `frame`
    const has = s => p.idents.has(s) || (s === "frame" && p.idents.has("term_sheet"));
    const words = table.words.filter(([w, s]) => p.idents.has(w) || has(s));
    return extra + "\0" + p.at + "\0" + JSON.stringify(words) + "\0" + table.rust.join("|");
  }
  cached(key, f) {
    if (!this.memo.has(key)) this.memo.set(key, f());
    return this.memo.get(key);
  }
  /** Side conditions (a) and the written sources with their tokens, or why the table fails (a). */
  write(table) {
    const tj = json(table);
    const own = JSON.parse(table_check(tj, ""));
    if (!own.ok) return { ok: false, why: own.error };
    const optIn = invented(table) ? OPT_IN : "";
    const sources = [], counts = [];
    for (const p of this.programs) {
      const r = this.cached(this.key(p, table, "w"), () => {
        const side = JSON.parse(table_check(tj, p.slang));
        if (!side.ok) return { ok: false, why: p.name + ": " + side.error };
        const out = JSON.parse(rewrite_with(p.slang, tj));
        if (!out.ok) return { ok: false, why: p.name + ": " + out.error };
        return { ok: true, source: out.source, tokens: tokens(out.source) };
      });
      if (!r.ok) return r;
      sources.push(optIn + r.source);
      counts.push(optIn ? tokens(optIn + r.source) : r.tokens);
    }
    return { ok: true, sources, counts, total: counts.reduce((a, b) => a + b, 0), optIn: !!optIn };
  }
  /** Condition (b): the compiler's verdict on every written program is its verdict on the slang. */
  verify(table, written) {
    const tj = json(table);
    return this.programs.every((p, i) => this.cached(this.key(p, table, "c"), () =>
      sameVerdict(verdict(JSON.parse(transpile_with(written.sources[i].slice(written.optIn ? OPT_IN.length : 0), tj, false))), p.verdict)));
  }
}

/** Write every program in the dialect, check (a) and (b), and count its tokens. */
export function evaluate(programs, table) {
  const judge = programs instanceof Judge ? programs : new Judge(programs);
  const w = judge.write(table);
  if (!w.ok) return { ok: false, stage: "side", why: w.why };
  if (!judge.verify(table, w)) return { ok: false, stage: "compiler" };
  return w;
}

/** Coordinate descent over every key, from the plain dialect. `allowInvented` adds invented words;
 * the search then scores without the opt-in line, which the caller adds back. Every candidate is
 * checked against (a) and scored; those that would beat the incumbent are compiled, best first,
 * and the first that passes (b) is kept. */
function descend(judge, allowInvented, random, stats) {
  const n = judge.programs.length;
  const choice = { words: {}, rust: {} };
  for (const k of KEYS) choice.words[k.key] = k.plain[0];
  for (const r of RUST_FORMS) choice.rust[r] = true;
  const untaxed = w => w.total - (w.optIn ? n * tokens(OPT_IN) : 0);
  const start = evaluate(judge, tableOf(choice));
  if (!start.ok) throw Error("the starting table is not accepted: " + start.why);
  let best = untaxed(start);
  let generations = 0;
  for (;;) {
    generations++;
    let changed = false;
    const order = [...KEYS.map(k => ["word", k]), ...RUST_FORMS.map(r => ["rust", r])];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (const [kind, k] of order) {
      const options = kind === "rust" ? [!choice.rust[k]]
        : [k.slang, ...k.plain, ...(allowInvented ? invent(k, random) : [])].filter(w => w !== choice.words[k.key]);
      const better = [];
      for (const o of options) {
        const next = kind === "rust" ? { ...choice, rust: { ...choice.rust, [k]: o } }
          : { ...choice, words: { ...choice.words, [k.key]: o } };
        const table = tableOf(next);
        const w = judge.write(table);
        stats.proposed++;
        if (!w.ok) { stats.rejectedSide++; continue; }
        const s = untaxed(w);
        if (s < best) better.push({ s, next, table, w, o: String(o) });
        else stats.notBetter++;
      }
      better.sort((a, b) => a.s - b.s || (a.o < b.o ? -1 : a.o > b.o ? 1 : 0));
      for (const c of better) {
        if (judge.verify(c.table, c.w)) {
          stats.accepted++;
          best = c.s;
          Object.assign(choice, c.next);
          changed = true;
          stats.notCompiled += better.length - better.indexOf(c) - 1;
          break;
        }
        stats.rejectedCompiler++;
      }
    }
    if (!changed || generations >= 10) break;
  }
  return { choice, generations };
}

/** Where a table writes something other than the plain dialect: `[plain, written]` pairs. */
export function fromPlain(table) {
  const out = [];
  for (const k of KEYS) {
    const w = table.words.find(([, s, p]) => s === k.slang && p === k.place)?.[0] ?? k.slang;
    if (!k.plain.includes(w)) out.push([k.plain.join("/"), w]);
  }
  const slang = { "Result<()>": "W", "Result<T>": "W<T>", "Ok(())": "were_so_back!()", "if": "bull", "else": "bear" };
  for (const f of RUST_FORMS) if (!table.rust.includes(f)) out.push([f, slang[f] ?? "slang"]);
  return out;
}

export function search() {
  const programs = corpus();
  const judge = new Judge(programs);
  const random = rng(SEED);
  const sum = (sources, f = () => true) => sources.reduce((n, s, i) => n + (f(programs[i]) ? tokens(s) : 0), 0);
  const slangSources = programs.map(p => p.slang);
  const plainSources = programs.map(p => {
    const r = JSON.parse(plain(p.slang));
    if (!r.ok) throw Error(p.name + ": " + r.error);
    return r.plain;
  });
  const runs = {};
  const stats = {};
  for (const [name, allow] of [["known", false], ["invented", true]]) {
    stats[name] = { proposed: 0, rejectedSide: 0, notBetter: 0, rejectedCompiler: 0, notCompiled: 0, accepted: 0 };
    const { choice, generations } = descend(judge, allow, random, stats[name]);
    const table = tableOf(choice);
    const e = evaluate(judge, table);
    if (!e.ok) throw Error(name + ": the final table is not accepted");
    runs[name] = { table, generations, tokens: e.total, optIn: e.optIn, sources: e.sources,
      tokensWithoutOptIn: e.total - (e.optIn ? programs.length * tokens(OPT_IN) : 0) };
  }
  const win = runs.invented.tokens < runs.known.tokens ? "invented" : "known";
  const w = runs[win];
  const accepted6 = p => p.kind === "fixture" && !p.expect;
  const fixtures = p => p.kind === "fixture";
  const row = sources => ({ all: sum(sources), fixtures: sum(sources, fixtures), acceptedFixtures: sum(sources, accepted6) });
  const slang = row(slangSources), plainT = row(plainSources), neuralese = row(w.sources);
  const pct = (a, b) => +(100 * (1 - a / b)).toFixed(2);
  return {
    seed: SEED, programs: programs.length, fixtures: programs.filter(fixtures).length,
    examples: programs.filter(p => p.kind === "example").length,
    keys: { words: KEYS.length, rustForms: RUST_FORMS.length },
    runs: Object.fromEntries(Object.entries(runs).map(([k, r]) => [k, {
      generations: r.generations, tokens: r.tokens, tokensWithoutOptIn: r.tokensWithoutOptIn, optIn: r.optIn,
      fromPlain: fromPlain(r.table),
      words: r.table.words.length, ...stats[k],
    }])),
    winner: win, table: w.table, optIn: w.optIn,
    tokens: { slang, plain: plainT, neuralese },
    savedVsSlang: pct(neuralese.all, slang.all), savedVsPlain: pct(neuralese.all, plainT.all),
    beatsPlain: neuralese.all < plainT.all,
  };
}

/** The table as `dialect::Table::json` writes it, so the committed file and the search agree byte for byte. */
export function tableJson(t) {
  const q = s => JSON.stringify(s);
  return `{\n  "words": [\n${t.words.map(([a, b, c]) => `    [${q(a)}, ${q(b)}, ${q(c)}]`).join(",\n")}\n  ],\n  "rust": [${t.rust.map(q).join(", ")}]\n}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = search();
  if (process.argv.includes("--write")) {
    if (!result.beatsPlain) throw Error("neuralese does not beat plain: nothing written");
    writeFileSync(new URL("src/neuralese.json", ROOT), tableJson(result.table));
  }
  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}
