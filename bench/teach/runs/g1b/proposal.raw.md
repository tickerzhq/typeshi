NAME: bare lines by position
KIND: syntax
CHANGE: The whole program gets a new surface with no braces, semicolons, quotes or statement names. The first nine lines are known by position alone: header, rulebook, counts sentence, source name, source page, source terms, rights line, clause, read line. After them come short lines that each start with a keyword: `rows`, `per`, `day`/`week`/`month`, `value`, `limit`, `sum`/`count`, `nsa`/`sa`, `vintage`, `settle`. Every string and number of the base program is still written, unchanged and as often as before. Only punctuation and fixed words go, such as `no rounding`, `never lands => void`, `corrections append`, `when final`, and the period word in `open until the day is over`.
WHY: Much of a program is fixed words and punctuation that carry no information, while the facts are copied word for word either way. Nine fixed lines plus a few keyword lines can be taught from two examples, and the keyword lines are accepted in any order, so a learner has little to get wrong.
NOTES: One program is one block of lines, and each item below is exactly one line. Never wrap a long sentence or clause. Blank lines are ignored.
Lines 1 to 9 are always present, always in this order, and have no keyword except where shown:
1. `TICKER version from-date grade decimals one|many`, for example `LAYOFFS 1 2026-10-07 reference 0 claim|claims`. Grade is `reference`, `candidate` or `display`. The unit is singular, a bar, plural, and both are written even when equal (`percent|percent`).
2. The rulebook.
3. The counts sentence.
4. The source name.
5. The source page url.
6. The source terms.
7. `status read-date terms-page-url`, for example `clean 2026-10-07 https://x.gov/terms`. Status is `clean`, `consent_needed` or `blocked`.
8. The clause, word for word.
9. `csv url`, `json url`, or `bls SERIES release transform` (for example `bls CES0000000001 empsit change_x1000`).
Then the keyword lines, each at most once, best in this order:
- `rows a.b` : JSON only, the path of the array of rows. Leave it out when the document itself is the array.
- `per label|column` : the member column. Required for a sum, forbidden for a count.
- `day column`, `month column`, or `week friday column` : the period column. A week always names its last day in lower case.
- `value label|column` : the figure column. Required for a sum or a filter, forbidden for a count without a filter.
- `limit N` : optional, refuse a response with N rows or more.
- Exactly one of: `sum 53/53 jurisdictions` (the member count, a slash, the same count again for how many must be in before it closes, then the group name); `count` ; `count label >= 70` ; `count over 7` ; `count label >= 70 over 7`. The label is exactly the label of the `value` line, with no word `where`. Operators are `>=`, `>`, `<=`, `<`, `==`, and the number is plain, such as `-2.5`. `over N` is a trailing window of N of the read's own periods, so no period word is needed.
- `nsa 0 +10 the states' file` : `nsa` is not seasonally adjusted and `sa` is seasonally adjusted; then the number of newest closed periods left out as still filling; then `+` and about how many days after; then who it lands after. Required for every csv or json program.
- `vintage first_published` or `vintage 2026-12-01` (as of that date) : optional.
- `settle address` : optional, only with `clean` rights and `reference` grade.
A `bls` program has only the nine lines and optionally `vintage` and `settle`.
Text is written without quotes. Quote marks and apostrophes inside a text are written as they are. Column names are written as they appear in the file, also with capitals, spaces or hyphens (`week Friday` is wrong, but `day Filed On` is right for a column named Filed On). Only a label, unit or column that itself contains `|` has to be put in double quotes.
Compiler rules that still hold: the counts sentence must agree with the code. It has to contain the week's end day for a weekly rule (`The week ends Saturday.`), the number of a filter, and the length of a window (`in the 7 days ending that day`). A count of rows needs decimals 0. Nothing is written for rounding, for when a count's period closes, for missing data or for corrections, because these are always the same.
Full example of a sum:
`LAYOFFS 1 2026-10-07 reference 0 claim|claims`
`Rulebook v0.2, 2026-10-04`
`First claims in the week, added across 53 jurisdictions. The week ends Saturday.`
`US Department of Labor, ETA 539`
`https://oui.doleta.gov/unemploy/claims.asp`
`US government work, public domain.`
`clean 2026-10-07 https://www.dol.gov/general/aboutdol/copyright`
`Materials created by the federal government are generally part of the public domain.`
`csv https://oui.doleta.gov/unemploy/csv/ar539.csv`
`per state|st`
`week saturday rptdate`
`value initial claims|c3`
`sum 53/53 jurisdictions`
`nsa 0 +10 the states' file`
`settle 838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o`
The lines after the read line of a filtered JSON count with a window:
`rows scores_30d`
`day ts`
`value unusual trading score|score`
`count unusual trading score >= 70 over 7`
`nsa 0 +1 the Terminal`
THEOREMS: none
```js
const WHOLE = /^"(?:\\[^]|[^"\\])*"$/;
const BARE = /^[a-z_][a-z0-9_]*$/;
const SLOT = {
  rows: "rows", per: "per", day: "period", week: "period", month: "period", value: "value", limit: "limit",
  sum: "number", count: "number", nsa: "timing", sa: "timing", vintage: "vintage", settle: "settle",
};

// bare text -> a base string token. Text already in quotes is kept as it is.
function toStr(raw) {
  const s = raw.trim();
  if (!s) throw new Error("empty text");
  if (WHOLE.test(s)) return s;
  return '"' + s.replace(/\\[^]|["\\]/g, (m) => (m.length === 1 ? "\\" + m : m)) + '"';
}

// a base string token -> bare text, or the token itself when bare text would be read back differently
function toBare(s, field) {
  if (!WHOLE.test(s) || /[\r\n\u2028\u2029]/.test(s)) throw new Error("not a one line string: " + s);
  const r = s.slice(1, -1);
  if (!r.trim() || /["\\]/.test(r) || (field && r.includes("|"))) return s;
  return toStr(r) === s ? r : s;
}

function toCol(raw) {
  const s = raw.trim();
  return BARE.test(s) ? s : toStr(s);
}

function colToBare(c) {
  if (BARE.test(c)) return c;
  const r = toBare(c, true);
  return BARE.test(r) ? c : r;
}

function splitPair(s) {
  const m = /^\s*("(?:\\[^]|[^"\\])*"|[^|]*)\s*\|\s*("(?:\\[^]|[^"\\])*"|[^|]*)$/.exec(s);
  if (!m) throw new Error("expected two parts with one | between them: " + s);
  return [m[1], m[2]];
}

function match(re, line, what) {
  const m = re.exec(line);
  if (!m) throw new Error("expected " + what + ", got: " + line);
  return m;
}

function expand(text) {
  const L = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (L.length < 9) throw new Error("a program has at least nine lines");

  const h = match(/^([A-Z][A-Z0-9]*)\s+(\d+)\s+(\S+)\s+(\w+)\s+(\d+)\s+(.+)$/, L[0], "TICKER version date grade decimals one|many");
  const unit = splitPair(h[6]);
  let o = `no_cap ${h[1]} { version ${h[2]} from ${toStr(h[3])};\n`;
  o += `rulebook ${toStr(L[1])};\ncounts ${toStr(L[2])};\n`;
  o += `unit ${toStr(unit[0])} ${toStr(unit[1])}; decimals ${h[5]}; grade ${h[4]};\n`;
  o += `source ${toStr(L[3])} { page ${toStr(L[4])}; terms ${toStr(L[5])}; }\n`;
  const r = match(/^(clean|consent_needed|blocked)\s+(\S+)\s+(.+)$/, L[6], "rights status, date read, terms page");
  o += `rights ${r[1]} { terms_page ${toStr(r[3])}; clause ${toStr(L[7])}; read_on ${toStr(r[2])}; }\n`;
  const rd = match(/^(csv|json|bls)\s+(.+)$/, L[8], "csv, json or bls");

  // the keyword lines, each at most once
  const got = {};
  for (const line of L.slice(9)) {
    const m = match(/^([a-z]+)(?:\s+(.+))?$/, line, "a keyword line");
    const slot = Object.prototype.hasOwnProperty.call(SLOT, m[1]) ? SLOT[m[1]] : null;
    if (!slot) throw new Error("unknown line: " + line);
    if (got[slot]) throw new Error("said twice: " + line);
    got[slot] = { key: m[1], rest: m[2] || "", line };
  }
  const need = (slot, what) => {
    if (!got[slot]) throw new Error("missing line: " + what);
    return got[slot];
  };

  if (rd[1] === "bls") {
    const b = match(/^(.+)\s+(\w+)\s+(\w+)$/, rd[2], "bls SERIES release transform");
    for (const slot of Object.keys(got)) {
      if (slot !== "vintage" && slot !== "settle") throw new Error("not in a bls program: " + got[slot].line);
    }
    o += `read bls ${toStr(b[1])} { release ${b[2]}; transform ${b[3]}; }\n`;
  } else {
    o += `read ${rd[1]} ${toStr(rd[2])} {\n`;
    if (got.rows) o += `rows at ${toStr(got.rows.rest)};\n`;
    if (got.per) {
      const p = splitPair(got.per.rest);
      o += `one_row_per ${toStr(p[0])} = ${toCol(p[1])};\n`;
    }
    const pl = need("period", "day, week or month");
    const period = pl.key;
    if (period === "week") {
      const w = match(/^([a-z]+)\s+(.+)$/, pl.rest, "week, its last day in lower case, column");
      o += `period week ending ${w[1]} = ${toCol(w[2])};\n`;
    } else {
      o += `period ${period} = ${toCol(pl.rest)};\n`;
    }
    if (got.value) {
      const p = splitPair(got.value.rest);
      o += `value ${toStr(p[0])} = ${toCol(p[1])};\n`;
    }
    if (got.limit) o += `row_limit ${match(/^\d+$/, got.limit.rest, "limit N")[0]};\n`;
    o += "}\n";

    const nl = need("number", "sum or count");
    let open;
    if (nl.key === "sum") {
      const m = match(/^(\d+)\s*\/\s*(\d+)\s+(.+)$/, nl.rest, "sum N/N group");
      o += `sum over ${m[1]} ${toStr(m[3])};\n`;
      open = `all ${m[2]} in`;
    } else {
      const m = match(/^count(?:\s+(.+)\s*(>=|<=|==|>|<)\s*(-?\d+(?:\.\d+)?))?(?:\s+over\s+(\d+)(?:\s+([a-z]+))?)?$/, nl.line, "count, count label >= 70, or count label >= 70 over 7");
      o += "count rows";
      if (m[2]) o += ` where ${toStr(m[1])} ${m[2]} ${m[3]}`;
      if (m[4]) o += ` over ${m[4]} ${m[5] || period + "s"}`;
      o += ";\n";
      open = `the ${period} is over`;
    }

    const tl = need("timing", "nsa or sa");
    const t = match(/^(\d+)\s+\+?(\d+)\s+(.+)$/, tl.rest, "nsa or sa, still filling, +days, who");
    o += `${tl.key === "nsa" ? "not " : ""}seasonally_adjusted; no rounding; still_filling ${t[1]};\n`;
    o += `close { lands about ${t[2]} ${t[2] === "1" ? "day" : "days"} after ${toStr(t[3])}; open until ${open}; never lands => void; corrections append; }\n`;
  }

  if (got.vintage) {
    const v = got.vintage.rest;
    if (v === "first_published") o += "vintage first_published;\n";
    else o += `vintage as_of ${toStr(match(/^\d{4}-\d\d-\d\d$/, v, "vintage first_published or a date")[0])};\n`;
  }
  if (got.settle) o += `settle on solana ${toStr(got.settle.rest)} when final;\n`;
  return o + "}\n";
}

function contract(base) {
  const top = tree(lex(base));
  if (top.length !== 1 || !top[0].body) throw new Error("expected one rule");
  const rule = top[0].body;
  const find = (body, key) => body.find((n) => n.head[0] === key);
  const need = (body, key) => {
    const n = body && find(body, key);
    if (!n) throw new Error("missing statement: " + key);
    return n;
  };
  const at = (body, key, k) => {
    const v = need(body, key).head[k];
    if (v === undefined) throw new Error("incomplete statement: " + key);
    return v;
  };

  const out = [];
  const unit = toBare(at(rule, "unit", 1), true) + "|" + toBare(at(rule, "unit", 2), true);
  out.push([top[0].head[1], at(rule, "version", 1), toBare(at(rule, "version", 3)), at(rule, "grade", 1), at(rule, "decimals", 1), unit].join(" "));
  out.push(toBare(at(rule, "rulebook", 1)));
  out.push(toBare(at(rule, "counts", 1)));
  const source = need(rule, "source");
  out.push(toBare(at(rule, "source", 1)));
  out.push(toBare(at(source.body, "page", 1)));
  out.push(toBare(at(source.body, "terms", 1)));
  const rights = need(rule, "rights");
  out.push([at(rule, "rights", 1), toBare(at(rights.body, "read_on", 1)), toBare(at(rights.body, "terms_page", 1))].join(" "));
  out.push(toBare(at(rights.body, "clause", 1)));

  const read = need(rule, "read");
  const kind = at(rule, "read", 1);
  const from = toBare(at(rule, "read", 2));
  const body = read.body;
  if (!body) throw new Error("a read needs a block");
  if (kind === "bls") {
    out.push(["bls", from, at(body, "release", 1), at(body, "transform", 1)].join(" "));
  } else {
    out.push(kind + " " + from);
    if (find(body, "rows")) out.push("rows " + toBare(at(body, "rows", 2)));
    if (find(body, "one_row_per")) out.push("per " + toBare(at(body, "one_row_per", 1), true) + "|" + colToBare(at(body, "one_row_per", 3)));
    const period = at(body, "period", 1);
    if (period === "week") out.push("week " + at(body, "period", 3) + " " + colToBare(at(body, "period", 5)));
    else out.push(period + " " + colToBare(at(body, "period", 3)));
    if (find(body, "value")) out.push("value " + toBare(at(body, "value", 1), true) + "|" + colToBare(at(body, "value", 3)));
    if (find(body, "row_limit")) out.push("limit " + at(body, "row_limit", 1));

    const close = need(rule, "close");
    if (find(rule, "sum")) {
      out.push("sum " + at(rule, "sum", 2) + "/" + at(close.body, "open", 3) + " " + toBare(at(rule, "sum", 3)));
    } else {
      const c = need(rule, "count").head;
      let line = "count", k = 2;
      if (c[k] === "where") {
        if (c.length < k + 4) throw new Error("incomplete statement: count");
        line += " " + toBare(c[k + 1]) + " " + c[k + 2] + " " + c[k + 3];
        k += 4;
      }
      if (c[k] === "over") {
        line += " over " + c[k + 1];
        // a window that is not in the read's own period stays visible, so the compiler can refuse it
        if (c[k + 2] !== period + "s") line += " " + c[k + 2];
      }
      out.push(line);
    }
    const adjusted = find(rule, "seasonally_adjusted") ? "sa" : "nsa";
    out.push([adjusted, at(rule, "still_filling", 1), "+" + at(close.body, "lands", 2), toBare(at(close.body, "lands", 5))].join(" "));
  }

  if (find(rule, "vintage")) {
    const v = at(rule, "vintage", 1);
    out.push("vintage " + (v === "as_of" ? toBare(at(rule, "vintage", 2)) : v));
  }
  if (find(rule, "settle")) out.push("settle " + toBare(at(rule, "settle", 3)));

  const text = out.join("\n") + "\n";
  // Anything this surface cannot say exactly is refused here, never changed.
  if (print(lex(expand(text))) !== print(lex(base))) throw new Error("not a canonical rule: it cannot be written in this version");
  return text;
}
```