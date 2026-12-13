// One canonical typed program, and surface views over it.
//
// The tree is the only truth. A view is a set of line templates with {placeholders}; render(tree, view)
// writes text, parse(text, view) reads it back to the same tree. A view ships only if
// parse(render(t)) deep-equals t for every tree in the corpus and no line matches two templates.
//
// Tree shape (all names are identifiers, all types are plain words):
//   { name, frames: [{ name, fields: [[n, t]] }],
//     fns: [{ name, params: [[n, t]], signer: string|null, steps: [{ op: "add"|"sub"|"set", target, arg }] }] }

const ID = "[A-Za-z_][A-Za-z0-9_]*";
const PATH = "[A-Za-z_][A-Za-z0-9_.]*";
const HOLE = { name: ID, signer: ID, target: PATH, arg: PATH, fields: ".*", params: ".*" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Template -> regex source with one named group per placeholder. */
function toRegex(tpl) {
  let out = "^";
  for (const part of tpl.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    out += m ? `(?<${m[1]}>${HOLE[m[1]] ?? ID})` : esc(part);
  }
  return new RegExp(out + "$");
}
const fill = (tpl, vals) => tpl.replace(/\{(\w+)\}/g, (_, k) => vals[k]);

export const LINES = ["program", "frame", "fn", "fnSigned", "add", "sub", "set"];

/** A view: templates for each line kind plus how list items and list separators are written. */
export function makeView(id, kind, t, item = "{n}:{t}", sep = ", ", indent = "  ") {
  return { id, kind, t, item, sep, indent };
}

export function render(tree, v) {
  const list = (xs) => xs.map(([n, ty]) => fill(v.item, { n, t: ty })).join(v.sep);
  const out = [fill(v.t.program, { name: tree.name })];
  for (const f of tree.frames) out.push(fill(v.t.frame, { name: f.name, fields: list(f.fields) }));
  for (const fn of tree.fns) {
    out.push(fn.signer ? fill(v.t.fnSigned, { name: fn.name, params: list(fn.params), signer: fn.signer }) : fill(v.t.fn, { name: fn.name, params: list(fn.params) }));
    for (const s of fn.steps) out.push(v.indent + fill(v.t[s.op], { target: s.target, arg: s.arg }));
  }
  return out.join("\n") + "\n";
}

export function parse(text, v) {
  const res = LINES.map((k) => [k, toRegex(v.t[k])]);
  const itemRe = toRegex(v.item.replace("{n}", "{name}").replace("{t}", "{signer}"));
  const unlist = (s) => (s.trim() === "" ? [] : s.split(v.sep).map((x) => { const m = itemRe.exec(x); if (!m) throw new Error(`bad item: ${x}`); return [m.groups.name, m.groups.signer]; }));
  let tree = null, fn = null;
  for (const raw of text.split("\n")) {
    if (raw.trim() === "") continue;
    const inner = raw.startsWith(v.indent) ? raw.slice(v.indent.length) : raw;
    const hits = res.map(([k, re]) => [k, re.exec(raw.startsWith(v.indent) ? inner : raw)]).filter(([, m]) => m);
    if (hits.length !== 1) throw new Error(`line matches ${hits.length} templates: ${raw}`);
    const [k, m] = hits[0], g = m.groups;
    if (k === "program") tree = { name: g.name, frames: [], fns: [] };
    else if (!tree) throw new Error("no program line");
    else if (k === "frame") tree.frames.push({ name: g.name, fields: unlist(g.fields) });
    else if (k === "fn" || k === "fnSigned") { fn = { name: g.name, params: unlist(g.params), signer: k === "fnSigned" ? g.signer : null, steps: [] }; tree.fns.push(fn); }
    else { if (!fn) throw new Error("step before fn"); fn.steps.push({ op: k, target: g.target, arg: g.arg }); }
  }
  if (!tree) throw new Error("empty");
  return tree;
}

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Is this view lossless on every tree in the corpus? Returns { ok, failures }. */
export function roundTrips(v, corpus) {
  const failures = [];
  for (const t of corpus) {
    try {
      const back = parse(render(t, v), v);
      if (!same(back, t)) failures.push({ tree: t.name, why: "tree differs after round trip" });
    } catch (e) { failures.push({ tree: t.name, why: e.message }); }
  }
  return { ok: failures.length === 0, failures };
}

// Machine view: the tree as JSON with short or long keys. Lossless by construction, checked the same way.
const LONG = { name: "name", frames: "frames", fields: "fields", fns: "fns", params: "params", signer: "signer", steps: "steps", op: "op", target: "target", arg: "arg" };
export const machineView = (id, keys = LONG) => ({ id, kind: "machine", keys });
export function renderMachine(tree, v) {
  const k = v.keys;
  return JSON.stringify({ [k.name]: tree.name, [k.frames]: tree.frames.map((f) => ({ [k.name]: f.name, [k.fields]: f.fields })), [k.fns]: tree.fns.map((f) => ({ [k.name]: f.name, [k.params]: f.params, [k.signer]: f.signer, [k.steps]: f.steps.map((s) => ({ [k.op]: s.op, [k.target]: s.target, [k.arg]: s.arg })) })) });
}
export function parseMachine(text, v) {
  const k = v.keys, j = JSON.parse(text);
  return { name: j[k.name], frames: j[k.frames].map((f) => ({ name: f[k.name], fields: f[k.fields] })), fns: j[k.fns].map((f) => ({ name: f[k.name], params: f[k.params], signer: f[k.signer], steps: f[k.steps].map((s) => ({ op: s[k.op], target: s[k.target], arg: s[k.arg] })) })) };
}
export const machineRoundTrips = (v, corpus) => {
  const failures = corpus.filter((t) => { try { return !same(parseMachine(renderMachine(t, v), v), t); } catch { return true; } }).map((t) => ({ tree: t.name, why: "machine round trip" }));
  return { ok: failures.length === 0, failures };
};

/** The baselines: today's views, one per kind. A variant must beat these to ship. */
export const BASE = {
  code: makeView("code/v0", "code", {
    program: "stealth_launch {name}", frame: "frame {name} {fields}", fn: "lock_in fn {name}({params})", fnSigned: "lock_in fn {name}({params}) ser {signer}",
    add: "number_go_up {target} {arg}", sub: "number_go_down {target} {arg}", set: "mark_to_market {target} {arg}",
  }),
  english: makeView("english/v0", "english", {
    program: "Program {name}.", frame: "Record {name} holds {fields}.", fn: "Function {name} takes {params}.", fnSigned: "Function {name}, signed by {signer}, takes {params}.",
    add: "Then add {arg} to {target}.", sub: "Then subtract {arg} from {target}.", set: "Then set {target} to {arg}.",
  }, "{n} as {t}", " and "),
  machine: machineView("machine/v0"),
};

/** A small corpus of programs, all expressible in the tree. Names are chosen to avoid keyword clashes. */
export const CORPUS = [
  { name: "vault", frames: [{ name: "Vault", fields: [["authority", "Pubkey"], ["balance", "u64"]] }], fns: [{ name: "withdraw", params: [["amount", "u64"]], signer: "authority", steps: [{ op: "sub", target: "vault.balance", arg: "amount" }] }] },
  { name: "counter", frames: [{ name: "Counter", fields: [["n", "u64"]] }], fns: [{ name: "bump", params: [], signer: null, steps: [{ op: "add", target: "counter.n", arg: "one" }] }] },
  { name: "deposit_box", frames: [{ name: "Box", fields: [["owner", "Pubkey"], ["usdc", "u64"], ["sol", "u64"]] }], fns: [{ name: "deposit", params: [["amount", "u64"]], signer: "owner", steps: [{ op: "add", target: "box.usdc", arg: "amount" }] }, { name: "reset", params: [], signer: "owner", steps: [{ op: "set", target: "box.usdc", arg: "zero" }, { op: "set", target: "box.sol", arg: "zero" }] }] },
  { name: "feed", frames: [{ name: "Feed", fields: [["admin", "Pubkey"], ["price", "u64"], ["slot", "u64"]] }], fns: [{ name: "update", params: [["price", "u64"], ["slot", "u64"]], signer: "admin", steps: [{ op: "set", target: "feed.price", arg: "price" }, { op: "set", target: "feed.slot", arg: "slot" }] }] },
  { name: "split", frames: [{ name: "Pool", fields: [["lp", "u64"]] }, { name: "Fees", fields: [["owed", "u64"]] }], fns: [{ name: "skim", params: [["fee", "u64"]], signer: null, steps: [{ op: "sub", target: "pool.lp", arg: "fee" }, { op: "add", target: "fees.owed", arg: "fee" }] }] },
  { name: "lend", frames: [{ name: "Loan", fields: [["borrower", "Pubkey"], ["debt", "u64"], ["collateral", "u64"]] }], fns: [{ name: "borrow", params: [["amount", "u64"]], signer: "borrower", steps: [{ op: "add", target: "loan.debt", arg: "amount" }] }, { name: "repay", params: [["amount", "u64"]], signer: "borrower", steps: [{ op: "sub", target: "loan.debt", arg: "amount" }] }] },
];

/** The task's intent in plain prose, independent of any view. The model must write this in a view's syntax. */
export function intent(t) {
  const lst = (xs) => (xs.length ? xs.map(([n, ty]) => `${n} (${ty})`).join(", ") : "nothing");
  const verb = { add: (s) => `adds ${s.arg} to ${s.target}`, sub: (s) => `subtracts ${s.arg} from ${s.target}`, set: (s) => `sets ${s.target} to ${s.arg}` };
  const parts = [`Write a program called ${t.name}.`];
  for (const f of t.frames) parts.push(`It has a record ${f.name} with the fields ${lst(f.fields)}.`);
  for (const fn of t.fns) parts.push(`It has a function ${fn.name} taking ${lst(fn.params)}${fn.signer ? `, which only works when ${fn.signer} signs` : ""}. In order it ${fn.steps.map((s) => verb[s.op](s)).join(", then ")}.`);
  return parts.join(" ");
}
