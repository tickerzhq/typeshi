NAME: bare lines
KIND: syntax
CHANGE: The whole program gets a new surface: no braces, semicolons, quotes or statement names. A program is a fixed sequence of lines. The first nine are known by position alone (header, rulebook, counts sentence, source name, source page, source terms, rights line, clause, read line). The rest are short keyword lines in a fixed order (`rows`, `per`, `day`/`week`/`month`, `value`, `limit`, `sum` or `count`, `nsa`/`sa`, `vintage`, `settle`). Every string and number of the base program is still written, unchanged. Only punctuation and fixed keywords go, such as `no rounding`, `never lands => void`, `corrections append`, `when final`, and the period word in `open until the day is over`.
WHY: Statement names, quotes, braces and the always-identical closing statements are a large share of each program outside the facts copied word for word, and all of them go. What remains is one fixed template to fill in from top to bottom, with fewer statements to forget.
NOTES: One program is one block of lines, and there is no `no_cap`, brace, semicolon or statement name.
Template for a sum (text in <> is filled in):
`LAYOFFS 1 2026-10-07 reference 0 claim|claims`
`<rulebook>`
`<counts sentence>`
`<source name>`
`<source page url>`
`<source terms>`
`clean 2026-10-07 <terms_page url>`
`<clause>`
`csv <file url>`
`per state|st`
`week saturday rptdate`
`value initial claims|c3`
`sum 53/53 jurisdictions`
`nsa 0 +10 the states' file`
`settle <address>`
Template for the last lines of a filtered count over JSON:
`json <url>`
`rows scores_30d`
`day ts`
`value unusual trading score|score`
`count unusual trading score >= 70 over 7`
`nsa 0 +1 the Terminal`
Rules:
(1) Line 1 is TICKER, version, start date, grade (`reference`, `candidate` or `display`), decimals (0 for a count of rows), then unit singular`|`plural.
(2) Lines 2 to 6 and line 8 are bare text with no label and no quotes. All are required, in this order: rulebook, counts, source name, source page, source terms, then the rights line, then the clause. Each text stays on ONE line however long it is; never wrap it.
(3) Line 7 is the rights status (`clean`, `consent_needed` or `blocked`), the day the terms were read, and the terms page url. That day is separate from the start date in line 1.
(4) Line 9 is `csv url`, `json url`, or `bls SERIES release transform` (for example `bls CES0000000001 empsit change_x1000`).
(5) After csv or json come these lines, in exactly this order: `rows a.b` (JSON only, the path to the array; leave it out when the document is itself the array); `per label|column` (sums only); the period line, `day column`, `week friday column` (the weekday the week ends, lower case) or `month column`; `value label|column` (for a sum or a filter, never for a plain count); `limit N` (optional row limit); then `sum` or `count`; then the closing line.
(6) In `per` and `value` the label comes first and the file's column second. There is no `=`.
(7) Column names are written exactly as in the file, without quotes even with capitals, hyphens or spaces: `day filed-on`, `value amount|Total Paid`.
(8) `sum 53/53 jurisdictions` is the member count, then how many must be in before it closes (always the same number), then the group name.
(9) `count` alone counts all rows. `count label >= 70` filters, using the same label as the `value` line, and the operators are `>=`, `>`, `<=`, `<` and `==`. ` over N` adds a trailing window of N of the read's own periods. A window without a filter is `count over 4`.
(10) The closing line is `nsa` (not seasonally adjusted) or `sa` (seasonally adjusted), then the still_filling number, then `+` and the days until it lands, then who it lands after: `nsa 0 +2 the publisher's file`. It is required for every csv or json program.
(11) The last lines are optional, in this order: `vintage first_published` or `vintage 2026-01-31`, then `settle address` (only with `clean` rights and `reference` grade).
(12) A bls program has nothing after line 9 except the optional `vintage` and `settle` lines.
(13) The counts sentence must still agree with the code: name the week's end day, the filter's bar and the window's length.
(14) Double quotes inside a text are written plainly. Blank lines are ignored. There are no comments.
(15) Rare: a text that contains `|` in a two-part field, or that begins or ends with a space, is written as a whole double-quoted string with backslash escapes.
THEOREMS: none
```js
const WHOLE = /^"(?:\\[^]|[^"\\])*"$/;
const BARE = /^[a-z_][a-z0-9_]*$/;

// bare text -> a base string token
function toStr(raw) {
  const s = raw.trim();
  if (!s) throw new Error("empty text");
  if (WHOLE.test(s)) return s;
  return '"' + s.replace(/\\[^]|["\\]/g, (m) => (m.length === 1 ? "\\" + m : m)) + '"';
}

// a base string token -> bare text, or the token itself when bare text would be read back differently
function toBare(s, field) {
  if (!WHOLE.test(s) || /[\r\n]/.test(s)) throw new Error("not a one line string: " + s);
  const r = s.slice(1, -1).replace(/\\([^])/g, (m, c) => (c === '"' ? c : m));
  if (!r.trim() || (field && r.includes("|"))) return s;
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

export function expand(text) {
  const L = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let i = 0;
  const take = (re) => {
    const m = i < L.length ? re.exec(L[i]) : null;
    if (m) i++;
    return m;
  };
  const must = (re, what) => {
    const m = take(re);
    if (!m) throw new Error("line " + (i + 1) + ": expected " + what);
    return m;
  };
  const next = (what) => {
    if (i >= L.length) throw new Error("missing line: " + what);
    return toStr(L[i++]);
  };

  const h = must(/^([A-Z][A-Z0-9]*)\s+(\d+)\s+(\S+)\s+(\w+)\s+(\d+)\s+(.+)$/, "TICKER version date grade decimals unit|units");
  const [one, many] = splitPair(h[6]);
  let o = `no_cap ${h[1]} { version ${h[2]} from ${toStr(h[3])};\n`;
  o += `rulebook ${next("rulebook")};\n`;
  o += `counts ${next("counts sentence")};\n`;
  o += `unit ${toStr(one)} ${toStr(many)}; decimals ${h[5]}; grade ${h[4]};\n`;
  o += `source ${next("source name")} { page ${next("source page")}; terms ${next("source terms")}; }\n`;
  const r = must(/^(clean|consent_needed|blocked)\s+(\S+)\s+(.+)$/, "rights status, date read, terms page");
  o += `rights ${r[1]} { terms_page ${toStr(r[3])}; clause ${next("clause")}; read_on ${toStr(r[2])}; }\n`;

  const rd = must(/^(csv|json|bls)\s+(.+)$/, "csv, json or bls");
  if (rd[1] === "bls") {
    const b = /^(.+)\s+(\w+)\s+(\w+)$/.exec(rd[2]);
    if (!b) throw new Error("expected bls SERIES release transform");
    o += `read bls ${toStr(b[1])} { release ${b[2]}; transform ${b[3]}; }\n`;
  } else {
    o += `read ${rd[1]} ${toStr(rd[2])} {\n`;
    let m = take(/^rows\s+(.+)$/);
    if (m) o += `rows at ${toStr(m[1])};\n`;
    m = take(/^per\s+(.+)$/);
    if (m) {
      const [label, col] = splitPair(m[1]);
      o += `one_row_per ${toStr(label)} = ${toCol(col)};\n`;
    }
    m = must(/^(?:(day|month)|week\s+(\w+))\s+(.+)$/, "day, week or month line");
    const period = m[1] || "week";
    o += `period ${m[1] ? m[1] : "week ending " + m[2]} = ${toCol(m[3])};\n`;
    m = take(/^value\s+(.+)$/);
    if (m) {
      const [label, col] = splitPair(m[1]);
      o += `value ${toStr(label)} = ${toCol(col)};\n`;
    }
    m = take(/^limit\s+(\d+)$/);
    if (m) o += `row_limit ${m[1]};\n`;
    o += "}\n";

    let open;
    m = take(/^sum\s+(\d+)\s*\/\s*(\d+)\s+(.+)$/);
    if (m) {
      o += `sum over ${m[1]} ${toStr(m[3])};\n`;
      open = `all ${m[2]} in`;
    } else {
      m = must(/^count(?:\s+(.+)\s*(>=|<=|==|>|<)\s*(-?\d+(?:\.\d+)?))?(?:\s+over\s+(\d+)(?:\s+(\w+))?)?$/, "sum or count line");
      if (m[5] && m[5] !== period && m[5] !== period + "s") throw new Error("the window is in the read's own period: " + period);
      o += "count rows";
      if (m[2]) o += ` where ${toStr(m[1])} ${m[2]} ${m[3]}`;
      if (m[4]) o += ` over ${m[4]} ${period}s`;
      o += ";\n";
      open = `the ${period} is over`;
    }

    m = must(/^(n?sa)\s+(\d+)\s+\+?(\d+)\s+(.+)$/, "nsa or sa, still filling, +days, who");
    o += `${m[1] === "nsa" ? "not " : ""}seasonally_adjusted; no rounding; still_filling ${m[2]};\n`;
    o += `close { lands about ${m[3]} ${m[3] === "1" ? "day" : "days"} after ${toStr(m[4])}; open until ${open}; never lands => void; corrections append; }\n`;
  }

  const v = take(/^vintage\s+(?:(first_published)|(\d{4}-\d\d-\d\d))$/);
  if (v) o += v[1] ? "vintage first_published;\n" : `vintage as_of ${toStr(v[2])};\n`;
  const s = take(/^settle\s+(.+)$/);
  if (s) o += `settle on solana ${toStr(s[1])} when final;\n`;
  if (i !== L.length) throw new Error("line " + (i + 1) + " is unknown or out of order: " + L[i]);
  return o + "}\n";
}

export function contract(base) {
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
  const where = toBare(at(rule, "read", 2));
  if (kind === "bls") {
    out.push(["bls", where, at(read.body, "release", 1), at(read.body, "transform", 1)].join(" "));
  } else {
    out.push(kind + " " + where);
    const body = read.body;
    if (!body) throw new Error("a read needs a block");
    if (find(body, "rows")) out.push("rows " + toBare(at(body, "rows", 2)));
    if (find(body, "one_row_per")) out.push("per " + toBare(at(body, "one_row_per", 1), true) + "|" + colToBare(at(body, "one_row_per", 3)));
    if (at(body, "period", 1) === "week") out.push("week " + at(body, "period", 3) + " " + colToBare(at(body, "period", 5)));
    else out.push(at(body, "period", 1) + " " + colToBare(at(body, "period", 3)));
    if (find(body, "value")) out.push("value " + toBare(at(body, "value", 1), true) + "|" + colToBare(at(body, "value", 3)));
    if (find(body, "row_limit")) out.push("limit " + at(body, "row_limit", 1));

    const close = need(rule, "close");
    if (find(rule, "sum")) {
      out.push("sum " + at(rule, "sum", 2) + "/" + at(close.body, "open", 3) + " " + toBare(at(rule, "sum", 3)));
    } else {
      const c = need(rule, "count").head;
      let line = "count", k = 2;
      if (c[k] === "where") {
        line += " " + toBare(c[k + 1]) + " " + c[k + 2] + " " + c[k + 3];
        k += 4;
      }
      if (c[k] === "over") line += " over " + c[k + 1];
      out.push(line);
    }
    const adjusted = find(rule, "seasonally_adjusted") ? "sa" : "nsa";
    out.push([adjusted, at(rule, "still_filling", 1), "+" + at(close.body, "lands", 2), toBare(at(close.body, "lands", 5))].join(" "));
  }

  if (find(rule, "vintage")) {
    const v = need(rule, "vintage").head;
    out.push("vintage " + (v[1] === "as_of" ? toBare(at(rule, "vintage", 2)) : v[1]));
  }
  if (find(rule, "settle")) out.push("settle " + toBare(at(rule, "settle", 3)));

  const text = out.join("\n") + "\n";
  // Anything this surface cannot say exactly is refused here, never changed.
  if (print(lex(expand(text))) !== print(lex(base))) throw new Error("not a canonical rule: it cannot be written in this version");
  return text;
}
```