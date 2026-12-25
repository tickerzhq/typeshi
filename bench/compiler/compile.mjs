// Compiles a tock program to Rust. The parser is the interpreter's own, so both read a program the same way.
//   rust(interpreterSource, program) gives the Rust source of a program on rt.rs. It throws when the program does not parse.
// Steps are counted as the interpreter counts them, but added up beforehand for each stretch of code that always runs whole.
const parsers = new Map();
/** The parser inside an interpreter's source, run in a context of its own. */
export function parserOf(source, vm) {
  if (!parsers.has(source)) { const c = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } }); vm.runInContext(source, c, { timeout: 4000 }); parsers.set(source, (p) => { c.__p = p; return JSON.parse(vm.runInContext("JSON.stringify(parse(__p), (k, v) => (k === 'v' && typeof v === 'number' && !Number.isSafeInteger(v) ? { big: String(v) } : v))", c, { timeout: 4000 })); }); }
  return parsers.get(source);
}
const NAT = "len push pop shift insert remove keys values entries has get str int kind isdigit isalpha isalnum isupper islower isspace ord chr split tokens join chars slice replace upper lower trim starts ends find count sum min max abs range grid map filter reduce any all unique enumerate zip reverse sort desc group repeat pad padr copy days ymd date weekday monthdays leap minutes clock".split(" ");
const NEEDS = { push: 2, insert: 3, remove: 2, has: 2, get: 2, replace: 3, starts: 2, ends: 2, find: 2, count: 2, min: 0, max: 0, grid: 2, map: 2, filter: 2, reduce: 2, zip: 2, group: 2, repeat: 2, pad: 2, padr: 2, monthdays: 2 };
const ALIAS = { append: "push", contains: "has", includes: "has", indexOf: "find", startswith: "starts", endswith: "ends", items: "entries" };
const nativeOf = (n) => { const m = Object.hasOwn(ALIAS, n) ? ALIAS[n] : n; return NAT.includes(m) ? m : null; };
const BIN = { "+": "add", "-": "sub", "*": "mul", "/": "div", "%": "rem" }, TEST = { "<": "lt", "<=": "le", ">": "gt", ">=": "ge" };
const CHANGES = new Set(["remove", "pop", "shift", "insert", "sort", "reverse"]);
const names = (p) => (p.xs ? p.xs.flatMap(names) : [p.n]), isNeg = (e) => e.k === "neg" && e.a.k === "lit" && typeof e.a.v === "number";

export function rust(ast) {
  let id = 0; const fresh = (s = "t") => `${s}${++id}`, out = [];
  ast.mains.forEach((fns, m) => out.push(oneMain(fns, ast.globals, m)));
  const s = (x) => JSON.stringify(JSON.stringify(x)).replace(/[\u007f-\uffff]/g, (c) => c).replace(/\\u([0-9a-f]{4})/g, "\\u{$1}").replace(/\\b/g, "\\u{8}").replace(/\\f/g, "\\u{c}");
  return `use crate::rt::*;\n${out.join("\n")}\npub static PROGRAM: Program = Program { mains: &[${ast.mains.map((_, m) => `main${m}`).join(", ")}], examples: &[${ast.mains.length > 1 ? ast.examples.map((x) => `(${s(x.given)}, ${s(x.answer)})`).join(", ") : ""}] };\n`;

  function oneMain(fns, globals, m) {
    const code = [], has = (n) => Object.hasOwn(fns, n), fnName = (n) => `f${m}_${n}`;
    // ---- where names live. A frame is a function, one pass of a loop, or the top. `cell` names are shared with a function inside.
    const captured = new Set();
    let emit; // the first pass only finds what is captured
    const frame = (kind, up, ns, key) => ({ kind, up, key, vars: new Map(ns.map((n) => [n, { n, key: `${key}/${n}`, id: `v${++id}_${n}` }])) });
    /** Names a function body may give a value to in the function itself. */
    function declared(body, loops = []) {
      const ns = new Set(), go = (b, inner) => { for (const x of b) {
        if (x.k === "let") for (const n of names(x.p)) { if (!inner.includes(n)) ns.add(n); }
        else if (x.k === "set") { const t = (e) => { if (e.k === "list") e.xs.forEach(t); else base(e); }, base = (e) => { if (e.k === "var") { if (!inner.includes(e.n)) ns.add(e.n); } else if (e.k === "at") base(e.a); }; t(x.to); }
        else if (x.k === "if") { go(x.a, inner); go(x.b, inner); } else if (x.k === "while") go(x.b, inner);
        else if (x.k === "for") go(x.b, [...inner, ...names(x.p), ...(x.at ? [x.at] : [])]);
        exprs(x, (e) => { if (e.k === "call" && e.xs[0]?.k === "at") { let a = e.xs[0]; while (a.k === "at") a = a.a; if (a.k === "var" && !inner.includes(a.n)) ns.add(a.n); } });
      } }; go(body, loops); return [...ns];
    }
    /** Every expression of a statement itself, not of the statements or functions in it. */
    function exprs(x, f) { const go = (e) => { if (!e || typeof e !== "object") return; if (Array.isArray(e)) return e.forEach(go); if (e.k === "lam") return; if (e.k) f(e); for (const [k, v] of Object.entries(e)) if (k !== "k" && k !== "p" && k !== "v") go(v); }; for (const k of ["e", "c", "to"]) go(x[k]); }
    /** Whether anything under a statement list could change a list in place. */
    function quiet(b) { let ok = true; const go = (o) => { if (!ok || !o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(go); if (o.k === "set") { const t = (e) => { if (e.k === "at") ok = false; else if (e.k === "list") e.xs.forEach(t); }; t(o.to); } if (o.k === "lam") ok = false; if (o.k === "call") { const n = nativeOf(o.f); if (has(o.f) || !n || CHANGES.has(n) || (n === "push" && o.xs[0]?.k === "at")) ok = false; } for (const v of Object.values(o)) if (typeof v === "object") go(v); }; go(b); return ok; }

    /** One Rust function being written: its frames, what it needs from outside, and the steps of the stretch being written. */
    function writer(up, isTop) {
      const w = { up, env: new Map(), cost: 0, isTop };
      /** Rust for the place of a variable, from this function. */
      w.place = (v, fr) => {
        if (fr.kind === "top") return `G${m}_${v.n}`;
        if (fr.writer === w) return captured.has(v.key) ? `*${v.id}` : v.id;
        captured.add(v.key); return `*${w.outer(v, fr)}`;
      };
      /** Rust for the pointer to a variable of a function further out. */
      w.outer = (v, fr) => { if (fr.writer === w) { captured.add(v.key); return v.id; } if (!w.env.has(v.key)) w.env.set(v.key, { i: w.env.size, v, fr }); return `(*env.add(${w.env.get(v.key).i}))`; };
      return w;
    }
    const seg = (w, f) => { const was = w.cost; w.cost = 0; const s = f(), c = w.cost; w.cost = was; return [s, c]; };
    const paid = (w, f) => { const [s, c] = seg(w, f); return c ? `{ spend(${c}); ${s} }` : s; };
    /** The frames a name may be found in, from inside out, up to the first where it surely has a value. */
    function homes(n, fr, sure) { const xs = []; for (let f = fr; f; f = f.up) { const v = f.vars.get(n); if (!v) continue; const set = f.kind === "for" || v.arg || sure.has(v.key); xs.push({ v, f, set }); if (set) break; } return xs; }
    function read(n, c) {
      const hs = homes(n, c.fr, c.sure), last = hs.at(-1)?.set ? null : named(n);
      return hs.reduceRight((rest, h) => (h.set ? c.w.place(h.v, h.f) : `match ${c.w.place(h.v, h.f)} { V::Unset => ${rest}, v => v }`), last);
    }
    function named(n) { if (has(n)) return `V::Fun(&F${m}_${n})`; const k = nativeOf(n); return k ? `native(${NAT.indexOf(k)})` : `stop("no such name")`; }
    /** A write to a variable that may not have a value yet: the nearest that has one, or else the function's own. */
    function write(n, c, value, op) {
      const hs = homes(n, c.fr, c.sure); let own = c.fr; while (own.kind === "for") own = own.up;
      const mine = own.vars.get(n); if (!hs.at(-1)?.set && !hs.some((h) => h.f === own) && mine) hs.push({ v: mine, f: own });
      const to = (h) => { const p = c.w.place(h.v, h.f); return op ? value(p, h) : `${p} = ${value()};`; };
      if (hs.length === 1 || hs[0].set) { const h = hs[0]; if (h.f === own || h.set) return to(h); }
      // several places: which one is decided first, as the interpreter does
      const v = fresh(), p = fresh("p"), home = `&raw mut ${c.w.place(mine ?? hs.at(-1).v, mine ? own : hs.at(-1).f)}`;
      const pick = hs.reduceRight((rest, h) => { const q = c.w.place(h.v, h.f); return h.set ? `&raw mut ${q}` : `if !matches!(${q}, V::Unset) { &raw mut ${q} } else { ${rest} }`; }, home);
      return `{ let ${p}: *mut V = ${pick}; let ${v} = ${op ? op(`(match *${p} { V::Unset => V::Null, v => v })`) : value()}; *${p} = ${v}; }`;
    }
    const declareAt = (n, c) => { let f = c.fr; while (f.kind === "for" && !f.vars.has(n)) f = f.up; return f; };
    const declare = (n, c, value) => { const f = declareAt(n, c), v = f.vars.get(n), s = `${c.w.place(v, f)} = ${value};`; c.sure.add(v.key); return s; };

    const text = (s) => { const u = [...Array(s.length)].map((_, i) => s.charCodeAt(i)); if (u.some((x) => x > 255)) return `from_units(&[${u.join(", ")}])`; return `lit(&[${u.join(", ")}])`; };
    const literal = (v) => (v === null ? "V::Null" : typeof v === "boolean" ? `V::Bool(${v})` : typeof v === "string" ? text(v) : typeof v === "object" ? big(v.big) : `V::Num(${v})`);
    function big(s) { const n = BigInt(Number(s)); if (n >= 2n ** 62n) throw new Error("a number this large is not compiled"); return `V::Num(${n})`; }
    /** An index: a negative number written out counts from the end, and then costs nothing. */
    const index = (e, a, c) => (isNeg(e) ? `from_end(${a}, ${e.a.v})` : ex(e, c));

    // ---- expressions: `ex` gives a value, `is` gives whether it holds
    function ex(e, c) {
      c.w.cost++;
      switch (e.k) {
        case "lit": return literal(e.v);
        case "var": return read(e.n, c);
        case "list": return `list(&[${e.xs.map((x) => ex(x, c)).join(", ")}])`;
        case "map": { const t = fresh("m"); return `{ let ${t} = map_new(${e.xs.length}); ${e.xs.map(([k, x]) => { const q = fresh("k"); return `let ${q} = real_key(${ex(k, c)}); map_set(${t}, ${q}, ${ex(x, c)});`; }).join(" ")} V::Map(${t}) }`; }
        case "lam": return lambda(e, c);
        case "neg": return `neg(${ex(e.a, c)})`;
        case "cond": return `if ${is(e.c, c)} { ${paid(c.w, () => ex(e.a, c))} } else { ${paid(c.w, () => ex(e.b, c))} }`.replace(/^/, "(").concat(")");
        case "at": { if (!isNeg(e.i)) return `at(${ex(e.a, c)}, ${ex(e.i, c)})`; const a = fresh(); return `{ let ${a} = ${ex(e.a, c)}; at(${a}, ${index(e.i, a, c)}) }`; }
        case "cut": { const a = fresh(); return `{ let ${a} = ${ex(e.a, c)}; slice(&[${a}, ${e.xs.map((x) => index(x, a, c)).join(", ")}]) }`; }
        case "call": return call(e, c);
        case "not": case "chain": c.w.cost--; return `V::Bool(${is(e, c)})`;
      }
      if (e.op === "&&") { c.w.cost--; return `V::Bool(${is(e, c)})`; }
      if (e.op === "||") { const a = fresh(); return `{ let ${a} = ${ex(e.a, c)}; if truth(${a}) { ${a} } else { ${paid(c.w, () => ex(e.b, c))} } }`; }
      if (e.op === "??") return `match ${ex(e.a, c)} { V::Null => ${paid(c.w, () => ex(e.b, c))}, v => v }`.replace(/^/, "(").concat(")");
      return `${BIN[e.op]}(${ex(e.a, c)}, ${ex(e.b, c)})`;
    }
    const test = (op, a, b) => (op === "==" ? `same(${a}, ${b})` : op === "!=" ? `!same(${a}, ${b})` : op === "in" ? `has(${b}, ${a})` : op === "!in" ? `!has(${b}, ${a})` : `${TEST[op]}(${a}, ${b})`);
    function is(e, c) {
      if (e.k === "not") { c.w.cost++; return `!${is(e.a, c)}`; }
      if (e.k === "bin" && e.op === "&&") { c.w.cost++; return `(${is(e.a, c)} && ${paid(c.w, () => is(e.b, c))})`; }
      if (e.k === "bin" && e.op === "||") { c.w.cost++; return `(${is(e.a, c)} || ${paid(c.w, () => is(e.b, c))})`; }
      if (e.k === "chain") {
        c.w.cost++; let a = fresh("a"); let s = `{ let ${a} = ${ex(e.a, c)}; `, end = "";
        e.rest.forEach(([op, n], j) => { const b = fresh("b"), last = j === e.rest.length - 1, step = () => `let ${b} = ${ex(n, c)}; ${last ? test(op, a, b) : `if !${wrap(test(op, a, b))} { false } else `}`; if (j === 0) s += step(); else { s += `{ ${"\u0001"}`; const [t, k] = seg(c.w, step); s = s.replace("\u0001", k ? `spend(${k}); ` : "") + t; end += " }"; } a = b; });
        return s + end + " }";
      }
      return `truth(${ex(e, c)})`;
    }
    const wrap = (s) => `(${s})`;
    function call(e, c) {
      const hs = homes(e.f, c.fr, c.sure), nat = has(e.f) ? null : nativeOf(e.f);
      if (hs.length) { // the name may hold a function. If not, the function or built-in of that name is meant
        const f = fresh("f"), look = read0(hs, c), special = !!e.xs.length;
        const [a, k1] = seg(c.w, () => `apply_named(${f}, &[${e.xs.map((x) => ex(x, c)).join(", ")}], ${special})`), [b, k2] = seg(c.w, () => plainCall(e, c, nat));
        return `{ let ${f} = ${look}; if let V::Fun(_) = ${f} { spend(${k1}); ${a} } else { spend(${k2}); ${b} } }`;
      }
      return plainCall(e, c, nat);
    }
    const read0 = (hs, c) => hs.reduceRight((rest, h) => (h.set ? c.w.place(h.v, h.f) : `match ${c.w.place(h.v, h.f)} { V::Unset => ${rest}, v => v }`), "V::Null");
    function plainCall(e, c, nat) {
      if (has(e.f)) {
        const f = fns[e.f], ts = e.xs.map(() => fresh()), args = f.args.map((_, j) => ts[j] ?? "V::Null");
        if (e.xs.length <= f.args.length) return `${fnName(e.f)}(${f.args.map((_, j) => (j < e.xs.length ? ex(e.xs[j], c) : "V::Null")).join(", ")})`;
        return `{ ${e.xs.map((x, j) => `let ${ts[j]} = ${ex(x, c)};`).join(" ")} ${fnName(e.f)}(${args.join(", ")}) }`;
      }
      if (!nat) return `stop("no such function")`;
      const n = e.xs.length;
      if (nat === "push" && n > 0 && e.xs[0].k === "at") {
        const l = fresh(), first = `let ${l} = ${hold(e.xs[0], c, "list(&[])")};`, rest = e.xs.slice(1).map((x) => { const t = fresh(); return [t, `let ${t} = ${ex(x, c)};`]; });
        return `{ ${first} ${rest.map((r) => r[1]).join(" ")} ${n < 2 ? `stop("push takes two values")` : `push(${l}, ${rest[0][0]})`} }`;
      }
      if (nat === "slice" && n > 0) { const a = fresh(); return `{ let ${a} = ${ex(e.xs[0], c)}; slice(&[${[a, ...e.xs.slice(1).map((x) => index(x, a, c))].join(", ")}]) }`; }
      const xs = e.xs.map((x) => ex(x, c));
      if (n < (NEEDS[nat] ?? 1)) return `{ ${xs.map((x) => `let _ = ${x};`).join(" ")} stop("a built-in takes more values") }`;
      if (nat === "len" && n === 1) return `len(${xs[0]})`;
      if (nat === "push" && n === 2) return `push(${xs.join(", ")})`;
      if (nat === "has" && n === 2) return `V::Bool(has(${xs.join(", ")}))`;
      if ((nat === "min" || nat === "max") && n === 2) return `${nat}2(${xs.join(", ")})`;
      if (nat === "sort" || nat === "reverse") return `${nat}(&[${xs.join(", ")}])`;
      if (["remove", "enumerate", "days", "grid"].includes(nat)) return `${nat}(&[${xs.join(", ")}])`;
      return `(NAT[${NAT.indexOf(nat)}].2)(&[${xs.join(", ")}])`;
    }
    /** The value at a place, which is made there first if there is none. */
    function hold(e, c, make) {
      if (e.k !== "at") return ex(e, c);
      const v = fresh(); return `{ let ${v} = ${ex(e, c)}; if let V::Null = ${v} { let ${v} = ${make}; ${paid(c.w, () => store(e, c, () => v))} ${v} } else { ${v} } }`;
    }
    function store(to, c, value, op) {
      if (to.k === "var") { return write(to.n, c, op ? (p, h) => `{ let o = ${h.set ? p : `match ${p} { V::Unset => V::Null, v => v }`}; let n = ${op("o")}; ${p} = n; }` : value, op); }
      const a = fresh(), i = fresh(), v = fresh(), o = fresh();
      return `{ let ${a} = holder(${hold(to.a, c, "V::Map(map_new(4))")}); let ${i} = ${index(to.i, a, c)}; ${op ? `let ${o} = at(${a}, ${i}); let ${v} = ${op(o)};` : `let ${v} = ${value()};`} set_at(${a}, ${i}, ${v}); }`;
    }
    /** Gives the names of a pattern their values. */
    function bind(p, v, put) { if (!p.xs) return put(p.n, v); const t = fresh(); return `let ${t} = parts(${v}); ${p.xs.map((q, j) => bind(q, `at(${t}, V::Num(${j}))`, put)).join(" ")}`; }

    // ---- functions
    function body(w, fr, b, sure) { const [s, k] = seg(w, () => block(b, { w, fr, sure }, false)); return (k ? `spend(${k}); ` : "") + s; }
    const locals = (fr) => [...fr.vars.values()].filter((v) => !v.arg).map((v) => (captured.has(v.key) ? `let ${v.id}: *mut V = cell(V::Unset);` : `let mut ${v.id} = V::Unset;`)).join(" ");
    /** Arguments with patterns, bound to the frame's variables. */
    const takeArgs = (w, fr, args, from) => args.map((p, j) => bind(p, from(j), (n, v) => { const x = fr.vars.get(n), first = !x.bound; x.bound = true; return captured.has(x.key) ? (first ? `let ${x.id}: *mut V = cell(${v});` : `*${x.id} = ${v};`) : first ? `let mut ${x.id} = ${v};` : `${x.id} = ${v};`; })).join(" ");
    function functionFrame(args, b, up, key) { const an = args.flatMap(names), fr = frame("fun", up, [...new Set([...an, ...declared(b)])], key); for (const n of an) fr.vars.get(n).arg = true; return fr; }
    let lams = 0;
    function lambda(e, c) {
      const n = `l${m}_${lams++}`, w = writer(c.w), fr = functionFrame(e.args, e.body, c.fr, `${n}`); fr.writer = w;
      const start = takeArgs(w, fr, e.args, (j) => `(if a.len() > ${j} { a[${j}] } else { V::Null })`), s = body(w, fr, e.body, new Set(c.sure));
      emit(`fn ${n}(env: Env, a: &[V]) -> V { unsafe { let _ = env; ${start} ${locals(fr)} ${s} } }`);
      const cells = [...w.env.values()].map((x) => c.w.outer(x.v, x.fr));
      return `lambda(${n}, envs(&[${cells.join(", ")}]), ${e.args.length})`;
    }

    // ---- statements. Each stretch pays for its steps before it runs. What follows something that may leave starts a new stretch.
    const leaves = (b) => b.some((x) => ["return", "break", "continue"].includes(x.k) || (x.k === "if" && (leaves(x.a) || leaves(x.b))) || ((x.k === "for" || x.k === "while") && returns(x.b)));
    const returns = (b) => b.some((x) => x.k === "return" || (x.k === "if" && (returns(x.a) || returns(x.b))) || ((x.k === "for" || x.k === "while") && returns(x.b)));
    function block(b, c, loop) {
      let s = "";
      for (let j = 0; j < b.length; j++) {
        const x = b[j]; c.w.cost++; s += statement(x, c, loop) + "\n";
        if (["return", "break", "continue"].includes(x.k)) return s;
        if (leaves([x])) { const [t, k] = seg(c.w, () => block(b.slice(j + 1), c, loop)); return s + (k ? `spend(${k});\n` : "") + t; }
      }
      return s;
    }
    const inner = (c, fr = c.fr) => ({ w: c.w, fr, sure: new Set(c.sure) });
    const within = (b, c, loop) => paid(c.w, () => `${block(b, c, loop)}`).replace(/^(?!\{ spend)([\s\S]*)$/, "{ $1 }");
    function statement(x, c, loop) {
      switch (x.k) {
        case "let": {
          if (x.p.xs && x.e.k === "list" && x.e.xs.length === x.p.xs.length && x.p.xs.every((p) => !p.xs)) { c.w.cost++; const ts = x.e.xs.map((e) => { const t = fresh(); return [t, `let ${t} = ${ex(e, c)};`]; }); return `${ts.map((t) => t[1]).join(" ")} ${x.p.xs.map((p, j) => declare(p.n, c, ts[j][0])).join(" ")}`; }
          const t = fresh(); return `let ${t} = ${ex(x.e, c)}; ${bind(x.p, t, (n, v) => declare(n, c, v))}`;
        }
        case "do": {
          const t = fresh(), v = ex(x.e, c), n = x.e.k === "call" && !has(x.e.f) ? nativeOf(x.e.f) : null;
          if ((n === "sort" || n === "reverse") && x.e.xs.length) { const go = `if let V::List(_) = ${t} { ${paid(c.w, () => `in_place(${ex(x.e.xs[0], c)}, ${t})`)}; }`, hs = homes(x.e.f, c.fr, c.sure); return `let ${t} = ${v}; ${hs.length ? `if !matches!(${read0(hs, c)}, V::Fun(_)) { ${go} }` : go}`; }
          return `let _ = ${v};`;
        }
        case "return": return `return ${ex(x.e, c)};`;
        case "break": case "continue": return loop ? `${x.k};` : "return V::Null;";
        case "if": return `if ${is(x.c, c)} ${within(x.a, inner(c), loop)}${x.b.length ? ` else ${within(x.b, inner(c), loop)}` : ""}`;
        case "while": { const [t, k] = seg(c.w, () => is(x.c, c)); return `loop { spend(${k}); if !${wrap(t)} { break; } ${within(x.b, inner(c), true)} }`; }
        case "set": {
          if (x.to.k === "list") {
            if (x.e.k === "list" && x.e.xs.length === x.to.xs.length && x.to.xs.every((t) => t.k !== "list")) { c.w.cost++; const ts = x.e.xs.map((e) => { const t = fresh(); return [t, `let ${t} = ${ex(e, c)};`]; }); return `${ts.map((t) => t[1]).join(" ")} ${x.to.xs.map((t, j) => store(t, c, () => ts[j][0])).join(" ")}`; }
            const t = fresh(), u = fresh(), spread = (to, v) => { if (to.k !== "list") return store(to, c, () => v); const q = fresh(); return `let ${q} = ${v}; ${to.xs.map((y, j) => spread(y, `at(${q}, V::Num(${j}))`)).join(" ")}`; };
            return `let ${t} = ${ex(x.e, c)}; let ${u} = if let V::List(_) = ${t} { add(${t}, V::Null) } else { stop("expected list") }; ${x.to.xs.map((y, j) => spread(y, `at(${u}, V::Num(${j}))`)).join(" ")}`;
          }
          return x.op ? store(x.to, c, null, (old) => `${BIN[x.op]}(${old}, ${ex(x.e, c)})`) : store(x.to, c, () => ex(x.e, c));
        }
        case "for": {
          const still = quiet(x.b), ns = [...new Set([...names(x.p), ...(x.at ? [x.at] : [])])], key = `loop${++id}`, simple = !x.p.xs, e = x.e;
          const range = simple && e.k === "call" && !has(e.f) && nativeOf(e.f) === "range" && !homes(e.f, c.fr, c.sure).length && e.xs.length > 0;
          const it = fresh("it"), j = fresh("j"); let head, get, end;
          if (range) { c.w.cost++; head = `let ${it} = span(&[${e.xs.map((y) => ex(y, c)).join(", ")}]);`; end = `${it}.2`; get = `V::Num(${it}.0 + ${j} * ${it}.1)`; }
          else { const o = ex(e, c); head = simple ? `let ${it} = over(${o}, ${still});` : `let ${it} = over_parts(${o}, ${still}, ${x.p.xs.length}, ${!!x.at});`; end = `${it}.len()`; get = `${it}.get(${j})`; }
          const fr = frame("for", c.fr, ns, x.key ??= key); fr.writer = c.w; const cc = inner(c, fr), put = (n, v) => { const q = fr.vars.get(n), first = !q.bound; q.bound = true; return captured.has(q.key) ? (first ? `let ${q.id}: *mut V = cell(${v});` : `*${q.id} = ${v};`) : first ? `let mut ${q.id} = ${v};` : `${q.id} = ${v};`; };
          const pair = fresh("q"), b = x.p.xs?.length === 2 && x.p.xs.every((p) => !p.xs) ? `let ${pair} = ${it}.two(${j}); ${put(x.p.xs[0].n, `${pair}.0`)} ${put(x.p.xs[1].n, `${pair}.1`)}` : bind(x.p, get, put);
          const at = x.at ? put(x.at, `V::Num(${j} as i64)`) : "";
          return `${head} for ${j} in 0..${end} { ${b} ${at} ${within(x.b, cc, true)} }`;
        }
      }
      throw new Error(`no statement ${x.k}`);
    }

    // ---- the whole attempt, twice: once to learn what is shared with inner functions, once for good
    const start = id; let result;
    for (const last of [false, true]) {
      id = start; lams = 0; const lines = []; emit = (s) => lines.push(s);
      const top = frame("top", null, declared(globals), "top"), gw = writer(null, true); top.writer = gw;
      for (const n of top.vars.keys()) lines.push(`static mut G${m}_${n}: V = V::Unset;`);
      const g = body(gw, top, globals, new Set());
      for (const [n, f] of Object.entries(fns)) {
        const w = writer(null), fr = functionFrame(f.args, f.body, top, fnName(n)); fr.writer = w; const ps = f.args.map((_, j) => `a${j}`);
        const s = takeArgs(w, fr, f.args, (j) => `a${j}`), t = body(w, fr, f.body, new Set());
        lines.push(`fn ${fnName(n)}(${ps.map((p) => `${p}: V`).join(", ")}) -> V { enter(); let r = ${fnName(n)}_in(${ps.join(", ")}); leave(); r }`, `fn ${fnName(n)}_in(${ps.map((p) => `${p}: V`).join(", ")}) -> V { unsafe { ${s} ${locals(fr)} ${t} } }`,
          `static F${m}_${n}: FnObj = FnObj { code: |_, a| ${fnName(n)}_in(${ps.map((_, j) => `if a.len() > ${j} { a[${j}] } else { V::Null }`).join(", ")}), env: std::ptr::null(), args: ${ps.length}, nat: -1 };`);
      }
      const mainArgs = fns.main.args.length;
      lines.push(`fn main${m}(x: V) -> V { unsafe { ${[...top.vars.keys()].map((n) => `G${m}_${n} = V::Unset;`).join(" ")} globals${m}(); ${mainArgs > 1 ? `if let V::List(_) = x { return ${fnName("main")}(${Array.from({ length: mainArgs }, (_, j) => `at(x, V::Num(${j}))`).join(", ")}); }` : ""} ${fnName("main")}(${Array.from({ length: mainArgs }, (_, j) => (j ? "V::Null" : "x")).join(", ")}) } }`, `fn globals${m}() -> V { unsafe { ${g} V::Null } }`);
      result = lines.join("\n");
    }
    return result.replace(/(fn f\d+_\w+_in\([^)]*\) -> V \{ unsafe \{ [\s\S]*?)( \} \}\n(?=static F))/g, "$1 V::Null$2").replace(/(fn l\d+_\d+\(env: Env, a: &\[V\]\) -> V \{ unsafe \{ [\s\S]*?)( \} \})(?=\n(?:fn|static)|$)/g, "$1 V::Null$2");
  }
}
