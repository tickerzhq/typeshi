Write a primer for a small programming language. A model that has never seen it will read only your primer and the three programs below, then write 24 programs in one reply, once, with nothing to run them on. The programs are general: state carried across many steps, grouping and ordering, parsing and building text, dates, searches, simulations, with many edge cases. A program counts only if it is right on every hidden input.

Rules for the primer:
- At most 2500 tokens (o200k_base), about 7500 characters. Over that, the version is thrown out.
- Teach the whole language exactly: every form, every built-in with its arguments and result, what stops a program with an error, and how the parts are used together on problems like those. Say what is easy to get wrong.
- Call it "the language". Leave out history, praise and anything a writer of programs does not need. The three programs are shown right after your primer, so do not repeat them.
- Check every piece of code you write against the interpreter by hand.

# The interpreter

It is JavaScript: `run(program, input)` returns the answer or throws. Learners never see it, so do not mention it.
```js
// Noteline: notes first, then code. run(program, input) returns the program's answer or throws.
function lex(src) {
  const out = [], re = /\s+|\/\/[^\n]*|#[^\n]*|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\d+)|([A-Za-z_]\w*)|(===|!==|==|!=|<=|>=|=>|&&|\|\||\?\?|\+\+|--|[-+*\/%]=|[-+*\/%<>=!()[\]{},;:.?])/y;
  const alias = { and: "&&", or: "||", not: "!" };
  let nl = false;
  const add = (t, v) => { out.push({ t, v, nl }); nl = false; };
  while (re.lastIndex < src.length) {
    const at = re.lastIndex, m = re.exec(src);
    if (!m) throw new Error("bad character at " + JSON.stringify(src.slice(at, at + 12)));
    if (m[1] !== undefined) add("lit", m[1].slice(1, -1).replace(/\\(.)/g, (_, c) => (c === "n" ? "\n" : c === "t" ? "\t" : c)));
    else if (m[2] !== undefined) add("lit", Number(m[2]));
    else if (m[3] !== undefined) { if (Object.hasOwn(alias, m[3])) add("op", alias[m[3]]); else add("name", m[3]); }
    else if (m[4] !== undefined) add("op", m[4].length === 3 ? m[4].slice(0, 2) : m[4]);
    else if (m[0].includes("\n")) nl = true;
  }
  add("end", "the end");
  return out;
}
const WORDS = ["fn", "let", "if", "else", "for", "in", "while", "return", "break", "continue", "true", "false", "null"];
const COMPARE = ["==", "!=", "<", "<=", ">", ">=", "in"];
const LEVELS = [["??"], ["||"], ["&&"], COMPARE, ["+", "-"], ["*", "/", "%"]];
function parse(src) {
  const toks = lex(src); let i = 0;
  const is = (v) => toks[i].t !== "lit" && toks[i].v === v;
  const op = (j, v) => j < toks.length && toks[j].t === "op" && toks[j].v === v;
  const eat = (v) => is(v) && (i++, true);
  const need = (v) => { if (!eat(v)) throw new Error(`expected ${v} before ${toks[i].v}`); };
  const name = () => { const k = toks[i]; if (k.t !== "name" || WORDS.includes(k.v)) throw new Error(`expected a name, not ${k.v}`); i++; return k.v; };
  const word = () => { const k = toks[i]; if (k.t !== "name") throw new Error(`expected a name, not ${k.v}`); i++; return k.v; };
  const list = (end, item) => { const xs = []; while (!eat(end)) { xs.push(item()); if (!eat(",")) { need(end); break; } } return xs; };
  const lit = (v) => ({ k: "lit", v });
  function semi() { if (eat(";") || is("}") || toks[i].nl || toks[i].t === "end") return; throw new Error(`expected ; before ${toks[i].v}`); }
  function pattern() {
    if (eat("[")) return { xs: list("]", pattern) };
    if (eat("(")) return { xs: list(")", pattern) };
    return { n: name() };
  }
  function targets() { const xs = [pattern()]; while (eat(",")) xs.push(pattern()); return xs.length > 1 ? { xs } : xs[0]; }
  function tuple() { const xs = [expr()]; while (eat(",")) xs.push(expr()); return xs.length > 1 ? { k: "list", xs } : xs[0]; }
  function expr() {
    const c = bin(0);
    if (!eat("?")) return c;
    const a = expr(); need(":");
    return { k: "cond", c, a, b: expr() };
  }
  function bin(level) {
    if (level === LEVELS.length) return unary();
    if (LEVELS[level] === COMPARE) {
      if (eat("!")) return { k: "not", a: bin(level) };
      const a = bin(level + 1), rest = [];
      for (;;) {
        if (is("!") && toks[i + 1].t === "name" && toks[i + 1].v === "in") { i += 2; rest.push(["!in", bin(level + 1)]); }
        else if (COMPARE.some((v) => is(v))) { const o = toks[i++].v; rest.push([o, bin(level + 1)]); }
        else break;
      }
      return rest.length ? { k: "chain", a, rest } : a;
    }
    let a = bin(level + 1);
    while (toks[i].t === "op" && LEVELS[level].includes(toks[i].v)) a = { k: "bin", op: toks[i++].v, a, b: bin(level + 1) };
    return a;
  }
  function unary() {
    if (eat("-")) return { k: "neg", a: unary() };
    if (eat("!")) return { k: "not", a: unary() };
    let e = atom();
    for (;;) {
      if (is("[") && !toks[i].nl) {
        i++;
        const a = is(":") ? lit(0) : expr();
        if (eat(":")) e = { k: "cut", a: e, xs: [a, is("]") ? lit(null) : expr()] };
        else e = { k: "at", a: e, i: a };
        need("]");
      } else if (eat(".")) {
        const n = word();
        if (is("(") && !toks[i].nl) { i++; e = { k: "call", f: n, xs: [e, ...list(")", expr)] }; }
        else e = { k: "at", a: e, i: lit(n) };
      } else return e;
    }
  }
  function arrow() {
    if (toks[i].t === "name") return op(i + 1, "=>");
    if (!is("(")) return false;
    let d = 0, j = i;
    for (; j < toks.length; j++) {
      if (op(j, "(")) d++;
      else if (op(j, ")") && --d === 0) break;
    }
    return op(j + 1, "=>");
  }
  function entry() {
    const k = toks[i];
    if (k.t === "name" && op(i + 1, ":")) { i += 2; return [lit(k.v), expr()]; }
    if (k.t === "name" && (op(i + 1, ",") || op(i + 1, "}"))) { const n = name(); return [lit(n), { k: "var", n }]; }
    let a;
    if (eat("[")) { const xs = list("]", expr); a = xs.length === 1 ? xs[0] : { k: "list", xs }; } else a = expr();
    need(":");
    return [a, expr()];
  }
  function atom() {
    if (toks[i].t === "lit") return lit(toks[i++].v);
    if (arrow()) {
      const args = eat("(") ? list(")", pattern) : [pattern()];
      need("=>");
      return { k: "lam", args, body: is("{") ? block() : [{ k: "return", e: expr() }] };
    }
    if (eat("fn")) { need("("); const args = list(")", pattern); return { k: "lam", args, body: block() }; }
    if (eat("(")) { const e = expr(); need(")"); return e; }
    if (eat("[")) return { k: "list", xs: list("]", expr) };
    if (eat("{")) return { k: "map", xs: list("}", entry) };
    for (const [w, v] of [["true", true], ["false", false], ["null", null]]) if (eat(w)) return lit(v);
    const n = name();
    if (is("(") && !toks[i].nl) { i++; return { k: "call", f: n, xs: list(")", expr) }; }
    return { k: "var", n };
  }
  function block() {
    if (!eat("{")) return [statement()];
    const b = [];
    while (!eat("}")) b.push(statement());
    return b;
  }
  function branch() { need("if"); const c = expr(), a = block(); return { k: "if", c, a, b: eat("else") ? (is("if") ? [branch()] : block()) : [] }; }
  function target(e) {
    if (e.k === "list") e.xs.forEach(target);
    else if (e.k !== "var" && e.k !== "at") throw new Error("cannot assign to that");
    return e;
  }
  function statement() {
    if (eat(";")) return { k: "do", e: lit(null) };
    if (eat("fn")) { const n = name(); need("("); const args = list(")", pattern); return { k: "let", p: { n }, e: { k: "lam", args, body: block() } }; }
    if (eat("let")) { const p = targets(); const e = eat("=") ? tuple() : lit(null); semi(); return { k: "let", p, e }; }
    if (is("if")) return branch();
    if (eat("for")) { const p = targets(); need("in"); const e = expr(); return { k: "for", p, e, b: block() }; }
    if (eat("while")) { const c = expr(); return { k: "while", c, b: block() }; }
    if (eat("return")) { const e = is(";") || is("}") || toks[i].nl ? lit(null) : tuple(); semi(); return { k: "return", e }; }
    for (const w of ["break", "continue"]) if (eat(w)) { semi(); return { k: w }; }
    const e = tuple();
    if (eat("=")) { target(e); const v = tuple(); semi(); return { k: "set", to: e, op: null, e: v }; }
    if (toks[i].t === "op" && ["+=", "-=", "*=", "/=", "%=", "++", "--"].includes(toks[i].v)) {
      if (e.k !== "var" && e.k !== "at") throw new Error("cannot assign to that");
      const o = toks[i++].v, v = o === "++" || o === "--" ? lit(1) : expr();
      semi();
      return { k: "set", to: e, op: o[0], e: v };
    }
    semi();
    return { k: "do", e };
  }
  const fns = Object.create(null), globals = [];
  while (toks[i].t !== "end") {
    if (eat(";")) continue;
    if (is("let")) { globals.push(statement()); continue; }
    need("fn"); const n = name(); need("(");
    const args = list(")", pattern);
    fns[n] = { args, body: block() };
  }
  return { fns, globals };
}
class Fn { constructor(args, body, up, native) { this.args = args; this.body = body; this.up = up; this.native = native; } }
class Desc { constructor(v) { this.v = v; } }
function run(program, input) {
  const parsed = parse(program); let fuel = 3000000, depth = 0;
  const spend = (n) => { fuel -= n; if (!(fuel >= 0)) throw new Error("too long"); };
  const kind = (v) => (v === null ? "null" : Array.isArray(v) ? "list" : v instanceof Map ? "map" : v instanceof Fn ? "function" : v instanceof Desc ? "desc" : typeof v === "string" ? "text" : typeof v === "boolean" ? "bool" : "number");
  const want = (v, ...ks) => { if (!ks.includes(kind(v))) throw new Error(`expected ${ks.join(" or ")}, got ${kind(v)}`); return v; };
  const inside = (v) => (Array.isArray(v) ? v.map(inside) : v && typeof v === "object" ? new Map(Object.entries(v).map(([k, x]) => [k, inside(x)])) : v);
  const outside = (v) => {
    if (Array.isArray(v)) return v.map(outside);
    if (v instanceof Map) return Object.fromEntries([...v].map(([k, x]) => [String(k).replace(/^\u0001/, ""), outside(x)]));
    if (v instanceof Fn || v instanceof Desc) throw new Error("a function is not an answer");
    return v;
  };
  // map keys: numbers and texts stand for themselves, a list is stored as marked text
  const key = (k) => (typeof k === "string" || typeof k === "number" ? k : Array.isArray(k) ? "\u0001" + JSON.stringify(outside(k)) : typeof k === "boolean" ? String(k) : null);
  const unkey = (k) => (typeof k === "string" && k[0] === "\u0001" ? JSON.parse(k.slice(1)) : k);
  const realKey = (v) => { const k = key(v); if (k === null) throw new Error(`${kind(v)} cannot be a key`); return k; };
  const same = (a, b) => a === b || (kind(a) === kind(b) && (Array.isArray(a) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a instanceof Map && a.size === b.size && [...a].every(([k, x]) => b.has(k) && same(x, b.get(k)))));
  const whole = (n) => { if (!Number.isSafeInteger(n)) throw new Error("not a whole number"); return n === 0 ? 0 : n; };
  const place = (l, i) => { want(i, "number"); if (i < 0 || i >= l.length) throw new Error(`no place ${i} in ${l.length}`); return i; };
  const truth = (v) => !(v === null || v === false || v === 0 || v === "" || (Array.isArray(v) && v.length === 0) || (v instanceof Map && v.size === 0));
  const RANK = ["null", "bool", "number", "text", "list"];
  function compare(a, b) {
    if (a instanceof Desc && b instanceof Desc) return compare(b.v, a.v);
    const x = RANK.indexOf(kind(a)), y = RANK.indexOf(kind(b));
    if (x < 0 || y < 0) throw new Error(`cannot order ${kind(a)} and ${kind(b)}`);
    if (x !== y) return x - y;
    if (Array.isArray(a)) {
      for (let j = 0; j < a.length && j < b.length; j++) { const c = compare(a[j], b[j]); if (c) return c; }
      return a.length - b.length;
    }
    return a === b ? 0 : a < b ? -1 : 1;
  }
  const at = (a, i) => {
    if (a instanceof Map) { const v = a.get(key(i)); return v === undefined ? null : v; }
    if (typeof a === "string" || Array.isArray(a)) {
      if (i === "length") return a.length;
      return typeof i === "number" && i >= 0 && i < a.length ? a[i] : null;
    }
    return null;
  };
  const steps = (a, b, step) => {
    want(a, "number"); want(b, "number"); want(step, "number");
    if (step === 0) throw new Error("range step is 0");
    const n = Math.max(0, Math.ceil((b - a) / step));
    spend(Math.floor(n / 2));
    return Array.from({ length: n }, (_, j) => a + j * step);
  };
  const items = (x) => {
    const a = Array.isArray(x) ? x : x === null ? [] : typeof x === "string" ? [...x] : x instanceof Map ? [...x.keys()].map(unkey) : typeof x === "number" ? steps(0, x, 1) : want(x, "list");
    spend(a.length >> 3);
    return a;
  };
  const str = (v) => (typeof v === "string" ? v : v === null ? "" : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(outside(v)));
  const text = (v) => want(v, "text");
  const fits = (re) => (s) => typeof s === "string" && re.test(s);
  const deep = (v) => { spend(1); return Array.isArray(v) ? v.map(deep) : v instanceof Map ? new Map([...v].map(([k, x]) => [k, deep(x)])) : v; };
  const pick = (xs, f, sign) => {
    let best = null, top = null;
    for (const x of items(xs)) {
      const k = f ? back(f, x) : x;
      if (k === null) continue;
      if (top === null || sign * compare(k, top) < 0) { best = x; top = k; }
    }
    return best;
  };
  const extreme = (sign) => (...a) => (Array.isArray(a[0]) && (a.length === 1 || a[1] instanceof Fn) ? pick(a[0], a.length > 1 ? a[1] : null, sign) : pick(a, null, sign));
  const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const monthdays = (y, m) => (m === 2 && leap(y) ? 29 : [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]);
  const dayNumber = (y, m, d) => {
    const p = y - 1;
    let n = p * 365 + Math.floor(p / 4) - Math.floor(p / 100) + Math.floor(p / 400) + d;
    for (let k = 1; k < m; k++) n += monthdays(y, k);
    return n;
  };
  const days = (a, b = null, c = null) => {
    let y = a, m = b, d = c;
    if (typeof a === "string") { const r = /^(\d{4})-(\d\d)-(\d\d)$/.exec(a); if (!r) return null; y = Number(r[1]); m = Number(r[2]); d = Number(r[3]); }
    else if (Array.isArray(a)) { y = at(a, 0); m = at(a, 1); d = at(a, 2); }
    if (y === null || m === null || d === null) return null;
    want(y, "number"); want(m, "number"); want(d, "number");
    if (y < 1 || m < 1 || m > 12 || d < 1 || d > monthdays(y, m)) return null;
    return whole(dayNumber(y, m, d));
  };
  const ymd = (v) => {
    let n = typeof v === "number" ? v : days(v);
    if (n === null) return null;
    if (n < 1 || n > 4000000) throw new Error("day number out of range");
    let y = Math.floor(n / 366) + 1, m = 1;
    while (dayNumber(y + 1, 1, 1) <= n) y++;
    n = n - dayNumber(y, 1, 1) + 1;
    while (n > monthdays(y, m)) { n -= monthdays(y, m); m++; }
    return [y, m, n];
  };
  const two = (n) => String(n).padStart(2, "0");
  const lib = {
    len: (x) => (x === null ? 0 : want(x, "list", "text", "map") instanceof Map ? x.size : x.length),
    push: (l, x) => { want(l, "list").push(x); return l; },
    pop: (l, i = null) => { if (l instanceof Map) return lib.remove(l, i); want(l, "list"); return l.length === 0 ? null : i === null ? l.pop() : l.splice(place(l, i), 1)[0]; },
    shift: (l) => (want(l, "list").length === 0 ? null : l.shift()),
    insert: (l, i, x) => { want(l, "list").splice(Math.min(Math.max(want(i, "number"), 0), l.length), 0, x); return l; },
    remove: (x, k) => { if (want(x, "list", "map") instanceof Map) { const v = at(x, k); x.delete(key(k)); return v; } return x.splice(place(x, k), 1)[0]; },
    keys: (m) => (m === null ? [] : items(want(m, "map"))),
    values: (m) => (m === null ? [] : [...want(m, "map").values()]),
    entries: (m) => (m === null ? [] : [...want(m, "map")].map(([k, v]) => { spend(1); return [unkey(k), v]; })),
    has: (x, v) => {
      if (x === null) return false;
      if (want(x, "list", "text", "map") instanceof Map) return x.has(key(v));
      if (typeof x === "string") return typeof v === "string" && x.includes(v);
      return items(x).some((y) => same(y, v));
    },
    get: (m, k, d = null) => at(m, k) ?? d,
    str: (v) => str(v),
    int: (s) => {
      if (s === null || typeof s === "number") return s;
      const t = text(s).trim();
      return /^[+-]?\d+$/.test(t) ? whole(Number(t)) : null;
    },
    kind: (v) => kind(v),
    isdigit: fits(/^[0-9]+$/),
    isalpha: fits(/^[A-Za-z]+$/),
    isalnum: fits(/^[A-Za-z0-9]+$/),
    isupper: fits(/^[A-Z]+$/),
    islower: fits(/^[a-z]+$/),
    isspace: fits(/^\s+$/),
    ord: (s) => { if (text(s) === "") throw new Error("ord of empty text"); return s.charCodeAt(0); },
    chr: (n) => String.fromCharCode(want(n, "number")),
    split: (s, sep = null) => (sep === null ? text(s).split(/\s+/).filter((x) => x !== "") : text(s).split(text(sep))),
    join: (xs, sep = "") => items(xs).map(str).join(text(sep)),
    chars: (s) => [...items(s)],
    slice: (x, a = 0, b = null) => {
      want(x, "list", "text");
      const from = Math.max(0, want(a ?? 0, "number")), to = Math.max(0, want(b ?? x.length, "number"));
      const r = x.slice(from, to);
      spend(r.length >> 3);
      return r;
    },
    replace: (s, a, b) => text(s).split(text(a)).join(str(b)),
    upper: (s) => text(s).toUpperCase(),
    lower: (s) => text(s).toLowerCase(),
    trim: (s) => text(s).trim(),
    starts: (s, p) => text(s).startsWith(text(p)),
    ends: (s, p) => text(s).endsWith(text(p)),
    find: (x, v) => {
      if (v instanceof Fn) return items(x).findIndex((y, j) => truth(back(v, y, j)));
      if (typeof x === "string") return typeof v === "string" ? x.indexOf(v) : -1;
      return items(x).findIndex((y) => same(y, v));
    },
    count: (x, v) => {
      if (v instanceof Fn) return items(x).filter((y, j) => truth(back(v, y, j))).length;
      if (typeof x === "string") return typeof v === "string" && v !== "" ? x.split(v).length - 1 : 0;
      return items(x).filter((y) => same(y, v)).length;
    },
    sum: (xs, f = null) => {
      let t = 0;
      for (const x of items(xs)) t = whole(t + want((f ? back(f, x) : x) ?? 0, "number"));
      return t;
    },
    min: extreme(1),
    max: extreme(-1),
    abs: (n) => Math.abs(want(n, "number")),
    range: (a, b = null, step = 1) => (b === null ? steps(0, a, 1) : steps(a, b, step)),
    map: (xs, f) => items(xs).map((x, j) => back(f, x, j)),
    filter: (xs, f) => items(xs).filter((x, j) => truth(back(f, x, j))),
    reduce: (xs, f, start = null) => {
      if (start instanceof Fn) { const t = f; f = start; start = t; }
      let r = start;
      items(xs).forEach((x, j) => { r = j === 0 && start === null ? x : apply(f, [r, x]); });
      return r;
    },
    any: (xs, f = null) => items(xs).some((x) => truth(f ? back(f, x) : x)),
    all: (xs, f = null) => items(xs).every((x) => truth(f ? back(f, x) : x)),
    unique: (xs) => {
      const out = [];
      for (const x of items(xs)) { spend(1 + (out.length >> 3)); if (!out.some((y) => same(x, y))) out.push(x); }
      return out;
    },
    enumerate: (xs) => items(xs).map((x, j) => { spend(1); return [j, x]; }),
    zip: (a, b) => { const x = items(a), y = items(b); return x.slice(0, y.length).map((v, j) => [v, y[j]]); },
    reverse: (x) => { const r = [...items(x)].reverse(); return typeof x === "string" ? r.join("") : r; },
    sort: (xs, f = null) => {
      const a = [...items(xs)];
      spend(a.length);
      if (f instanceof Fn && !f.native && f.args.length === 2) {
        return a.sort((x, y) => {
          const r = apply(f, [x, y]);
          if (typeof r === "boolean") return r ? -1 : truth(apply(f, [y, x])) ? 1 : 0;
          return r === null ? 0 : want(r, "number");
        });
      }
      return a.map((x) => [f ? back(f, x) : x, x]).sort((p, q) => compare(p[0], q[0])).map((p) => p[1]);
    },
    desc: (v) => new Desc(v),
    group: (xs, f) => {
      const m = new Map();
      for (const x of items(xs)) { const k = realKey(back(f, x)); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
      return m;
    },
    repeat: (x, n) => {
      const c = Math.max(0, want(n, "number"));
      spend(Math.floor((c * want(x, "text", "list").length) / 8));
      if (typeof x === "string") return x === "" ? "" : x.repeat(c);
      const out = [];
      if (x.length) for (let j = 0; j < c; j++) for (const y of x) out.push(y);
      return out;
    },
    pad: (v, w, c = "0") => { spend(Math.max(0, want(w, "number"))); return str(v).padStart(w, text(c)); },
    padr: (v, w, c = " ") => { spend(Math.max(0, want(w, "number"))); return str(v).padEnd(w, text(c)); },
    copy: (v) => deep(v),
    days,
    ymd: (v) => ymd(v),
    date: (v) => { const r = ymd(v); return r === null ? null : String(r[0]).padStart(4, "0") + "-" + two(r[1]) + "-" + two(r[2]); },
    weekday: (v) => { const n = typeof v === "number" ? v : days(v); return n === null ? null : (((n % 7) + 7) % 7) || 7; },
    monthdays: (y, m) => { want(y, "number"); want(m, "number"); if (m < 1 || m > 12) throw new Error("no such month"); return monthdays(y, m); },
    leap: (y) => leap(want(y, "number")),
    minutes: (s) => { const r = /^(\d+):(\d\d)$/.exec(text(s)); return r ? whole(Number(r[1]) * 60 + Number(r[2])) : null; },
    clock: (n) => { want(n, "number"); return two(Math.floor(n / 60)) + ":" + two(n - 60 * Math.floor(n / 60)); },
  };
  const nat = Object.create(null);
  for (const n of Object.keys(lib)) nat[n] = new Fn(null, null, null, lib[n]);
  for (const [a, n] of [["append", "push"], ["contains", "has"], ["includes", "has"], ["indexOf", "find"], ["startswith", "starts"], ["endswith", "ends"], ["items", "entries"]]) nat[a] = nat[n];
  // a scope belongs to a function (fun) or to one pass of a for loop
  const scope = (up, fun) => ({ up, fun, vars: new Map() });
  const find = (s, n) => { for (; s; s = s.up) if (s.vars.has(n)) return s.vars; return null; };
  const home = (s) => { while (!s.fun) s = s.up; return s.vars; };
  const declare = (s, n, v) => { while (!s.fun && !s.vars.has(n)) s = s.up; s.vars.set(n, v); };
  const bind = (p, v, put) => {
    if (!p.xs) { put(p.n, v); return; }
    if (v !== null) want(v, "list", "text");
    p.xs.forEach((q, j) => bind(q, at(v, j), put));
  };
  const top = scope(null, true), fns = Object.create(null);
  for (const n of Object.keys(parsed.fns)) fns[n] = new Fn(parsed.fns[n].args, parsed.fns[n].body, top, null);
  const named = (n) => { const f = fns[n] || nat[n]; if (!f) throw new Error(`no name ${n}`); return f; };
  const callee = (n, s) => { const h = find(s, n), v = h ? h.get(n) : null; return v instanceof Fn ? v : named(n); };
  function apply(f, xs) {
    if (!(f instanceof Fn)) throw new Error("expected a function");
    if (f.native) {
      if (xs.length < f.native.length) throw new Error(`a built-in takes at least ${f.native.length} values`);
      const r = f.native(...xs);
      return r === undefined ? null : r;
    }
    if (++depth > 400) throw new Error("too deep");
    const s = scope(f.up, true);
    f.args.forEach((p, j) => bind(p, j < xs.length ? xs[j] : null, (n, v) => s.vars.set(n, v)));
    const r = exec(f.body, s); depth--;
    return r && r.k === "return" ? r.v : null;
  }
  function back(f, ...xs) { return apply(f, f instanceof Fn && f.native ? xs.slice(0, f.native.length || 1) : xs); }
  // a negative number written literally counts from the end of a list or text
  function idx(node, s, a) {
    if ((typeof a === "string" || Array.isArray(a)) && node.k === "neg" && node.a.k === "lit" && typeof node.a.v === "number") return a.length - node.a.v;
    return ev(node, s);
  }
  function hold(node, s, make) {
    let v = ev(node, s);
    if (v === null && node.k === "at") { v = make(); store(node, s, () => v); }
    return v;
  }
  function store(to, s, f) {
    if (to.k === "var") {
      const h = find(s, to.n), v = f(h ? h.get(to.n) : null);
      (h || home(s)).set(to.n, v);
      return;
    }
    const a = want(hold(to.a, s, () => new Map()), "list", "map"), i = idx(to.i, s, a), v = f(at(a, i));
    if (a instanceof Map) a.set(realKey(i), v);
    else if (i === a.length) a.push(v);
    else a[place(a, i)] = v;
  }
  function arith(op, a, b) {
    if (op === "+") {
      if (a === null) return Array.isArray(b) ? b.slice() : b;
      if (b === null) return Array.isArray(a) ? a.slice() : a;
      if (typeof a === "string" || typeof b === "string") return str(a) + str(b);
      if (Array.isArray(a) && Array.isArray(b)) { spend((a.length + b.length) >> 3); return a.concat(b); }
    }
    a = want(a ?? 0, "number"); b = want(b ?? 0, "number");
    switch (op) {
      case "+": return whole(a + b);
      case "-": return whole(a - b);
      case "*": return whole(a * b);
      case "/": if (!b) throw new Error("division by zero"); return whole(Math.floor(a / b));
      case "%": if (!b) throw new Error("division by zero"); return whole(a - b * Math.floor(a / b));
    }
    throw new Error(`no operator ${op}`);
  }
  function test(op, a, b) {
    if (op === "==") return same(a, b);
    if (op === "!=") return !same(a, b);
    if (op === "in") return lib.has(b, a);
    if (op === "!in") return !lib.has(b, a);
    if (a === null || b === null) return false;
    if (kind(a) !== kind(b)) throw new Error(`${op} on ${kind(a)} and ${kind(b)}`);
    const c = compare(a, b);
    return op === "<" ? c < 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : c >= 0;
  }
  function ev(e, s) {
    if (--fuel < 0) throw new Error("too long");
    switch (e.k) {
      case "lit": return e.v;
      case "var": { const h = find(s, e.n); return h ? h.get(e.n) : named(e.n); }
      case "list": return e.xs.map((x) => ev(x, s));
      case "map": return new Map(e.xs.map(([k, x]) => [realKey(ev(k, s)), ev(x, s)]));
      case "lam": return new Fn(e.args, e.body, s, null);
      case "neg": return whole(-want(ev(e.a, s) ?? 0, "number"));
      case "not": return !truth(ev(e.a, s));
      case "cond": return truth(ev(e.c, s)) ? ev(e.a, s) : ev(e.b, s);
      case "at": { const a = ev(e.a, s); return at(a, idx(e.i, s, a)); }
      case "cut": { const a = ev(e.a, s); return lib.slice(a, ...e.xs.map((x) => idx(x, s, a))); }
      case "chain": {
        let a = ev(e.a, s);
        for (const [op, n] of e.rest) { const b = ev(n, s); if (!test(op, a, b)) return false; a = b; }
        return true;
      }
      case "call": {
        const f = callee(e.f, s);
        if (f === nat.push && e.xs.length > 0 && e.xs[0].k === "at") {
          const l = hold(e.xs[0], s, () => []);
          return apply(f, [l, ...e.xs.slice(1).map((x) => ev(x, s))]);
        }
        if (f === nat.slice && e.xs.length > 0) {
          const a = ev(e.xs[0], s);
          return lib.slice(a, ...e.xs.slice(1).map((x) => idx(x, s, a)));
        }
        return apply(f, e.xs.map((x) => ev(x, s)));
      }
    }
    if (e.op === "&&") return truth(ev(e.a, s)) && truth(ev(e.b, s));
    if (e.op === "||") { const a = ev(e.a, s); return truth(a) ? a : ev(e.b, s); }
    if (e.op === "??") { const a = ev(e.a, s); return a === null ? ev(e.b, s) : a; }
    const a = ev(e.a, s), b = ev(e.b, s);
    return arith(e.op, a, b);
  }
  function exec(body, s) {
    for (const x of body) {
      if (--fuel < 0) throw new Error("too long");
      let r = null;
      if (x.k === "let") bind(x.p, ev(x.e, s), (n, v) => declare(s, n, v));
      else if (x.k === "do") {
        const v = ev(x.e, s);
        if (x.e.k === "call" && x.e.xs.length > 0 && Array.isArray(v)) {
          const f = callee(x.e.f, s);
          if (f === nat.sort || f === nat.reverse) {
            const l = ev(x.e.xs[0], s);
            if (Array.isArray(l)) v.forEach((y, j) => { l[j] = y; });
          }
        }
      }
      else if (x.k === "return") return { k: "return", v: ev(x.e, s) };
      else if (x.k === "break" || x.k === "continue") return x;
      else if (x.k === "if") r = exec(truth(ev(x.c, s)) ? x.a : x.b, s);
      else if (x.k === "set") {
        if (x.to.k === "list") {
          const vs = want(ev(x.e, s), "list").slice();
          const spread = (to, v) => { if (to.k === "list") to.xs.forEach((t, j) => spread(t, at(v, j))); else store(to, s, () => v); };
          spread(x.to, vs);
        } else store(x.to, s, (old) => (x.op ? arith(x.op, old, ev(x.e, s)) : ev(x.e, s)));
      } else if (x.k === "for") {
        const over = ev(x.e, s);
        const its = x.p.xs && over instanceof Map ? lib.entries(over) : [...items(over)];
        for (const it of its) {
          const t = scope(s, false);
          bind(x.p, it, (n, v) => t.vars.set(n, v));
          r = exec(x.b, t);
          if (r && r.k !== "continue") break;
        }
        if (r && r.k !== "return") r = null;
      } else if (x.k === "while") {
        while (truth(ev(x.c, s))) { r = exec(x.b, s); if (r && r.k !== "continue") break; }
        if (r && r.k !== "return") r = null;
      }
      if (r) return r;
    }
    return null;
  }
  if (!fns.main) throw new Error("no main");
  exec(parsed.globals, top);
  const given = inside(input);
  return outside(apply(fns.main, fns.main.args.length > 1 && Array.isArray(given) ? given : [given]));
}
```

Notes from its designer:
- LAYOUT. Teach this as part of every program, though the interpreter does not check it. Start with `#` lines: `# rules:` with one line per rule of the task, saying what changes AND what stays unchanged, copying exact words such as "more than", "at least", "in a row"; `# state:` with each variable, its start value and the only events that change or reset it; `# edges:` with empty input, ties, the last item, exact limits; `# trace:` with one example followed step by step to its answer. Then the code. If the trace disagrees with a rule, write the corrected rule on the next `#` line before coding. `#` and `//` both start a comment that runs to the end of the line.
- Top level holds only `fn name(a, b) { ... }` and `let NAME = value` (globals, visible in all functions). `main` takes the input and returns the answer. A function without `return` gives null. Functions may be defined inside functions.
- Semicolons are optional at a line end or before `}`. Two statements on one line need `;`. An opening `(` or `[` that continues an expression must be on the same line as what it follows.
- Names: `let x = e` or just `x = e`. A variable lives in the whole function; a second `let x`, even in an inner block, changes the same x. Loop variables and parameters are the exception: they live only in their loop or function. Reading a name never set is an error.
- Statements: `if c { } else if d { } else { }`, `while c { }`, `for x in e { }`, `break`, `continue`, `return e`. `+= -= *= /= %=`, and `x++`, `x--` as statements only. Swap: `[a, b] = [b, a]` or `xs[i], xs[j] = xs[j], xs[i]`.
- `for x in e`: list items, text characters, map keys, or 0 to n-1 for a number; null loops zero times. The items are fixed at the start. `for a, b in e` UNPACKS each item, which must be a list such as [name, points]; on a map it gives key, value. For positions use `for i, x in enumerate(xs)`. Nested: `for i, [a, b] in enumerate(xs)`. `let [a, b] = pair` also works. There is no C-style for; use `range(a, b)` (b excluded), `range(a, b, -1)`, or `while`.
- Small functions: `x => x[1] * 2`, `(a, b) => a + b`, `([name, n]) => n`, `x => { ...; return y }`. A `{` after `=>` is always a block; for a map write `x => ({a: x})`. Functions can be passed by name.
- Values: whole number, text ("..." or '...', escapes \n \t \\ \" \'), true, false, null, list, map. No decimals.
- Map literals: `{name: 1}` and `{"name": 1}` both use the text "name" as key. This is different from the old core. For the value of a variable as key write `{[k]: 1}` or `m[k] = 1`. `m.name` is `m["name"]`. Keys may be numbers, texts or lists: `seen[[r, c]] = true`. 1 and "1" are different keys, and input map keys are always texts.
- Missing: reading an absent key, any position outside a list or text, or an index on null or a number gives null. A computed negative index gives null; only a negative number written literally counts from the end: `xs[-1]` is the last item, `s[:-1]` drops the last character. Slices are `x[a:b]`, b excluded, clamped to the ends.
- null in `+` gives the other side; in `- * / %` it counts as 0. So `m[k] += 1`, `m[k] += "x"` and `push(m[k], x)` work for a new key, as does `m[a][b] += 1`. `< <= > >=` with null are false. Do not use null as a real value where 0 is meant: return `m[k] ?? 0`.
- Writing `xs[i] = v` needs i inside the list, or exactly len, which appends; further out is an error. Text cannot be changed in place.
- Lists and maps are SHARED by assignment, storing and passing. Use `copy(x)` (deep) for a snapshot, for example for undo.
- Operators, loosest first: `c ? a : b`; `??` (right side only if the left is null); `||` or `or`; `&&` or `and`; `!` or `not`; `== != < <= > >= in`, `not in`; `+ -`; `* / %`; unary `-`; index, call, dot. `!a == b` means `!(a == b)`. `a <= x < b` works as in mathematics.
- False in conditions: false, null, 0, "", empty list, empty map. `&&` always gives true or false; `a || b` gives a if a counts as true, else b. When 0 is a real stored value, test `!= null`.
- `==` compares lists and maps by content. Order comparisons need the same kind; text is by character code (A-Z before a-z); lists compare item by item. `+` with a text on either side makes text; list + list makes a new list. `/` rounds down and `%` takes the sign of the right side. Division by zero is an error, so test first.
- `x.f(y)` is the same as `f(x, y)` for every function. Your own function replaces a built-in of the same name.
- Built-ins on lists: len, push(l,x) (append is the same), pop(l) last or null if empty, shift(l) first or null if empty, insert(l,i,x), remove(l,i) by POSITION, sort, reverse, unique, sum(l) or sum(l,f), min and max of a list or of several arguments (null if empty, nulls skipped), min(l,f) and max(l,f) giving the ITEM with the least or greatest f, first one on ties, map(l,f), filter(l,f), reduce(l,f,start), any(l,f), all(l,f), count(l, value or f), find(l, value or f) giving the position or -1, has(l,x) same as `x in l`, enumerate, zip(a,b), group(l,f) giving a map from f(x) to the list of items, range, copy.
- `sort(l)` is stable and returns a NEW list; written alone as a statement, `sort(l)` or `reverse(l)` changes l itself. `sort(l, x => [-x.points, x.name])` sorts by keys, first key first. Minus gives descending numbers; `desc(v)` gives descending order for texts too. A two-parameter function is taken as a comparison (a-b, or true if a goes first).
- Maps: keys(m), values(m), entries(m) as [key, value] pairs, has(m,k) same as `k in m`, get(m,k,default), remove(m,k), len(m). Maps keep insertion order.
- Text: str(v), int(t) (spaces at the ends and a sign allowed; NULL if it is not a whole number), split(t, sep), split(t) on runs of spaces without empty pieces, join(l, sep) (numbers allowed), chars(t), slice(t,a,b), replace(t,a,b) every occurrence, upper, lower, trim, starts(t,p), ends(t,p), find(t,p), count(t,p), repeat(t,n), pad(v,w) zeros on the left, pad(v,w," "), padr(v,w) spaces on the right, isdigit, isalpha, isalnum, isupper, islower, isspace (true if the text is not empty and all its characters fit; false for null), ord, chr. split("", ",") is [""].
- kind(v) gives "null", "bool", "number", "text", "list", "map" or "function". Use it when items can be of several kinds.
- Numbers: abs, min, max. To round up for b > 0: `(a + b - 1) / b`.
- Dates: days("2024-03-01") or days(y,m,d) gives a day number (null if there is no such date); subtract two for the days between. date(n) gives "YYYY-MM-DD", ymd(n or text) gives [y,m,d], weekday(n or text) is 1 Monday to 7 Sunday, monthdays(y,m), leap(y). Times: minutes("09:30") is 570, clock(570) is "09:30" (no wrap at 24 hours, use `% 1440`).
- Limits: about 3 million steps and 400 nested calls. For large searches use a list as a queue with a moving head instead of recursion.
- Still errors: arithmetic on text other than `+`, ordering a number against a text, calling an unknown function, too few arguments to a built-in, numbers beyond about 9e15. Your own functions get null for missing arguments.
- Reserved words: fn let if else for in while return break continue true false null and or not.

# The three programs

## podium
Input: a list of [name, points]. Add up the points of each name. Leave out names whose total is zero or less. Return a list of [name, total], highest total first; equal totals in alphabetical order of name.
```
# rules:
#   add up the points of each name
#   total zero or less: leave the name out
#   order: highest total first; equal totals by name, a to z
# state: totals = map from name to sum, empty at the start, changed by every item
# edges: empty input gives []; a total of exactly 0 is left out
# trace: [["b",2],["a",2],["c",1],["c",-1]] -> b 2, a 2, c 0 -> drop c -> [["a",2],["b",2]]
fn main(input) {
  let totals = {}
  for name, points in input {
    totals[name] += points
  }
  let rows = filter(entries(totals), row => row[1] > 0)
  return sort(rows, row => [-row[1], row[0]])
}
```

## gate
Input: a list of texts, each "coin", "push" or "kick". A gate starts locked. "coin" on a locked gate unlocks it; on an unlocked gate the coin is wasted. "push" on an unlocked gate lets one person in and locks it; on a locked gate nothing happens. Two "kick"s in a row, with nothing between them, break the gate, and everything after that is ignored. Return {"in": people let in, "wasted": coins wasted, "broken": true or false}.
```
# rules:
#   coin, locked: unlock. coin, unlocked: wasted + 1, stays unlocked
#   push, unlocked: people + 1, then lock. push, locked: nothing changes
#   kick right after a kick: broken, everything after is ignored
#   a single kick changes nothing else; any coin or push between two kicks separates them
# state: locked = true; people = 0; wasted = 0; broken = false
#   last = the event just before this one, null at the start, set by every event
# edges: empty input gives zeros and false
# trace: coin (unlocked), coin (wasted 1), push (people 1, locked), kick, kick (broken)
#   -> in 1, wasted 1, broken true
fn main(input) {
  let locked = true
  let people = 0
  let wasted = 0
  let broken = false
  let last = null
  for event in input {
    if event == "coin" {
      if locked { locked = false } else { wasted += 1 }
    } else if event == "push" {
      if not locked {
        people += 1
        locked = true
      }
    } else if event == "kick" and last == "kick" {
      broken = true
      break
    }
    last = event
  }
  return {"in": people, "wasted": wasted, "broken": broken}
}
```

## unpack
Input: a text such as "3a2bc". A whole number before a letter repeats that letter that many times; a letter with no number stands once. Numbers can have several digits, and 0 drops the letter. Return the unpacked text, or null if the text ends in a digit.
```
# rules:
#   digits collect into one number, which can be several digits long
#   letter with a number before it: repeat it that many times; 0 drops it
#   letter with no number before it: once
#   text ends in a digit: the answer is null
# state: digits = "" (grows on a digit, back to "" after every letter); out = ""
# edges: empty text gives ""; "0" is a number, not a missing one, so test digits == ""
# trace: "3a2bc" -> 3, a: "aaa" -> 2, b: "aaabb" -> c alone: "aaabbc"
fn main(input) {
  let out = ""
  let digits = ""
  for c in input {
    if isdigit(c) {
      digits += c
    } else {
      let times = digits == "" ? 1 : int(digits)
      out += repeat(c, times)
      digits = ""
    }
  }
  return digits == "" ? out : null
}
```

Write only the primer.
