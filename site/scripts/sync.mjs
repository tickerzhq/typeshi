// Pulls everything the site says about typeshi out of the repo itself, so the
// site can't drift from the compiler: the examples, the banned moves, the fixed
// error codes, the keyword table, the editor's keyword lists, and the real
// compiler output for every example (run through the same wasm the page loads).
//
// Writes src/generated/content.json. That file is committed, so a deploy of
// just this folder still works; when the repo is around, it is rebuilt.

import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { octoberProof } from "./recount-proof.mjs";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(site, "..");
const out = join(site, "src/generated/content.json");

if (!existsSync(join(repo, "src/transpile.rs"))) {
  if (existsSync(out)) {
    console.log("sync: repo not found next to the site, keeping the committed content.json");
    process.exit(0);
  }
  console.error("sync: no repo and no committed content.json");
  process.exit(1);
}

const read = (p) => readFileSync(join(repo, p), "utf8");
const october = octoberProof();
writeFileSync(join(site, "public/recount/october.lean"), october);
// The Lean check on record for the October proof (replays/checks.json, written by scripts/lean-check.sh), shown
// beside the file only while it is the file Lean checked.
{
  const record = JSON.parse(read("replays/checks.json"));
  const entry = record.checked.find((c) => c.path === "site/public/recount/october.lean");
  const sha = createHash("sha256").update(october).digest("hex");
  const seal = { lean: entry?.sha256 === sha ? record.lean : null, sha256: october.split("\n")[1].slice("-- sha256 ".length) };
  writeFileSync(join(site, "src/generated/seal.json"), JSON.stringify(seal, null, 2) + "\n");
}
for (const name of ["jobs", "unemp", "cpi", "corecpi"]) {
  copyFileSync(join(repo, "rules", name, "count.ts"), join(site, "src/generated/recount", name + ".count.ts"));
}

// The compiler, exactly as the browser loads it.
const wasm = await import(join(site, "src/wasm/typeshi_wasm.js"));
wasm.initSync({ module: readFileSync(join(site, "public/typeshi.wasm")) });
const compile = (src) => JSON.parse(wasm.transpile(src, false));

// --- constants from src/transpile.rs -------------------------------------------
const transpileRs = read("src/transpile.rs");
const pairs = (name) => {
  const m = transpileRs.match(new RegExp(`pub const ${name}: \\[\\(&str, &str\\); \\d+\\] = \\[([\\s\\S]*?)\\];`));
  if (!m) throw new Error(`sync: ${name} not found in src/transpile.rs`);
  return [...m[1].matchAll(/\("([^"]+)",\s*"((?:[^"\\]|\\.)*)"\)/g)].map((x) => [x[1], x[2].replace(/\\'/g, "'")]);
};
const banned = pairs("BANNED");
const fixedErrors = pairs("FIXED_ERRORS");

// --- the starter program from src/scaffold.rs --------------------------------
const scaffold = read("src/scaffold.rs");
const starterRaw = scaffold.match(/const LIB_SHI: &str = r#"([\s\S]*?)"#;/)?.[1];
if (!starterRaw) throw new Error("sync: LIB_SHI not found in src/scaffold.rs");
const starter = starterRaw
  .replaceAll("__NAME__", "gm_counter")
  .replaceAll("__ID__", "7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");

// --- examples --------------------------------------------------------------------
const examples = [
  { id: "gm_counter", title: "gm counter", blurb: "what `typeshi new` gives you. counts gms, farms aura.", source: starter },
  { id: "print_feed", title: "print feed", blurb: "an append-only feed. prints are forever.", file: "examples/trenches/programs/print_feed/src/lib.shi" },
  { id: "vault", title: "vault", blurb: "a USDC vault with a fee. every instruction's money adds up (SHI006).", file: "examples/trenches/programs/vault/src/lib.shi" },
  { id: "lend", title: "lend", blurb: "borrow USDC against SOL: a price, a health check and debts, every conversion checked (SHI007).", file: "examples/trenches/programs/lend/src/lib.shi" },
  { id: "degen_desk", title: "degen desk", blurb: "every keyword in one program. a toy. do not run a desk on it.", file: "examples/trenches/programs/degen_desk/src/lib.shi" },
  { id: "open_vault", title: "open vault", blurb: "anyone can drain it. typeshi refuses (SHI001).", file: "tests/fixtures/open_vault.shi" },
  { id: "mixed_units", title: "mixed units", blurb: "1 SOL credits 1,000 USDC. typeshi refuses (SHI002).", file: "tests/fixtures/mixed_units.shi" },
  { id: "rug", title: "rug", blurb: "a banned move. it does not compile.", file: "tests/fixtures/rug.shi" },
  { id: "edit_a_print", title: "edit a print", blurb: "#[on_god] means immutable. nobody can edit it.", file: "tests/fixtures/edit_a_print.shi" },
  { id: "no_disclaimer", title: "no disclaimer", blurb: "moves money without saying `// not financial advice`.", file: "tests/fixtures/no_disclaimer.shi" },
  { id: "friday", title: "friday deploy", blurb: "two banned moves at once.", file: "tests/fixtures/friday.shi" },
  { id: "warnings", title: "trust the dev", blurb: "compiles, with a warning. that's the feature.", file: "tests/fixtures/warnings.shi" },
].map((e) => {
  const source = e.source ?? read(e.file);
  const result = compile(source);
  return {
    id: e.id,
    title: e.title,
    blurb: e.blurb,
    path: e.file ?? "src/scaffold.rs (typeshi new)",
    source,
    ok: result.ok,
    rustLines: result.ok ? result.rust.split("\n").length : 0,
    diags: result.diags.map((d) => ({ severity: d.severity, message: d.message, label: d.label, rendered: d.rendered })),
  };
});

// The committed .rs must equal what the browser produces, or the claim on the page is false.
for (const [id, rs] of [
  ["print_feed", "examples/trenches/programs/print_feed/src/lib.rs"],
  ["degen_desk", "examples/trenches/programs/degen_desk/src/lib.rs"],
  ["vault", "examples/trenches/programs/vault/src/lib.rs"],
  ["lend", "examples/trenches/programs/lend/src/lib.rs"],
]) {
  const ex = examples.find((e) => e.id === id);
  const live = compile(ex.source).rust.trim();
  if (live !== read(rs).trim()) {
    throw new Error(`sync: the wasm build's output for ${id} differs from ${rs}. rebuild the wasm (npm run wasm) or regenerate the example.`);
  }
}

// --- the phrasebook on the home -----------------------------------------------------
// Lines of the starter program next to the lines the compiler writes for them. Each must be a whole
// line of gm_counter and a whole line of its lib.rs, or the build fails: the home never shows Rust
// the compiler didn't write.
const starterRust = compile(starter).rust;
const wholeLines = (text) => text.split("\n").map((l) => l.trim());
const phrasebook = [
  ["frame Counter {", "pub struct Counter {"],
  ["anon,", "pub anon: Signer<'info>,"],
  [`probably_nothing!("gm. we're live.");`, `msg!("gm. we're live.");`],
  ["were_so_back!()", "Ok(())"],
];
// The README header's roast: brand/preview.txt, which tests/brand.rs keeps equal to what `typeshi check` prints.
const preview = read("brand/preview.txt").trimEnd().split("\n");
if (!compile(read("tests/fixtures/rug.shi")).diags.some((d) => d.rendered.split("\n")[0] === preview[0]))
  throw new Error("sync: brand/preview.txt no longer starts with what the wasm says about tests/fixtures/rug.shi. run npm run wasm");
// The keywords page's share card shows other words of the same program the same way.
const keywordPairs = [
  ["stealth_launch gm_counter {", "pub mod gm_counter {"],
  ["cap_table Gm {", "pub struct Gm<'info> {"],
  ["lock_in fn gm(ctx) -> W {", "pub fn gm(ctx: Context<Gm>) -> Result<()> {"],
];
for (const [shi, rs] of [...phrasebook, ...keywordPairs]) {
  if (!wholeLines(starter).includes(shi)) throw new Error(`sync: phrasebook: "${shi}" is not a line of the starter program`);
  if (!wholeLines(starterRust).includes(rs)) throw new Error(`sync: phrasebook: the compiler no longer writes "${rs}" for the starter`);
}

// --- the keyword table from README.md ---------------------------------------------
const readme = read("README.md");
const kwSection = readme.split("## Keywords")[1]?.split("\n## ")[0];
if (!kwSection) throw new Error("sync: '## Keywords' not found in README.md");
const keywords = kwSection
  .split("\n")
  .filter((l) => l.startsWith("| ") && !l.startsWith("| typeshi") && !l.startsWith("|---"))
  .map((l) => {
    // Split on pipes that aren't inside backticks.
    const cells = [];
    let cur = "";
    let tick = false;
    for (const ch of l.slice(1, l.lastIndexOf("|"))) {
      if (ch === "`") tick = !tick;
      if (ch === "|" && !tick) {
        cells.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    cells.push(cur.trim());
    return { shi: cells[0], rust: cells[1] };
  });
const between = (start, end) => {
  const s = readme.indexOf(start);
  const e = readme.indexOf(end, s);
  return readme.slice(s, e).trim();
};
const confessions = between("Confessions do exactly", "\n\nBanned moves");
const cope = between("Every program gets `enum Cope`", "\n\nThe full tour");

// --- editor keyword lists from the VS Code grammar --------------------------------
const grammar = JSON.parse(read("editors/vscode/syntaxes/typeshi.tmLanguage.json"));
const words = (scope) => {
  for (const group of Object.values(grammar.repository)) {
    for (const p of group.patterns ?? [group]) {
      if (p.name === scope && p.match) {
        const m = p.match.match(/\(([^()]+)\)/);
        if (m) return m[1].split("|");
      }
    }
  }
  throw new Error(`sync: scope ${scope} not found in the grammar`);
};
const editor = {
  banned: words("invalid.illegal.banned-move.typeshi"),
  confessions: words("support.function.macro.confession.typeshi"),
  macros: words("support.function.macro.typeshi"),
  attributes: [...words("keyword.other.attribute.typeshi"), ...words("keyword.other.constraint.typeshi")],
  accounts: words("variable.language.typeshi"),
  control: ["bull", "bear", "mogs", "cuz", "cope", "stealth_launch", "pocket_money", "frame", "term_sheet", "cap_table", "alpha_leak", "type_shi", "deadass", "ticker", "lock_in", "ape", "few_understand"],
  values: ["diamond_hands", "paper_hands", "W", "ebitda", "L", "wen_moon"],
  // The plain dialect's words, where each counts and the slang it stands for, from the compiler's own table.
  dialect: [...read("src/dialect.rs").matchAll(/\("([a-z_]+)", "([a-z_]+)", Place::([A-Za-z]+)\)/g)].map(([, plain, slang, place]) => [
    plain,
    slang,
    place,
  ]),
};
if (editor.dialect.length !== Number(read("src/dialect.rs").match(/pub const WORDS: \[(?:\(&str, &str, Place\)|Word<'static>); (\d+)\]/)?.[1])) {
  throw new Error("sync: the plain dialect's WORDS in src/dialect.rs didn't parse");
}
// The grammar and the compiler must agree on what's banned.
const bannedNames = banned.map(([n]) => n).sort().join(",");
if (editor.banned.slice().sort().join(",") !== bannedNames) {
  throw new Error(`sync: grammar banned moves (${editor.banned}) differ from BANNED (${bannedNames})`);
}

// --- what the CLI says, from src/banter.rs --------------------------------------
const banterRs = read("src/banter.rs");
const strList = (name) => {
  const m = banterRs.match(new RegExp(`pub const ${name}: \\[&str; \\d+\\] = \\[([\\s\\S]*?)\\];`));
  if (!m) throw new Error(`sync: ${name} not found in src/banter.rs`);
  return [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1].replace(/\\'/g, "'"));
};
const escalation = strList("ESCALATION");
const fud = strList("FUD");

// --- the tour, from site/tour/NN-slug/{lesson.md,start.shi,solution.shi} ----------
// lesson.md starts with "key: value" lines (title, check: ok|error, rust: <text>, error: <text>), then ---, then the body.
// Every lesson must start out failing its check and its solution must pass, through the real compiler.
// lesson.md keys: chapter, title, check: ok|error|warning, rust: <text> (repeatable), error: <text>, warning: <text>.
const { readdirSync } = await import("node:fs");

/**
 * The one line of real compiler output that shows a lesson's goal, for its share card: the line of
 * lib.rs the solution makes that holds the lesson's first `rust:` text, or the first line of the error
 * or warning it is about.
 */
function proof(dir, result, check) {
  if (check.kind === "ok") {
    const lines = result.rust.split("\n");
    const at = lines.findIndex((l) => l.includes(check.rust[0] ?? "\0"));
    if (at < 0) throw new Error(`sync: tour/${dir}: no line of the solution's lib.rs holds "${check.rust[0]}"`);
    return { kind: "ok", line: at + 1, text: lines[at].trim() };
  }
  const want = check[check.kind];
  const d = result.diags.find((x) => x.severity === check.kind && `${x.message} ${x.label}`.includes(want));
  if (!d) throw new Error(`sync: tour/${dir}: the solution's ${check.kind} doesn't say "${want}"`);
  return { kind: check.kind, line: null, text: d.rendered.split("\n")[0] };
}
const { passes } = await import(join(site, "src/lib/check.mjs"));
const tourDir = join(site, "tour");
const tour = readdirSync(tourDir)
  .filter((d) => /^\d\d-/.test(d))
  .sort()
  .map((dir, i) => {
    const raw = readFileSync(join(tourDir, dir, "lesson.md"), "utf8");
    const [head, ...rest] = raw.split("\n---\n");
    const meta = { rust: [] };
    for (const line of head.split("\n")) {
      const m = line.match(/^(\w+):\s*(.*)$/);
      if (!m) continue;
      if (m[1] === "rust") meta.rust.push(m[2]);
      else meta[m[1]] = m[2];
    }
    if (!meta.title || !meta.chapter || !["ok", "error", "warning"].includes(meta.check)) {
      throw new Error(`sync: tour/${dir}/lesson.md needs chapter, title and check: ok|error|warning`);
    }
    if (meta.check !== "ok" && !meta[meta.check]) throw new Error(`sync: tour/${dir} checks for a ${meta.check} but names none`);
    const check = { kind: meta.check, rust: meta.rust, error: meta.error ?? null, warning: meta.warning ?? null };
    const start = readFileSync(join(tourDir, dir, "start.shi"), "utf8");
    const solution = readFileSync(join(tourDir, dir, "solution.shi"), "utf8");
    if (passes(compile(start), check)) throw new Error(`sync: tour/${dir} already passes before you do anything`);
    if (!passes(compile(solution), check)) throw new Error(`sync: tour/${dir}'s solution doesn't pass its own check`);
    const startResult = compile(start);
    return {
      n: i + 1,
      slug: dir.slice(3),
      chapter: meta.chapter,
      title: meta.title,
      body: rest.join("\n---\n").trim(),
      start,
      solution,
      check,
      startCompiles: startResult.ok,
      proof: proof(dir, compile(solution), check),
    };
  });

// --- cross-links -----------------------------------------------------------------------
// Each banned move gets a ready-to-run program (as a /play#code= link), proven to be refused.
// Each keyword row links to the first lesson that uses its word.
const deflate = async (text) => {
  const body = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return Buffer.from(await new Response(body).arrayBuffer()).toString("base64url");
};
const rugFixture = read("tests/fixtures/rug.shi");
const bannedTry = {};
for (const [name] of banned) {
  const src = rugFixture.replace("rug!(pool);", `${name}!(pool);`);
  const r = compile(src);
  if (r.ok || !r.diags.some((d) => d.message.length && d.label.includes(`\`${name}!\` is a banned move`))) {
    throw new Error(`sync: the try-it program for ${name}! isn't refused as a banned move`);
  }
  bannedTry[name] = await deflate(src);
}
const firstWord = (cell) => (cell.match(/`([^`]+)`/)?.[1] ?? "").match(/^#?\[?[A-Za-z_]+!?/)?.[0] ?? "";
for (const row of keywords) {
  const word = firstWord(row.shi).replace(/^#\[/, "");
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^A-Za-z0-9_])${esc}(?![A-Za-z0-9_])`);
  const lesson = word.length > 1 && tour.find((l) => re.test(l.start) || re.test(l.solution));
  row.lesson = lesson ? lesson.slug : null;
}

// --- the exploit benchmark, from docs/exploits/*.shi ------------------------------------
// Each file is a real incident rewritten in typeshi, its header the facts and the source. The build
// fails if the compiler in public/typeshi.wasm accepts one, or refuses it with a different check.
const checkTitles = Object.fromEntries(
  readdirSync(join(repo, "docs/checks"))
    .filter((f) => /^SHI\d{3}\.md$/.test(f))
    .map((f) => {
      const m = read(`docs/checks/${f}`).match(/^# (SHI\d{3}): (.+)$/m);
      if (!m) throw new Error(`sync: docs/checks/${f} has no "# SHI00x: title" line`);
      return [m[1], m[2]];
    }),
);
const exploits = readdirSync(join(repo, "docs/exploits"))
  .filter((f) => f.endsWith(".shi"))
  .map((f) => {
    const src = read(`docs/exploits/${f}`);
    const h = Object.fromEntries(
      src
        .split("\n")
        .filter((l) => l.startsWith("// ") && l.includes(": "))
        .map((l) => [l.slice(3, l.indexOf(": ")), l.slice(l.indexOf(": ") + 2)]),
    );
    for (const k of ["exploit", "date", "lost", "check", "source", "what"]) {
      if (!h[k]) throw new Error(`sync: docs/exploits/${f} has no "// ${k}:" line`);
    }
    const r = compile(src);
    const hit = r.diags.find((d) => d.severity === "error" && d.code === h.check);
    if (r.ok || !hit) throw new Error(`sync: docs/exploits/${f} is not refused with ${h.check} by the wasm build. run npm run wasm`);
    if (!checkTitles[h.check]) throw new Error(`sync: docs/exploits/${f} names ${h.check}, which has no page`);
    const note = h.exploit.match(/\((.+)\)$/)?.[1] ?? null;
    return {
      id: f.replace(/\.shi$/, ""),
      name: h.exploit.replace(/\s*\(.+\)$/, ""),
      note,
      date: h.date,
      lost: h.lost,
      check: h.check,
      checkTitle: checkTitles[h.check],
      source: h.source,
      what: h.what,
      program: src.split("\n").filter((l) => !l.startsWith("// ") || !l.includes(": ")).join("\n").trim(),
      rendered: hit.rendered.trimEnd(),
    };
  })
  .map((e) => {
    // "$52.8M", "about $230K borrowed ...", "1,027 SOL cashed out": the first amount is the loss
    const usd = e.lost.match(/\$([\d.,]+)([MK])/);
    const usdM = usd ? Number(usd[1].replaceAll(",", "")) / (usd[2] === "K" ? 1000 : 1) : 0;
    const amount = usd ? usd[0] : (e.lost.match(/[\d,]+ SOL/)?.[0] ?? e.lost);
    return { ...e, usdM, amount };
  })
  // Biggest loss first; one counted in SOL alone goes last.
  .sort((a, b) => b.usdM - a.usdM || b.date.localeCompare(a.date));
for (const e of exploits) e.tryCode = await deflate(read(`docs/exploits/${e.id}.shi`));
// The total on the page is added up from the headers: every "$12.3M" and every "1,027 SOL".
const usdM = exploits.reduce((t, e) => t + e.usdM, 0);
const sol = exploits.reduce((t, e) => t + Number(e.lost.match(/([\d,]+) SOL/)?.[1].replaceAll(",", "") ?? 0), 0);
const exploitTotal = { usdM: Math.floor(usdM), sol, checks: [...new Set(exploits.map((e) => e.check))].sort() };

const cargoToml = read("Cargo.toml");
const version = cargoToml.match(/^version = "([^"]+)"/m)[1];

// --- what /built says the compiler is made of, from Cargo.toml and the lockfiles ----------------
const locked = (file, name) => {
  const v = read(file).match(new RegExp(`\\nname = "${name}"\\nversion = "([^"]+)"`))?.[1];
  if (!v) throw new Error(`sync: ${name} not found in ${file}`);
  return v;
};
const stack = {
  edition: cargoToml.match(/^edition = "([^"]+)"/m)[1],
  msrv: cargoToml.match(/^rust-version = "([^"]+)"/m)[1],
  crates: {
    "proc-macro2": locked("Cargo.lock", "proc-macro2"),
    syn: locked("Cargo.lock", "syn"),
    prettyplease: locked("Cargo.lock", "prettyplease"),
    "wasm-bindgen": locked("site/wasm/Cargo.lock", "wasm-bindgen"),
  },
};

// --- ROADMAP.md, as sections of bullets ------------------------------------------------------------
// `## heading (target)` and `## heading (projection)` carry their label; the page shows it, so nothing past
// a year can read as a promise. One source: the file in the repo root.
const roadmap = (() => {
  const text = read("ROADMAP.md");
  const intro = [];
  const sections = [];
  let cur = null;
  for (const line of text.split("\n").slice(1)) {
    const h = line.match(/^## (.+?)(?: \((target[^)]*|projection)\))?$/);
    if (h) {
      cur = { title: h[1], label: h[2] ? h[2].split(",")[0] : "", note: h[2] && h[2].includes(",") ? h[2].split(",").slice(1).join(",").trim() : "", paragraphs: [], items: [] };
      sections.push(cur);
    } else if (line.startsWith("- ") && cur) cur.items.push(line.slice(2).trim());
    else if (line.trim()) (cur ? cur.paragraphs : intro).push(line.trim());
  }
  for (const section of sections) if (/[\u2013\u2014!]/.test(JSON.stringify(section))) throw new Error(`sync: ROADMAP.md "${section.title}" has a dash or an exclamation mark`);
  return { intro, sections };
})();

// Publish the checked examples independently of the homepage demo. A site-only build uses the committed copy.
const examplesForAgents = readdirSync(join(repo, "rules")).filter(name => name.endsWith(".shi")).sort().map(name => {
  const file = "rules/" + name;
  const dir = file.slice(0, -4);
  const compiled = JSON.parse(wasm.rule(read(file), file));
  const json = read(dir + "/rule.json").trimEnd();
  const spec = JSON.parse(json);
  if (!compiled.ok || compiled.ticker !== spec.ticker || compiled.hash !== createHash("sha256").update(json).digest("hex")) {
    throw new Error(`sync: ${file} and its compiled rule disagree`);
  }
  const counter = read(dir + "/count.ts");
  for (const [key, hash] of [["RULE_HASH", compiled.hash], ["CODE_HASH", compiled.code_hash]]) {
    if (!counter.includes(`export const ${key} = "${hash}";`)) throw new Error(`sync: stale ${key} in ${dir}/count.ts`);
  }
  // A rule over a Tickerz Terminal reading ($HOURS70) is a measure, not an index: it has no index build page.
  const index = !spec.query.file?.startsWith("https://tickerz.com/");
  return { ticker: spec.ticker, file, hash: compiled.hash, cadence: spec.cadence, counts: spec.counts,
    series: spec.query.series ?? null, release: spec.query.release ?? null, index, aggregation: spec.aggregation };
});

// The rules with a vintage too, so a browser compiler from before `vintage` or SHI010 fails the build.
for (const name of readdirSync(join(repo, "examples/vintage")).filter((n) => n.endsWith(".shi")).sort()) {
  const file = "examples/vintage/" + name;
  const src = read(file);
  const compiled = JSON.parse(wasm.rule(src, file));
  const json = read(file.slice(0, -4) + "/rule.json").trimEnd();
  if (!compiled.ok || compiled.hash !== createHash("sha256").update(json).digest("hex"))
    throw new Error(`sync: ${file} and its compiled rule disagree. run npm run wasm`);
  const unstated = src.split("\n").filter((l) => !/^\s*vintage /.test(l)).join("\n").replace(/, as (first published|it stood on [0-9-]+)\./, ".");
  if (!compile(unstated).diags.some((d) => d.rendered.includes("SHI010")))
    throw new Error(`sync: the wasm lets ${file} settle a market without saying which version of the number. run npm run wasm`);
}

// --- the rule on the home, from rules/layoffs.shi through the wasm -----------------------------------
// The live $LAYOFFS rule: its hash as the browser's compiler computes it, the drift error the compiler gives
// when its words and its code disagree, and the lines of each generated copy that carry the same fact.
const rule = (() => {
  const file = "rules/layoffs.shi";
  const src = read(file);
  const ok = JSON.parse(wasm.rule(src, file));
  if (!ok.ok) throw new Error(`sync: ${file} no longer holds under the wasm build. run npm run wasm`);
  const record = read("rules/layoffs/RULE.md");
  if (!record.includes(ok.hash) || !record.includes(ok.code_hash)) throw new Error("sync: rules/layoffs/RULE.md is stale against the wasm build. regenerate it (docs/rules.md)");
  const SAID = "The week ends Saturday.";
  const DRIFT = "The week ends Friday.";
  const drifted = src.replace(SAID, DRIFT);
  const bad = JSON.parse(wasm.rule(drifted, "layoffs.shi"));
  const d = bad.diags[0];
  if (bad.ok || !d || d.code !== "SHI009") throw new Error("sync: the drifted rule is not refused with SHI009 by the wasm build");
  const rendered = d.rendered.split("\n");
  const at = rendered.find((l) => l.trim().startsWith("-->"));
  const help = rendered.find((l) => l.trim().startsWith("= help:"));
  // Source lines by what they say, numbered as in the file. A long string shows its two ends.
  const lines = src.split("\n");
  const pick = (text, start) => {
    const i = lines.findIndex((l, j) => j >= (start ?? 0) && l.trim().startsWith(text));
    if (i < 0) throw new Error(`sync: no line starting "${text}" in ${file}`);
    return { n: i + 1, text: lines[i] };
  };
  const elide = (l, keep) => {
    const m = l.text.match(/^(\s*\w+ ")(.*)(";)$/);
    return m ? { ...l, text: `${m[1]}${m[2].split(" ").slice(0, 4).join(" ")} … ${keep}${m[3]}` } : l;
  };
  const readAt = pick("read csv").n - 1;
  const block = [pick("read csv"), pick("one_row_per", readAt), pick("period", readAt), pick("value", readAt), pick("}", readAt), pick("sum over")];
  const counts = pick("counts");
  if (!counts.text.includes(SAID)) throw new Error(`sync: ${file}'s counts line no longer ends "${SAID}"`);
  const head = [pick("no_cap"), pick("version")];
  const hero = [...head, { ...elide(counts, DRIFT), hit: DRIFT }, ...block];
  // The generated copies, each line checked to be in its file.
  const line = (f, text) => {
    if (!read(f).split("\n").some((l) => l.trim() === text || l.trim().endsWith(text))) throw new Error(`sync: ${f} has no line "${text}"`);
    return text;
  };
  const copies = [
    { tag: "RULE", file: "rules/layoffs/RULE.md", text: line("rules/layoffs/RULE.md", "summed across 53 jurisdictions. The week ends Saturday. No rounding.").replace(/^/, "… "), link: true },
    { tag: "TS", file: "rules/layoffs/count.ts", text: line("rules/layoffs/count.ts", "const ENDS_ON = 6;"), link: true },
    { tag: "TS", file: "rules/layoffs/count.ts", text: line("rules/layoffs/count.ts", "const ALL_IN = 53;") },
    { tag: "RS", file: "examples/trenches/programs/layoffs_settle/src/lib.rs", text: line("examples/trenches/programs/layoffs_settle/src/lib.rs", "require!(d[20..52] == RULE_HASH, SettleError::RuleChanged);") },
  ];
  return {
    file, src, ticker: ok.ticker, hash: ok.hash, codeHash: ok.code_hash,
    drift: { lines: hero, said: SAID, drift: DRIFT, message: `error[${d.code}]: ${d.message}`, at: at.trim(), help: help.trim() },
    source: block.map((l) => ({ ...l, link: l.text.trim().startsWith("period") })),
    copies,
  };
})();

// Recount the archived Labor Department rows against Tickerz's final report, offline.
const layoffsReport = await (async () => {
  const { report, hash } = JSON.parse(read("site/fixtures/tickerz/layoffs-report.json"));
  const { ticker, period, value } = report;
  const url = `https://tickerz.com/api/v1/indices/${ticker}/report?period=${period}`;
  if (ticker !== rule.ticker || period !== "2026-11-28" || report.status !== "final" || report.unit !== "claims" || report.decimals !== 0)
    throw new Error("sync: expected the final $LAYOFFS report for 2026-11-28");
  // The report hash covers the canonical report body, with object keys sorted recursively.
  const canonical = JSON.stringify(report, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((key) => [key, v[key]])) : v);
  if (createHash("sha256").update(canonical).digest("hex") !== hash)
    throw new Error(`sync: report hash mismatch for ${url}`);
  // Earlier Node 22 releases need the TypeScript loader already installed with Tailwind.
  const counter = join(repo, "rules/layoffs/count.ts");
  const { count, RULE_HASH, CODE_HASH } = process.features.typescript
    ? await import(counter)
    : await (await import("jiti")).createJiti(import.meta.url).import(counter);
  if (report.rule.hash !== rule.hash || RULE_HASH !== rule.hash || CODE_HASH !== rule.codeHash)
    throw new Error("sync: the $LAYOFFS report, counter and compiled rule disagree");
  const rows = read("tests/fixtures/rules/ar539-from-2026-08-01.csv");
  const weeks = count(rows, { since: period, today: report.published_at.slice(0, 10) });
  if (!weeks.has(period) || String(weeks.get(period)) !== value)
    throw new Error(`sync: the archived $LAYOFFS rows do not reproduce ${url}`);
  return { value, period, url, hash };
})();

// The same allowance with and without a transfer cap, checked by the browser compiler.
const allowance = (() => {
  const src = read("docs/checks/SHI008.md").match(/^```shi,pass\n([\s\S]+?)\n```/m)?.[1];
  if (!src || !compile(src).ok) throw new Error("sync: the SHI008 allowance must compile");
  const cap = src.split("\n").find((line) => line.trimStart().startsWith("cap "));
  if (!cap) throw new Error("sync: expected a spending cap in the SHI008 example");
  const error = compile(src.replace(cap, "")).diags.find((d) => d.code === "SHI008");
  if (!error) throw new Error("sync: removing the cap must trigger SHI008");
  return { src, cap: cap.trim(), error: error.rendered.split("\n")[0] };
})();

// Show the homepage example in three views, using the benchmark's own renderers and parsers. The code view is
// real typeshi: it must pass the same wasm compiler the playground loads.
const treeModule = join(repo, "bench/evolve/tree.mjs");
const { BASE, DEMO, renderAny, parseAny, same } = await import(treeModule);
const { lossless } = await import(join(repo, "bench/evolve/evolve.mjs"));
const { wasmCheck } = await import(join(site, "experiments/compiler.mjs"));
const views = {
  english: renderAny(DEMO, BASE.english),
  code: renderAny(DEMO, BASE.code),
  machine: renderAny(DEMO, BASE.machine),
};
for (const [name, text] of Object.entries(views)) {
  if (!same(parseAny(text, BASE[name]), DEMO)) throw new Error(`sync: the ${name} view changed the vault program`);
}
{
  const r = wasmCheck(views.code);
  if (!r.ok) throw new Error(`sync: typeshi check refuses the homepage vault: ${r.out}`);
}

// Code mutations recorded in the dry generations. A grammar reaches the homepage only through the gate: it
// reads every benchmark program back to the same tree, and the compiler passes every sound program and
// refuses every broken one with the expected code. No model ran, so these are examples, not winners.
const gated = (v) => lossless(v, wasmCheck).ok;
const syntaxTrials = [["code/g1", 1], ["code/g10", 2], ["code/g12", 2]].map(([id, gen]) => {
  const log = JSON.parse(read(`bench/generations/gen-00${gen}.json`));
  const trial = log.views.code.candidates.find((candidate) => candidate.id === id);
  if (!trial?.roundTrip || trial.template.id !== id || !gated(trial.template))
    throw new Error(`sync: syntax trial ${id} does not pass the gate`);
  return trial.template;
});
// Only feature the independently scored pilot grammar if it clears the frozen comparison and the gate.
// This affects the website demo. It cannot change the compiler or the benchmark baseline.
const plan = JSON.parse(read("site/experiments/syntax/plan.json"));
const pilot = JSON.parse(read("site/src/app/scoreboard/pilot.json"));
const { A: baseline, B: candidate } = pilot.outputs;
if (pilot.pilotPass && candidate.gate.ok && candidate.correct >= baseline.correct &&
    candidate.correct * baseline.tokens > baseline.correct * candidate.tokens) {
  if (candidate.view !== plan.views.B.id || !gated(plan.views.B))
    throw new Error("sync: pilot grammar and score disagree");
  syntaxTrials.unshift(plan.views.B);
}

mkdirSync(dirname(out), { recursive: true });
writeFileSync(join(dirname(out), "rules.json"), JSON.stringify(examplesForAgents, null, 2) + "\n");
// Ship the exact benchmark parsers to the editor, including on site-only deployments.
copyFileSync(treeModule, join(dirname(out), "tree.mjs"));
writeFileSync(
  out,
  JSON.stringify({ version, stack, roadmap, banned, bannedTry, fixedErrors, escalation, fud, examples, phrasebook, keywordPairs, keywords, confessions, cope, editor, tour, exploits, exploitTotal, checkTitles, rule, layoffsReport, allowance, views, syntaxTrials, preview }, null, 1) + "\n",
);
// --- the compiler's URL, content-addressed ------------------------------------------------------
// A new build is a new URL, so browsers can keep the compiler forever and a deploy never runs an old
// one (next.config.ts sets the headers). The worker and the main-thread fallback both load it.
const wasmHash = createHash("sha256").update(readFileSync(join(site, "public/typeshi.wasm"))).digest("hex").slice(0, 16);
writeFileSync(
  join(site, "src/generated/wasm.ts"),
  `// @generated by scripts/sync.mjs from public/typeshi.wasm. do not edit.\nexport const WASM_URL = "/typeshi.wasm?v=${wasmHash}";\n`,
);

console.log(`sync: ${tour.length} tour lessons, ${examples.length} examples, ${exploits.length} exploits (about $${exploitTotal.usdM}M), ${banned.length} banned moves, ${keywords.length} keyword rows, v${version}`);
