// The core: the smallest executable language with state, conditions, loops, names and functions.
// run(program, input) returns the program's answer or throws. Plain JavaScript, no imports.
function lex(src) {
  const out = [], re = /\s+|\/\/[^\n]*|("(?:[^"\\\n]|\\["\\n])*")|(\d+)|([A-Za-z_]\w*)|(==|!=|<=|>=|&&|\|\||[-+*\/%<>=!()[\]{},;:])/y;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex, m = re.exec(src);
    if (!m) throw new Error("bad character at " + JSON.stringify(src.slice(at, at + 12)));
    if (m[1] !== undefined) out.push({ t: "lit", v: JSON.parse(m[1]) });
    else if (m[2] !== undefined) out.push({ t: "lit", v: Number(m[2]) });
    else if (m[3] !== undefined) out.push({ t: "name", v: m[3] });
    else if (m[4] !== undefined) out.push({ t: "op", v: m[4] });
  }
  out.push({ t: "end", v: "the end" });
  return out;
}
const WORDS = ["fn", "let", "if", "else", "for", "in", "while", "return", "break", "continue", "true", "false", "null"];
const LEVELS = [["||"], ["&&"], ["==", "!=", "<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
function parse(src) {
  const toks = lex(src); let i = 0;
  const is = (v) => toks[i].t !== "lit" && toks[i].v === v;
  const eat = (v) => is(v) && (i++, true);
  const need = (v) => { if (!eat(v)) throw new Error(`expected ${v} before ${toks[i].v}`); };
  const name = () => { const k = toks[i++]; if (k.t !== "name" || WORDS.includes(k.v)) throw new Error(`expected a name, not ${k.v}`); return k.v; };
  const list = (end, item) => { const xs = []; while (!eat(end)) { xs.push(item()); if (!eat(",")) { need(end); break; } } return xs; };
  function expr(level = 0) {
    if (level === LEVELS.length) return unary();
    let a = expr(level + 1);
    while (toks[i].t === "op" && LEVELS[level].includes(toks[i].v)) a = { k: "bin", op: toks[i++].v, a, b: expr(level + 1) };
    return a;
  }
  function unary() {
    if (eat("-")) return { k: "neg", a: unary() };
    if (eat("!")) return { k: "not", a: unary() };
    let e = atom();
    while (eat("[")) { e = { k: "at", a: e, i: expr() }; need("]"); }
    return e;
  }
  function atom() {
    if (toks[i].t === "lit") return { k: "lit", v: toks[i++].v };
    if (eat("(")) { const e = expr(); need(")"); return e; }
    if (eat("[")) return { k: "list", xs: list("]", () => expr()) };
    if (eat("{")) return { k: "map", xs: list("}", () => { const a = expr(); need(":"); return [a, expr()]; }) };
    for (const [w, v] of [["true", true], ["false", false], ["null", null]]) if (eat(w)) return { k: "lit", v };
    const n = name();
    return eat("(") ? { k: "call", f: n, xs: list(")", () => expr()) } : { k: "var", n };
  }
  function block() { need("{"); const b = []; while (!eat("}")) b.push(statement()); return b; }
  function branch() { need("if"); const c = expr(), a = block(); return { k: "if", c, a, b: eat("else") ? (is("if") ? [branch()] : block()) : [] }; }
  function statement() {
    if (eat("let")) { const n = name(); need("="); const e = expr(); need(";"); return { k: "let", n, e }; }
    if (is("if")) return branch();
    if (eat("for")) { const n = name(); need("in"); const e = expr(); return { k: "for", n, e, b: block() }; }
    if (eat("while")) { const c = expr(); return { k: "while", c, b: block() }; }
    if (eat("return")) { const e = is(";") ? { k: "lit", v: null } : expr(); need(";"); return { k: "return", e }; }
    for (const w of ["break", "continue"]) if (eat(w)) { need(";"); return { k: w }; }
    const e = expr();
    if (eat("=")) { if (e.k !== "var" && e.k !== "at") throw new Error("cannot assign to that"); const v = expr(); need(";"); return { k: "set", to: e, e: v }; }
    need(";"); return { k: "do", e };
  }
  const fns = Object.create(null);
  while (toks[i].t !== "end") {
    need("fn"); const n = name(); need("(");
    if (fns[n]) throw new Error(`${n} is defined twice`);
    fns[n] = { args: list(")", name), body: block() };
  }
  return fns;
}
function run(program, input) {
  const fns = parse(program); let fuel = 2000000, depth = 0;
  const kind = (v) => (v === null ? "null" : Array.isArray(v) ? "list" : v instanceof Map ? "map" : typeof v === "string" ? "text" : typeof v === "boolean" ? "bool" : "number");
  const want = (v, ...ks) => { if (!ks.includes(kind(v))) throw new Error(`expected ${ks.join(" or ")}, got ${kind(v)}`); return v; };
  const inside = (v) => (Array.isArray(v) ? v.map(inside) : v && typeof v === "object" ? new Map(Object.entries(v).map(([k, x]) => [k, inside(x)])) : v);
  const outside = (v) => (Array.isArray(v) ? v.map(outside) : v instanceof Map ? Object.fromEntries([...v].map(([k, x]) => [k, outside(x)])) : v);
  const same = (a, b) => a === b || (kind(a) === kind(b) && (Array.isArray(a) ? a.length === b.length && a.every((x, i) => same(x, b[i])) : a instanceof Map && a.size === b.size && [...a].every(([k, x]) => b.has(k) && same(x, b.get(k)))));
  const whole = (n) => { if (!Number.isSafeInteger(n)) throw new Error("not a whole number"); return n === 0 ? 0 : n; };
  const place = (l, i) => { want(i, "number"); if (i < 0 || i >= l.length) throw new Error(`no place ${i} in ${l.length}`); return i; };
  const lib = {
    len: (x) => (want(x, "list", "text", "map") instanceof Map ? x.size : x.length),
    push: (l, x) => { want(l, "list").push(x); return null; },
    remove: (x, k) => { if (want(x, "list", "map") instanceof Map) { const v = x.get(k) ?? null; x.delete(k); return v; } return x.splice(place(x, k), 1)[0]; },
    keys: (m) => [...want(m, "map").keys()],
    str: (n) => String(want(n, "number", "text")),
    int: (s) => { if (!/^-?\d+$/.test(want(s, "text"))) throw new Error("not a number"); return whole(Number(s)); },
  };
  const scope = (up) => ({ up, vars: new Map() });
  const find = (s, n) => { for (; s; s = s.up) if (s.vars.has(n)) return s.vars; throw new Error(`no name ${n}`); };
  function call(n, xs) {
    if (!fns[n]) { if (!Object.hasOwn(lib, n)) throw new Error(`no function ${n}`); if (xs.length !== lib[n].length) throw new Error(`${n} takes ${lib[n].length}`); return lib[n](...xs); }
    if (xs.length !== fns[n].args.length) throw new Error(`${n} takes ${fns[n].args.length}`);
    if (++depth > 400) throw new Error("too deep");
    const s = scope(null); fns[n].args.forEach((a, i) => s.vars.set(a, xs[i]));
    const r = exec(fns[n].body, s); depth--;
    return r && r.k === "return" ? r.v : null;
  }
  function ev(e, s) {
    if (--fuel < 0) throw new Error("too long");
    switch (e.k) {
      case "lit": return e.v;
      case "var": return find(s, e.n).get(e.n);
      case "list": return e.xs.map((x) => ev(x, s));
      case "map": return new Map(e.xs.map(([k, x]) => [want(ev(k, s), "text", "number"), ev(x, s)]));
      case "neg": return whole(-want(ev(e.a, s), "number"));
      case "not": return !want(ev(e.a, s), "bool");
      case "call": return call(e.f, e.xs.map((x) => ev(x, s)));
      case "at": { const a = want(ev(e.a, s), "list", "text", "map"), i = ev(e.i, s); return a instanceof Map ? (a.has(i) ? a.get(i) : null) : a[place(a, i)]; }
    }
    if (e.op === "&&") return want(ev(e.a, s), "bool") && want(ev(e.b, s), "bool");
    if (e.op === "||") return want(ev(e.a, s), "bool") || want(ev(e.b, s), "bool");
    const a = ev(e.a, s), b = ev(e.b, s);
    if (e.op === "==") return same(a, b);
    if (e.op === "!=") return !same(a, b);
    if (kind(a) !== kind(b)) throw new Error(`${e.op} on ${kind(a)} and ${kind(b)}`);
    want(a, ...(["+", "<", "<=", ">", ">="].includes(e.op) ? ["number", "text"] : ["number"]));
    switch (e.op) {
      case "+": return typeof a === "string" ? a + b : whole(a + b);
      case "-": return whole(a - b);
      case "*": return whole(a * b);
      case "/": if (!b) throw new Error("division by zero"); return whole(Math.floor(a / b));
      case "%": if (!b) throw new Error("division by zero"); return whole(a - b * Math.floor(a / b));
      case "<": return a < b;
      case "<=": return a <= b;
      case ">": return a > b;
      case ">=": return a >= b;
    }
  }
  function exec(body, up) {
    const s = scope(up);
    for (const x of body) {
      if (--fuel < 0) throw new Error("too long");
      let r = null;
      if (x.k === "let") s.vars.set(x.n, ev(x.e, s));
      else if (x.k === "do") ev(x.e, s);
      else if (x.k === "return") return { k: "return", v: ev(x.e, s) };
      else if (x.k === "break" || x.k === "continue") return x;
      else if (x.k === "if") r = exec(want(ev(x.c, s), "bool") ? x.a : x.b, s);
      else if (x.k === "set") {
        if (x.to.k === "var") { const v = ev(x.e, s); find(s, x.to.n).set(x.to.n, v); continue; }
        const a = want(ev(x.to.a, s), "list", "map"), i = ev(x.to.i, s), v = ev(x.e, s);
        if (a instanceof Map) a.set(want(i, "text", "number"), v); else a[place(a, i)] = v;
      } else if (x.k === "for") {
        const over = want(ev(x.e, s), "list", "text", "map", "number");
        const items = kind(over) === "number" ? Array.from({ length: Math.max(0, over) }, (_, i) => i) : over instanceof Map ? [...over.keys()] : [...over];
        for (const it of items) { const t = scope(s); t.vars.set(x.n, it); r = exec(x.b, t); if (r && r.k !== "continue") break; }
        if (r && r.k !== "return") r = null;
      } else if (x.k === "while") {
        while (want(ev(x.c, s), "bool")) { r = exec(x.b, s); if (r && r.k !== "continue") break; }
        if (r && r.k !== "return") r = null;
      }
      if (r) return r;
    }
    return null;
  }
  if (!fns.main) throw new Error("no main");
  return outside(call("main", [inside(input)]));
}
