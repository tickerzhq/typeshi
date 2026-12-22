// One canonical money tree, and three views of it: code (real typeshi), English and machine (JSON).
//
// The tree holds what typeshi checks and nothing else:
//   units        tickers: { name, decimals, price: null | [quote, base] }      ticker USDC = 6; ticker SOL_USDC = 8 USDC / SOL;
//   owners       each fn's accounts: { name, frame, write, tie: "has_one" | "public" | null }, and its signer
//   conservation steps: in / out (send_it!), add / sub / set on a field, within (a priced cover check), and
//                mints (#[printer_go_brrr]); frames mark money owed with iou (#[iou])
//
// Tree shape:
//   { name, tickers: [...], frames: [{ name, fields: [[n, type]], iou: [n] }],
//     fns: [{ name, params: [[n, type]], signer, mints, accounts: [...], steps: [{ op, target, arg } | { op: "within", arg, target, price, shift }] }] }
//
// A view ships only if parse(render(t)) equals t for every tree in the corpus. The code view must also pass
// `typeshi check` on every good tree and be refused, with the expected code, on every bad one (see check.mjs).

export const PROGRAM_ID = "7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj";

/** Deep equality that ignores object key order. */
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));

const pascal = (s) => s.split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join("");
const movesMoney = (fn) => fn.steps.some((s) => s.op === "in" || s.op === "out");
export const STEP_OPS = ["in", "out", "add", "sub", "set", "within"];

// ---------------------------------------------------------------------------------------------------------
// Code view: real typeshi. A view picks surface keywords the compiler accepts and a layout; nothing else.

export const CODE_CHOICES = {
  kw: { frame: ["frame", "term_sheet"], ret: ["W", "ebitda"], add: ["number_go_up", "aura_farm"] },
  lay: { indent: [4, 2], inlineFields: [false, true], blank: [true, false], signerFirst: [false, true], cuz: [false, true] },
};
export const codeView = (id, kw = {}, lay = {}) => ({
  id, kind: "code",
  kw: { frame: "frame", ret: "W", add: "number_go_up", ...kw },
  lay: { indent: 4, inlineFields: false, blank: true, signerFirst: false, cuz: false, ...lay },
});

/**
 * The accounts every money move needs, one [attribute, declaration] each. The tree does not hold them, because they
 * never vary: the vault's token account belongs to the vault, and the vault is this program's signer. parseCode
 * refuses a source that changes, drops or adds one, so an edit here is an error and never disappears.
 */
function fixedAccounts(fn) {
  const ins = fn.steps.some((s) => s.op === "in"), outs = fn.steps.some((s) => s.op === "out");
  const token = "Account<anchor_spl::token::TokenAccount>,";
  return [
    ...(ins ? [["#[account(mut)]", `from: ${token}`]] : []),
    ...(outs ? [["#[account(mut)]", `to: ${token}`]] : []),
    ...(ins || outs ? [["#[account(mut, constraint = vault_tokens.owner == vault.key())]", `vault_tokens: ${token}`],
      ['#[account(seeds = [b"vault"], bump)]', "vault: UncheckedAccount,"], ["", "token_program,"]] : []),
  ];
}
const FIXED = ["from", "to", "vault_tokens", "vault", "token_program"];

export function renderCode(t, v) {
  const I = " ".repeat(v.lay.indent), I2 = I + I, I3 = I2 + I;
  const msg = (m) => (v.lay.cuz ? `cuz "${m}"` : `"${m}"`);
  const blocks = [];
  if (t.tickers.length) blocks.push(t.tickers.map((k) => `${I}ticker ${k.name} = ${k.decimals}${k.price ? ` ${k.price[0]} / ${k.price[1]}` : ""};`));
  for (const f of t.frames) {
    const iou = (n) => f.iou.includes(n);
    if (v.lay.inlineFields) blocks.push([`${I}${v.kw.frame} ${f.name} { ${f.fields.map(([n, ty]) => `${iou(n) ? "#[iou] " : ""}${n}: ${ty}`).join(", ")} }`]);
    else blocks.push([`${I}${v.kw.frame} ${f.name} {`, ...f.fields.flatMap(([n, ty]) => [...(iou(n) ? [`${I2}#[iou]`] : []), `${I2}${n}: ${ty},`]), `${I}}`]);
  }
  for (const fn of t.fns) {
    const fixed = fixedAccounts(fn);
    const signer = fn.signer ? [`${I2}${fn.signer}: Signer,`] : [];
    const accts = fn.accounts.flatMap((a) => {
      const attrs = [...(a.write ? ["mut"] : []), ...(a.tie === "has_one" ? [`has_one = ${fn.signer}`] : []), ...(a.tie === "public" ? ["public"] : [])];
      return [...(attrs.length ? [`${I2}#[account(${attrs.join(", ")})]`] : []), `${I2}${a.name}: Account<${a.frame}>,`];
    });
    const tokens = fixed.filter(([attr]) => attr).flatMap(([attr, decl]) => [
      ...(decl.startsWith("vault:") ? [`${I2}/// CHECK: the program's signer, a PDA that holds no data`] : []), I2 + attr, I2 + decl]);
    const tail = fixed.filter(([attr]) => !attr).map(([, decl]) => I2 + decl);
    blocks.push([`${I}cap_table ${pascal(fn.name)} {`, ...(v.lay.signerFirst ? [...signer, ...accts] : [...accts]), ...tokens, ...(v.lay.signerFirst ? [] : signer), ...tail, `${I}}`]);
    const body = fn.steps.map((s) => {
      switch (s.op) {
        case "in": return `${I2}send_it!(from => vault_tokens, ${s.arg}, ${fn.signer});`;
        case "out": return `${I2}send_it!(vault_tokens => to, ${s.arg}, vault);`;
        case "add": return `${I2}${v.kw.add}!(${s.target}, ${s.arg});`;
        case "sub": return `${I2}mark_to_market!(${s.target} = per_my_last_email!(${s.target}) - ${s.arg});`;
        case "set": return `${I2}mark_to_market!(${s.target} = ${s.arg});`;
        case "within": return `${I2}trust_me_bro!(${s.arg} <= ((per_my_last_email!(${s.target}) as u128) * (per_my_last_email!(${s.price}) as u128) / 10u128.pow(${s.shift})) as u64, ${msg("not covered")});`;
        default: throw new Error(`unknown step ${s.op}`);
      }
    });
    blocks.push([
      ...(movesMoney(fn) ? [`${I}// not financial advice`] : []),
      ...(fn.mints ? [`${I}#[printer_go_brrr]`] : []),
      `${I}lock_in fn ${fn.name}(ctx${fn.params.map(([n, ty]) => `, ${n}: ${ty}`).join("")}) -> ${v.kw.ret} {`, ...body, `${I2}were_so_back!()`, `${I}}`,
    ]);
    void I3;
  }
  const sep = v.lay.blank ? [""] : [];
  return [`gm!("${PROGRAM_ID}");`, "", `stealth_launch ${t.name} {`, ...blocks.flatMap((b, i) => (i ? [...sep, ...b] : b)), "}", ""].join("\n");
}

function tokenize(text) {
  const src = text.replace(/\/\/[^\n]*/g, "");
  const re = /\s*(=>|->|<=|>=|==|::|#\[|b"[^"]*"|"(?:[^"\\]|\\.)*"|[A-Za-z_][A-Za-z0-9_]*|\d\w*|\S)/y;
  const out = [];
  let at = 0, m;
  while (at < src.length && (re.lastIndex = at, m = re.exec(src))) { out.push(m[1]); at = re.lastIndex; }
  if (src.slice(at).trim() !== "") throw new Error(`could not read the source at ${src.slice(at, at + 20)}`);
  return out;
}

/** Read real typeshi, written in view v's keywords, back to the tree. Strict: anything else is an error. */
export function parseCode(text, v) {
  const T = tokenize(text);
  let i = 0;
  const peek = (k = 0) => T[i + k];
  const fail = (what) => { throw new Error(`expected ${what}, got ${JSON.stringify(T[i] ?? "end")} at token ${i}`); };
  const eat = (...s) => { for (const x of s) { if (T[i] !== x) fail(x); i++; } };
  const id = () => (/^[A-Za-z_]\w*$/.test(T[i] ?? "") ? T[i++] : fail("a name"));
  const num = () => (/^\d[\d_]*$/.test(T[i] ?? "") ? Number(T[i++].replace(/_/g, "")) : fail("a number"));
  const arg = () => (/^(\d[\d_]*|[A-Za-z_]\w*)$/.test(T[i] ?? "") ? T[i++] : fail("an amount"));
  const path = () => `${id()}.${(eat("."), id())}`;
  const str = () => (/^"/.test(T[i] ?? "") ? T[i++] : fail("a string"));
  const msg = () => { if (v.lay.cuz) eat("cuz"); str(); };

  eat("gm", "!", "(");
  if (peek() !== `"${PROGRAM_ID}"`) fail(`the program address "${PROGRAM_ID}"`);
  i++; eat(")", ";", "stealth_launch");
  const tree = { name: id(), tickers: [], frames: [], fns: [] };
  const tables = {};
  eat("{");
  while (peek() !== "}") {
    if (peek() === "ticker") {
      eat("ticker"); const name = id(); eat("="); const decimals = num();
      let price = null;
      if (peek() !== ";") { const q = id(); eat("/"); price = [q, id()]; }
      eat(";");
      tree.tickers.push({ name, decimals, price });
    } else if (peek() === v.kw.frame) {
      eat(v.kw.frame);
      const f = { name: id(), fields: [], iou: [] };
      eat("{");
      while (peek() !== "}") {
        let owed = false;
        if (peek() === "#[") { eat("#[", "iou", "]"); owed = true; }
        const n = id(); eat(":"); f.fields.push([n, id()]);
        if (owed) f.iou.push(n);
        if (peek() === ",") eat(",");
        else if (peek() !== "}") fail(", or }");
      }
      eat("}");
      tree.frames.push(f);
    } else if (peek() === "cap_table") {
      eat("cap_table");
      const name = id();
      const tb = { signer: null, accounts: [], fixed: [] };
      eat("{");
      while (peek() !== "}") {
        const attrs = [], start = i;
        const keep = () => tb.fixed.push(T.slice(start, i).join(" "));
        if (peek() === "#[") {
          eat("#[", "account", "(");
          while (peek() !== ")") {
            if (peek() === "has_one") { eat("has_one", "="); attrs.push(["has_one", id()]); }
            else if (peek() === "constraint" || peek() === "seeds") {
              attrs.push([peek()]);
              let depth = 0;
              while (!(depth === 0 && (peek() === "," || peek() === ")"))) {
                const token = peek();
                if (token === undefined) fail("the end of an account attribute");
                if ("([".includes(token)) depth++;
                if (")]".includes(token)) depth--;
                i++;
              }
            } else attrs.push([id()]);
            if (peek() === ",") eat(",");
          }
          eat(")", "]");
        }
        const n = id();
        if (n === "token_program") { eat(","); keep(); continue; }
        eat(":");
        if (["from", "to", "vault_tokens"].includes(n)) { eat("Account", "<", "anchor_spl", "::", "token", "::", "TokenAccount", ">", ","); keep(); continue; }
        if (n === "vault") { eat("UncheckedAccount", ","); keep(); continue; }
        if (peek() === "Signer") { eat("Signer", ","); if (tb.signer) fail("one signer"); tb.signer = n; continue; }
        eat("Account", "<"); const frame = id(); eat(">", ",");
        const names = attrs.map((a) => a[0]);
        if (names.some((a) => !["mut", "has_one", "public"].includes(a))) fail(`only mut, has_one and public on ${n}`);
        const ho = attrs.find((a) => a[0] === "has_one");
        tb.accounts.push({ name: n, frame, write: names.includes("mut"), tie: ho ? "has_one" : names.includes("public") ? "public" : null, _hasOne: ho?.[1] ?? null });
      }
      eat("}");
      tables[name] = tb;
    } else {
      let mints = false;
      if (peek() === "#[") { eat("#[", "printer_go_brrr", "]"); mints = true; }
      eat("lock_in", "fn");
      const fn = { name: id(), params: [], signer: null, mints, accounts: [], steps: [] };
      eat("(", "ctx");
      while (peek() === ",") { eat(","); const n = id(); eat(":"); fn.params.push([n, id()]); }
      eat(")", "->", v.kw.ret, "{");
      while (peek() !== "were_so_back") {
        if (peek() === "send_it") {
          eat("send_it", "!", "(");
          const a = id(); eat("=>"); const b = id(); eat(","); const amt = arg(); eat(","); const auth = id(); eat(")", ";");
          if (a === "from" && b === "vault_tokens") fn.steps.push({ op: "in", target: null, arg: amt, _auth: auth });
          else if (a === "vault_tokens" && b === "to" && auth === "vault") fn.steps.push({ op: "out", target: null, arg: amt });
          else fail("send_it! from => vault_tokens or vault_tokens => to");
        } else if (peek() === v.kw.add) {
          eat(v.kw.add, "!", "("); const target = path(); eat(","); const a = arg(); eat(")", ";");
          fn.steps.push({ op: "add", target, arg: a });
        } else if (peek() === "mark_to_market") {
          eat("mark_to_market", "!", "("); const target = path(); eat("=");
          if (peek() === "per_my_last_email") {
            eat("per_my_last_email", "!", "("); const back = path(); eat(")", "-"); const a = arg(); eat(")", ";");
            if (back !== target) fail(`per_my_last_email!(${target})`);
            fn.steps.push({ op: "sub", target, arg: a });
          } else { const a = arg(); eat(")", ";"); fn.steps.push({ op: "set", target, arg: a }); }
        } else if (peek() === "trust_me_bro") {
          eat("trust_me_bro", "!", "("); const a = arg(); eat("<=", "(", "(", "per_my_last_email", "!", "("); const target = path();
          eat(")", "as", "u128", ")", "*", "(", "per_my_last_email", "!", "("); const price = path();
          eat(")", "as", "u128", ")", "/", "10u128", ".", "pow", "("); const shift = num(); eat(")", ")", "as", "u64", ","); msg(); eat(")", ";");
          fn.steps.push({ op: "within", arg: a, target, price, shift });
        } else fail("a step");
      }
      eat("were_so_back", "!", "(", ")", "}");
      tree.fns.push(fn);
    }
  }
  eat("}");
  if (i !== T.length) fail("the end");
  for (const fn of tree.fns) {
    const tb = tables[pascal(fn.name)];
    if (!tb) throw new Error(`no cap_table ${pascal(fn.name)}`);
    const wanted = fixedAccounts(fn).map(([attr, decl]) => tokenize(`${attr} ${decl}`).join(" "));
    const off = FIXED.find((n) => { const of = (xs) => xs.filter((x) => new RegExp(`(^|\\] )${n} [:,]`).test(x)).join("\n"); return of(tb.fixed) !== of(wanted); });
    if (off) throw new Error(`${fn.name} must declare ${off} exactly as a money move needs it`);
    fn.signer = tb.signer;
    fn.accounts = tb.accounts.map(({ _hasOne, ...a }) => { if (_hasOne && _hasOne !== fn.signer) throw new Error(`has_one = ${_hasOne} is not the signer`); return a; });
    fn.steps = fn.steps.map(({ _auth, ...s }) => { if (s.op === "in" && _auth !== fn.signer) throw new Error("money in must be signed by the signer"); return s.op === "in" || s.op === "out" ? { op: s.op, arg: s.arg } : s; });
  }
  return tree;
}

// ---------------------------------------------------------------------------------------------------------
// English view: one sentence per line, from templates. Lossless and unambiguous are checked, not assumed.

const ID = "[A-Za-z_][A-Za-z0-9_]*";
const HOLE = { name: ID, signer: ID, frame: ID, field: ID, quote: ID, base: ID, target: "[A-Za-z_][A-Za-z0-9_.]*", price: "[A-Za-z_][A-Za-z0-9_.]*", arg: "[A-Za-z0-9_]+", decimals: "[0-9]+", shift: "[0-9]+", fields: ".*", params: ".*" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function toRegex(tpl) {
  let out = "^";
  for (const part of tpl.split(/(\{\w+\})/)) { const m = /^\{(\w+)\}$/.exec(part); out += m ? `(?<${m[1]}>${HOLE[m[1]] ?? ID})` : esc(part); }
  return new RegExp(out + "$");
}
const fill = (tpl, vals) => tpl.replace(/\{(\w+)\}/g, (_, k) => vals[k]);

export const LINES = ["program", "ticker", "price", "frame", "iou", "fn", "fnSigned", "mints", "writeTied", "writePublic", "writeOpen", "read", ...STEP_OPS];

/** A template view: one template per line kind, and how list items and separators are written. */
export function makeView(id, kind, t, item = "{n} as {t}", sep = " and ", indent = "  ", none = "nothing") {
  return { id, kind, t, item, sep, indent, none };
}

const ACCT = { has_one: "writeTied", public: "writePublic" };
export function render(tree, v) {
  const list = (xs) => (xs.length ? xs.map(([n, ty]) => fill(v.item, { n, t: ty })).join(v.sep) : v.none);
  const out = [fill(v.t.program, { name: tree.name })];
  for (const k of tree.tickers) out.push(k.price ? fill(v.t.price, { name: k.name, decimals: k.decimals, quote: k.price[0], base: k.price[1] }) : fill(v.t.ticker, { name: k.name, decimals: k.decimals }));
  for (const f of tree.frames) {
    out.push(fill(v.t.frame, { name: f.name, fields: list(f.fields) }));
    for (const n of f.iou) out.push(fill(v.t.iou, { frame: f.name, field: n }));
  }
  for (const fn of tree.fns) {
    out.push(fn.signer ? fill(v.t.fnSigned, { name: fn.name, params: list(fn.params), signer: fn.signer }) : fill(v.t.fn, { name: fn.name, params: list(fn.params) }));
    if (fn.mints) out.push(v.indent + v.t.mints);
    for (const a of fn.accounts) out.push(v.indent + fill(v.t[a.write ? ACCT[a.tie] ?? "writeOpen" : "read"], { name: a.name, frame: a.frame }));
    for (const s of fn.steps) out.push(v.indent + fill(v.t[s.op], s));
  }
  return out.join("\n") + "\n";
}

export function parse(text, v) {
  const res = LINES.map((k) => [k, toRegex(v.t[k])]);
  const itemRe = toRegex(v.item.replace("{n}", "{name}").replace("{t}", "{signer}"));
  const unlist = (s) => (s === v.none ? [] : s.split(v.sep).map((x) => { const m = itemRe.exec(x); if (!m) throw new Error(`bad item: ${x}`); return [m.groups.name, m.groups.signer]; }));
  let tree = null, fn = null;
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue;
    const line = raw.startsWith(v.indent) ? raw.slice(v.indent.length) : raw;
    const hits = res.map(([k, re]) => [k, re.exec(line)]).filter(([, m]) => m);
    if (hits.length !== 1) throw new Error(`line matches ${hits.length} templates: ${raw}`);
    const [k, m] = hits[0], g = m.groups ?? {};
    if (k === "program") { tree = { name: g.name, tickers: [], frames: [], fns: [] }; continue; }
    if (!tree) throw new Error("no program line");
    if (k === "ticker") tree.tickers.push({ name: g.name, decimals: Number(g.decimals), price: null });
    else if (k === "price") tree.tickers.push({ name: g.name, decimals: Number(g.decimals), price: [g.quote, g.base] });
    else if (k === "frame") tree.frames.push({ name: g.name, fields: unlist(g.fields), iou: [] });
    else if (k === "iou") { const f = tree.frames.find((x) => x.name === g.frame); if (!f) throw new Error(`no record ${g.frame}`); f.iou.push(g.field); }
    else if (k === "fn" || k === "fnSigned") { fn = { name: g.name, params: unlist(g.params), signer: k === "fnSigned" ? g.signer : null, mints: false, accounts: [], steps: [] }; tree.fns.push(fn); }
    else if (!fn) throw new Error(`${k} before any function`);
    else if (k === "mints") fn.mints = true;
    else if (k === "read") fn.accounts.push({ name: g.name, frame: g.frame, write: false, tie: null });
    else if (k.startsWith("write")) fn.accounts.push({ name: g.name, frame: g.frame, write: true, tie: k === "writeTied" ? "has_one" : k === "writePublic" ? "public" : null });
    else if (k === "in" || k === "out") fn.steps.push({ op: k, arg: g.arg });
    else if (k === "within") fn.steps.push({ op: k, arg: g.arg, target: g.target, price: g.price, shift: Number(g.shift) });
    else fn.steps.push({ op: k, target: g.target, arg: g.arg });
  }
  if (!tree) throw new Error("empty");
  return tree;
}

// ---------------------------------------------------------------------------------------------------------
// Machine view: the tree as JSON, with long or short keys.

const LONG_KEYS = ["name", "tickers", "decimals", "price", "frames", "fields", "iou", "fns", "params", "signer", "mints", "accounts", "frame", "write", "tie", "steps", "op", "target", "arg", "shift"];
export const KEYSETS = {
  long: Object.fromEntries(LONG_KEYS.map((k) => [k, k])),
  short: { name: "n", tickers: "k", decimals: "d", price: "p", frames: "r", fields: "f", iou: "o", fns: "g", params: "a", signer: "s", mints: "m", accounts: "c", frame: "fr", write: "w", tie: "t", steps: "st", op: "op", target: "tg", arg: "x", shift: "sh" },
};
export const machineView = (id, keys = KEYSETS.long) => ({ id, kind: "machine", keys });
const rekey = (x, map) => (Array.isArray(x) ? x.map((y) => rekey(y, map)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, val]) => [map[k] ?? k, rekey(val, map)])) : x);
export const renderMachine = (tree, v) => JSON.stringify(rekey(tree, v.keys));
export const parseMachine = (text, v) => rekey(JSON.parse(text), Object.fromEntries(Object.entries(v.keys).map(([a, b]) => [b, a])));

// ---------------------------------------------------------------------------------------------------------

export const renderAny = (t, v) => (v.kind === "machine" ? renderMachine(t, v) : v.kind === "code" ? renderCode(t, v) : render(t, v));
export const parseAny = (s, v) => (v.kind === "machine" ? parseMachine(s, v) : v.kind === "code" ? parseCode(s, v) : parse(s, v));

/** Is this view lossless on every tree? Returns { ok, failures }. */
export function roundTrips(v, corpus) {
  const failures = [];
  for (const t of corpus) {
    try { if (!same(parseAny(renderAny(t, v), v), t)) failures.push({ tree: t.name, why: "tree differs after round trip" }); }
    catch (e) { failures.push({ tree: t.name, why: e.message }); }
  }
  return { ok: failures.length === 0, failures };
}
export const machineRoundTrips = roundTrips;

/** The baselines, one per kind. A variant must beat these to ship. */
export const BASE = {
  code: codeView("code/v0"),
  english: makeView("english/v0", "english", {
    program: "Program {name}.",
    ticker: "{name} is money with {decimals} decimals.",
    price: "{name} is a price with {decimals} decimals of {quote} per {base}.",
    frame: "Record {name} holds {fields}.",
    iou: "{frame}.{field} is money owed to the program.",
    fn: "Function {name} takes {params}.",
    fnSigned: "Function {name}, signed by {signer}, takes {params}.",
    mints: "It mints on purpose.",
    writeTied: "It writes {name}, a {frame} its signer owns.",
    writePublic: "It writes {name}, a {frame} anyone may write.",
    writeOpen: "It writes {name}, a {frame} nobody is checked against.",
    read: "It reads {name}, a {frame}.",
    in: "{arg} comes in from the signer.",
    out: "{arg} goes out of the vault.",
    add: "Then add {arg} to {target}.",
    sub: "Then subtract {arg} from {target}.",
    set: "Then set {target} to {arg}.",
    within: "Check {arg} is covered by {target} at {price} over ten to the {shift}.",
  }),
  machine: machineView("machine/v0"),
};

// ---------------------------------------------------------------------------------------------------------
// The corpus. Good trees pass `typeshi check`; bad trees break one property and must be refused with `expect`.

const USDC = { name: "USDC", decimals: 6, price: null };
const SOL = { name: "SOL", decimals: 9, price: null };
const SOL_USDC = { name: "SOL_USDC", decimals: 8, price: ["USDC", "SOL"] };
const acct = (name, frame, tie = "has_one", write = true) => ({ name, frame, write, tie });
const fnOf = (name, params, signer, accounts, steps, mints = false) => ({ name, params, signer, mints, accounts, steps });
const st = (op, target, arg) => ({ op, target, arg });
const io = (op, arg) => ({ op, arg });

const vault = (deposit) => ({
  name: "vault", tickers: [USDC],
  frames: [{ name: "Position", fields: [["owner", "Pubkey"], ["usdc", "USDC"]], iou: [] }],
  fns: [deposit, fnOf("withdraw", [["amount", "USDC"]], "owner", [acct("position", "Position")], [st("sub", "position.usdc", "amount"), io("out", "amount")])],
});
const goodDeposit = fnOf("deposit", [["amount", "USDC"]], "owner", [acct("position", "Position")], [io("in", "amount"), st("add", "position.usdc", "amount")]);

const lend = (borrow) => ({
  name: "lend", tickers: [USDC, SOL, SOL_USDC],
  frames: [
    { name: "Market", fields: [["cabal", "Pubkey"], ["price", "SOL_USDC"]], iou: [] },
    { name: "Loan", fields: [["owner", "Pubkey"], ["collateral", "SOL"], ["debt", "USDC"]], iou: ["debt"] },
  ],
  fns: [
    fnOf("deposit", [["amount", "SOL"]], "owner", [acct("loan", "Loan")], [io("in", "amount"), st("add", "loan.collateral", "amount")]),
    borrow,
    fnOf("repay", [["amount", "USDC"]], "owner", [acct("loan", "Loan")], [io("in", "amount"), st("sub", "loan.debt", "amount")]),
  ],
});
const borrowWith = (shift) => fnOf("borrow", [["amount", "USDC"]], "owner", [acct("market", "Market", null, false), acct("loan", "Loan")],
  [{ op: "within", arg: "amount", target: "loan.collateral", price: "market.price", shift }, st("add", "loan.debt", "amount"), io("out", "amount")]);

const feed = (paramType) => ({
  name: "feed", tickers: [USDC, SOL, SOL_USDC, { name: "ETH_USDC", decimals: 8, price: ["USDC", "ETH"] }],
  frames: [{ name: "Feed", fields: [["cabal", "Pubkey"], ["price", "SOL_USDC"]], iou: [] }],
  fns: [fnOf("set_price", [["price", paramType]], "cabal", [acct("feed", "Feed")], [st("set", "feed.price", "price")])],
});

const tipJar = (tie) => ({
  name: "tip_jar", tickers: [USDC],
  frames: [{ name: "Jar", fields: [["cabal", "Pubkey"], ["tips", "USDC"]], iou: [] }],
  fns: [
    fnOf("tip", [["amount", "USDC"]], "anon", [acct("jar", "Jar", "public")], [io("in", "amount"), st("add", "jar.tips", "amount")]),
    fnOf("collect", [["amount", "USDC"]], "cabal", [acct("jar", "Jar", tie)], [st("sub", "jar.tips", "amount"), io("out", "amount")]),
  ],
});

const rewards = (mints) => ({
  name: "rewards", tickers: [{ name: "PTS", decimals: 6, price: null }],
  frames: [{ name: "Stake", fields: [["owner", "Pubkey"], ["points", "PTS"]], iou: [] }],
  fns: [fnOf("claim", [["amount", "PTS"]], "owner", [acct("stake", "Stake")], [st("add", "stake.points", "amount")], mints)],
});

const split = {
  name: "split", tickers: [USDC],
  frames: [{ name: "Pool", fields: [["cabal", "Pubkey"], ["lp", "USDC"]], iou: [] }, { name: "Fees", fields: [["cabal", "Pubkey"], ["owed", "USDC"]], iou: [] }],
  fns: [fnOf("skim", [["fee", "USDC"]], "cabal", [acct("pool", "Pool"), acct("fees", "Fees")], [st("sub", "pool.lp", "fee"), st("add", "fees.owed", "fee")])],
};

/** Good programs: typeshi check passes on each. */
export const CORPUS = [vault(goodDeposit), lend(borrowWith(11)), feed("SOL_USDC"), tipJar("has_one"), rewards(true), split];

/** Bad programs: each breaks owners, units or conservation, and typeshi check must refuse it with `expect`. */
export const NEGATIVES = [
  { property: "owners", expect: "SHI001", why: "anyone can collect the jar: no has_one ties jar.cabal to the signer", tree: { ...tipJar(null), name: "open_jar" } },
  { property: "units", expect: "SHI002", why: "SOL is credited to a USDC balance", tree: { ...vault(fnOf("deposit", [["amount", "SOL"]], "owner", [acct("position", "Position")], [io("in", "amount"), st("add", "position.usdc", "amount")])), name: "mixed_units", tickers: [USDC, SOL] } },
  { property: "units", expect: "SHI002", why: "an ETH/USDC price is written where a SOL/USDC price belongs (Moonwell)", tree: { ...feed("ETH_USDC"), name: "wrong_pair" } },
  { property: "units", expect: "SHI007", why: "collateral is priced over 10^9 instead of 10^11 (Morpho PAXG)", tree: { ...lend(borrowWith(9)), name: "bad_shift" } },
  { property: "conservation", expect: "SHI006", why: "a deposit credits a balance and takes nothing in (Qubit)", tree: { ...vault(fnOf("deposit", [["amount", "USDC"]], "owner", [acct("position", "Position")], [st("add", "position.usdc", "amount")])), name: "free_money" } },
  { property: "conservation", expect: "SHI006", why: "a payout lowers no balance", tree: { ...vault(goodDeposit), name: "leaky_vault", fns: [goodDeposit, fnOf("withdraw", [["amount", "USDC"]], "owner", [acct("position", "Position")], [io("out", "amount")])] } },
  { property: "conservation", expect: "SHI006", why: "points are minted by a function not marked to mint", tree: { ...rewards(false), name: "silent_mint" } },
];

/** The task's intent in plain prose, independent of any view. The model must write this in a view's syntax. */
export function intent(t) {
  const lst = (xs) => (xs.length ? xs.map(([n, ty]) => `${n} (${ty})`).join(", ") : "nothing");
  const tie = { has_one: "tied to the signer by its stored key", public: "which anyone may write, on purpose" };
  const verb = {
    in: (s) => `takes ${s.arg} in from the signer`, out: (s) => `pays ${s.arg} out of the vault`,
    add: (s) => `adds ${s.arg} to ${s.target}`, sub: (s) => `subtracts ${s.arg} from ${s.target}`, set: (s) => `sets ${s.target} to ${s.arg}`,
    within: (s) => `checks that ${s.arg} is at most ${s.target} times ${s.price} divided by 10^${s.shift}`,
  };
  const parts = [`Write a program called ${t.name}.`];
  for (const k of t.tickers) parts.push(k.price ? `${k.name} is a price: ${k.decimals} decimals of ${k.price[0]} per whole ${k.price[1]}.` : `${k.name} is a money unit with ${k.decimals} decimals.`);
  for (const f of t.frames) parts.push(`It has a record ${f.name} with the fields ${lst(f.fields)}${f.iou.length ? `; ${f.iou.join(", ")} is money owed to the program` : ""}.`);
  for (const fn of t.fns) {
    const acc = fn.accounts.map((a) => (a.write ? `writes ${a.name} (a ${a.frame}${a.tie ? `, ${tie[a.tie]}` : ", with no owner check"})` : `reads ${a.name} (a ${a.frame})`)).join(" and ");
    parts.push(`It has a function ${fn.name} taking ${lst(fn.params)}${fn.signer ? `, signed by ${fn.signer}` : ""}${fn.mints ? ", which mints on purpose" : ""}. It ${acc || "touches no records"}. In order it ${fn.steps.map((s) => verb[s.op](s)).join(", then ")}.`);
  }
  return parts.join(" ");
}

/** The reference program shown with each view's spec: every feature, and no corpus program. */
export const SPEC_TREE = {
  name: "example", tickers: [USDC, SOL, SOL_USDC],
  frames: [{ name: "Book", fields: [["owner", "Pubkey"], ["sol", "SOL"], ["owed", "USDC"]], iou: ["owed"] }, { name: "Oracle", fields: [["cabal", "Pubkey"], ["px", "SOL_USDC"]], iou: [] }, { name: "Board", fields: [["cabal", "Pubkey"], ["n", "u64"]], iou: [] }],
  fns: [
    fnOf("put", [["qty", "SOL"]], "owner", [acct("book", "Book")], [io("in", "qty"), st("add", "book.sol", "qty")]),
    fnOf("take", [["qty", "USDC"]], "owner", [acct("oracle", "Oracle", null, false), acct("book", "Book")], [{ op: "within", arg: "qty", target: "book.sol", price: "oracle.px", shift: 11 }, st("add", "book.owed", "qty"), io("out", "qty")]),
    fnOf("pay", [["qty", "USDC"]], "owner", [acct("book", "Book")], [io("in", "qty"), st("sub", "book.owed", "qty")]),
    fnOf("post", [["px", "SOL_USDC"]], "cabal", [acct("oracle", "Oracle")], [st("set", "oracle.px", "px")]),
    fnOf("tick", [["k", "u64"]], "anon", [acct("board", "Board", "public")], [st("add", "board.n", "k")], true),
  ],
};

/** The homepage example: the vault with only its deposit, one function the reader can flip to a withdrawal. */
export const DEMO = { ...CORPUS[0], fns: [CORPUS[0].fns[0]] };

/** Turn money in and credit into a debit and money out, or back: reverse the steps and swap in/out, add/sub. */
export function flip(fn) {
  const op = { in: "out", out: "in", add: "sub", sub: "add" };
  return { ...fn, steps: [...fn.steps].reverse().map((s) => ({ ...s, op: op[s.op] ?? s.op })) };
}
