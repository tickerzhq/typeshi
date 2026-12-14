// The two dialects of one language. The slang is typeshi's voice; the plain dialect says the same
// program in plain words (`program`, `instruction fn`, `transfer!`). Both compile to the same Rust,
// so switching is a rewrite of the words, never of the program (src/dialect.rs, tests/dialect.rs).
import { compiler } from "./compiler";
import type { DialectPlace, EditorWords } from "./types";

export const DIALECTS = ["slang", "plain"] as const;
export type Dialect = (typeof DIALECTS)[number];

/** localStorage key: "plain" when the reader picked the plain dialect. The slang is the default. */
export const DIALECT_KEY = "typeshi:dialect";

export function storedDialect(): Dialect {
  try {
    return localStorage.getItem(DIALECT_KEY) === "plain" ? "plain" : "slang";
  } catch {
    return "slang";
  }
}

export function storeDialect(d: Dialect) {
  try {
    if (d === "plain") localStorage.setItem(DIALECT_KEY, "plain");
    else localStorage.removeItem(DIALECT_KEY);
  } catch {}
}

/** The slang a plain rewrite came from, so switching back without an edit gives back the exact text. */
export type Memo = { slang: string; plain: string } | null;

export type Rewrite = { ok: true; doc: string; memo: Memo } | { ok: false; error: string };

/** `doc` in the dialect `to`. Plain goes through the compiler's own rewrite. */
export async function rewrite(doc: string, to: Dialect, memo: Memo, words: EditorWords): Promise<Rewrite> {
  if (to === "plain") {
    const r = await compiler().plain(doc);
    if (!r.ok) return { ok: false, error: r.error };
    // Already in plain words (a draft, a saved lesson): there is no slang to give back.
    return { ok: true, doc: r.plain, memo: r.plain === doc ? null : { slang: doc, plain: r.plain } };
  }
  if (memo && memo.plain === doc) return { ok: true, doc: memo.slang, memo: null };
  // Edited in plain words: put the slang back word for word, and keep it only if the compiler's
  // plain rewrite of it is the plain rewrite of what was typed. Otherwise the text stays as it is,
  // which compiles the same: the compiler reads both dialects.
  const guess = toSlang(doc, words.dialect);
  const [a, b] = await Promise.all([compiler().plain(guess), compiler().plain(doc)]);
  return { ok: true, doc: a.ok && b.ok && a.plain === b.plain ? guess : doc, memo: null };
}

const IDENT = /[A-Za-z_][A-Za-z0-9_]*/y;
const SPACE = /\s*/y;

/**
 * The plain words in `src` back to their slang names, where the compiler reads them as keywords
 * (`place_of` in src/dialect.rs): before `!`, before `fn`, alone in `#[...]`, before a block, or before
 * a name and then a block, `=` or `:`. Comments and strings stay as written.
 */
export function toSlang(src: string, table: EditorWords["dialect"]): string {
  const slangOf = new Map(table.map(([plain, slang, place]) => [`${plain} ${place}`, slang]));
  const at = (re: RegExp, i: number) => {
    re.lastIndex = i;
    const m = re.exec(src);
    return m ? m[0] : "";
  };
  const skip = (i: number) => i + at(SPACE, i).length;
  let out = "";
  let i = 0;
  // The last token's character, for `errors { }` at the start of an item.
  let prev = "";
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") {
      const end = src.indexOf("\n", i);
      const stop = end < 0 ? src.length : end;
      out += src.slice(i, stop);
      i = stop;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? src.length : end + 2;
      out += src.slice(i, stop);
      i = stop;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      while (j < src.length && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
      prev = '"';
      continue;
    }
    const word = /[A-Za-z_]/.test(c) ? at(IDENT, i) : "";
    if (!word) {
      if (/[0-9]/.test(c)) {
        let j = i;
        while (j < src.length && /[0-9A-Za-z_]/.test(src[j])) j++;
        out += src.slice(i, j);
        i = j;
        prev = "0";
        continue;
      }
      out += c;
      if (!/\s/.test(c)) prev = c;
      i++;
      continue;
    }
    const end = i + word.length;
    let place: DialectPlace | null = null;
    const n = skip(end);
    const next = at(IDENT, n);
    const after = next ? src[skip(n + next.length)] : undefined;
    const before = src.slice(0, i).trimEnd();
    if (src[n] === "!") place = "Macro";
    else if (next === "fn") place = "Fn";
    else if (before.endsWith("[") && before.slice(0, -1).trimEnd().endsWith("#") && src[n] === "]") place = "Attr";
    else if (src[n] === "{" && ["", ";", "}", "]", "{", "[", "("].includes(prev)) place = "BareBlock";
    else if (next && after === "{") place = "Block";
    else if (next && after === "=") place = "Alias";
    else if (next && after === ":") place = "Constant";
    out += (place && slangOf.get(`${word} ${place}`)) ?? word;
    i = end;
    prev = "a";
  }
  return out.replaceAll("// moves money", "// not financial advice");
}
