// The helpers a language version may use. This source is evaluated inside the sandbox beside the version's module, so
// it has no imports. `lex` reads any text; `print` writes the one canonical layout of base typeshi.
function lex(src) {
  const out = [], re = /\s+|\/\/[^\n]*|("(?:\\.|[^"\\])*")|([A-Za-z_][A-Za-z0-9_]*)|(-?\d+(?:\.\d+)?)|(=>|>=|<=|==|[^\s])/gy;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    const t = m[1] !== undefined ? "str" : m[2] !== undefined ? "word" : m[3] !== undefined ? "num" : m[4] !== undefined ? "punct" : null;
    if (t) out.push({ t, v: m[0] });
  }
  return out;
}
function print(tokens) {
  let s = "", depth = 0, fresh = true;
  for (const { v } of tokens) {
    if (v === "}") { depth--; s += (fresh ? "" : "\n") + "    ".repeat(depth) + "}\n"; fresh = true; continue; }
    s += fresh ? "    ".repeat(depth) : v === ";" ? "" : " ";
    s += v;
    fresh = false;
    if (v === "{") { depth++; s += "\n"; fresh = true; } else if (v === ";") { s += "\n"; fresh = true; }
  }
  return s;
}
// tree: [{ head: ["version", "1", "from", "\"2026-01-01\""], body: null | [...] }], untree: back to tokens.
function tree(tokens) {
  let i = 0;
  const block = () => {
    const out = [];
    let head = [];
    while (i < tokens.length) {
      const v = tokens[i++].v;
      if (v === ";") { out.push({ head, body: null }); head = []; }
      else if (v === "{") { out.push({ head, body: block() }); head = []; }
      else if (v === "}") break;
      else head.push(v);
    }
    if (head.length) throw new Error("unfinished statement: " + head.join(" "));
    return out;
  };
  return block();
}
function untree(nodes) {
  const out = [], put = (v) => out.push(...lex(v));
  for (const n of nodes) {
    n.head.forEach(put);
    if (n.body) { put("{"); out.push(...untree(n.body)); put("}"); } else put(";");
  }
  return out;
}
