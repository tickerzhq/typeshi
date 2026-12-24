Redesign this language. It describes counters: programs that read a data file and give one number per day, week or month. Only models write and read it, so it does not have to look like words, or like any language you know. Propose ONE change. One change can be as large as a new surface for the whole program: small respellings have been tried here and gained about 1%.

# What wins

Another model writes a primer (at most 2000 tokens) for your version. A fresh model that has never seen the language reads only that primer, then writes 8 programs in one reply, once, with nothing to run. They read CSV or JSON, count rows (some with a filter and a trailing window) or sum over members, and carry facts given word for word (a counts sentence, urls, a clause, dates, names). The compiler and hidden data grade them. 2 such models are asked.

Your version replaces its parent only if it solves at least as many programs AND uses at least 2% fewer tokens (o200k_base, all program text) per solved program. A dense form nobody can write correctly from a short primer loses. Two learners missing one program is enough to lose.

The parent now: 16 of 16 solved, 268.7 tokens per solved program. Its primer was 1508 tokens. The same tasks in plain TypeScript: 16 of 16, 561.9 tokens per solved program.
Its learners got nothing wrong.

# The gate, before anyone is taught

A version is a JavaScript module with two pure functions on strings:
- `contract(base)`: a program in base typeshi, in canonical layout, to your version's text.
- `expand(text)`: your version's text back to base typeshi. Any layout of base typeshi is fine, it is normalized with print(lex(...)). Throw an Error on text that is not a valid program.

1. For every program in the corpus (the 5 below, 5 more like them, and hidden ones that use the rest of the reference: CSV and JSON, quoted column names, row_limit, monthly and weekly sums, every grade and rights status), expand(contract(p)) must be p, token for token and in the same order, and compile to byte-identical output. It must also hold when blank lines are added around the text and spaces are added at the ends of lines.
2. Broken programs (wrong week day in the sentence, a missing statement, wrong member count) must still be refused with the same error, or be impossible to write: contract may throw on them. It must never turn one into a different valid program.
3. If your text leaves out any string or number of the base program (a default, a derived value, a shared definition, a respelled date), or you call it a construct, it also needs a Lean 4 file that models the construct and proves it loses nothing, for every program of the model, such as `theorem Change.lossless (r : Rule) : expand (contract r) = r`. Core Lean only, no imports, no sorry, no warnings (an unused variable is a warning), only the standard axioms, no native_decide. You cannot run it: keep the model and proof small enough to be sure of.

The module runs in a bare JavaScript context: no imports, no node, no eval. These helpers are in scope:
```js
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
```

# Base typeshi

A program is one counting rule: `no_cap TICKER { statements }`. The ticker is capital letters and digits. Every statement ends with `;` or is a `{ ... }` block, and is said once. Strings are double quoted. Order inside a block does not matter to the compiler, but the canonical order is the one below.

| statement | means |
|---|---|
| `version N from "YYYY-MM-DD";` | the rule's version and the day it applies from |
| `rulebook "...";` | the rulebook it is published under |
| `counts "...";` | what the number counts, in a sentence. The compiler refuses a sentence that disagrees with the code: a week's end day, the bar of a filter and the length of a window have to be in it, and match |
| `unit "one" "many";` | the unit, singular then plural |
| `decimals N;` | decimals of the number, 0 to 12. A count of rows needs 0 |
| `grade reference;` | or `candidate`, or `display` |
| `source "name" { page "url"; terms "..."; }` | where a reader checks the source, and its terms |
| `rights clean { terms_page "url"; clause "..."; read_on "YYYY-MM-DD"; }` | `clean`, `consent_needed` or `blocked`, the clause quoted, the day it was read |
| `read csv "url" { ... }` | a CSV file, columns found by header name in any case |
| `read json "url" { ... }` | a JSON document, fields found by exact name |
| in a read: `rows at "a.b";` | JSON only: the path of the array of rows. Left out when the document is the array |
| in a read: `one_row_per "label" = col;` | the member column. Only for a sum |
| in a read: `period day = col;` | or `period week ending friday = col;` (any weekday, lower case), or `period month = col;` |
| in a read: `value "label" = col;` | the figure column. For a sum, or for a filter |
| in a read: `row_limit N;` | optional: refuse a response with N rows or more |
| a column name | written bare when it is a lower case word (`week_end`), as a string otherwise (`"filed-on"`, `"Region"`) |
| `sum over N "group";` | the number is the sum of the value over exactly N members |
| `count rows;` | the number is how many rows the period has. No `one_row_per`, no `value` |
| `count rows where "label" >= 70 over 7 days;` | only rows whose figure passes: `>=`, `>`, `<=`, `<` or `==` and a plain number (`-2.5`). The label is the read's `value` label. `over N days`, `weeks` or `months` (the read's own period) adds up a trailing window. `where` and `over` are each optional |
| `not seasonally_adjusted;` | or `seasonally_adjusted;` |
| `no rounding;` | always this |
| `still_filling N;` | the newest N closed periods are left out |
| `close { lands about N days after "who"; open until all N in; never lands => void; corrections append; }` | `about 1 day after` for one day. A sum closes `open until all N in;` with its own N. A count of rows closes `open until the day is over;`, or `the week`, or `the month`. The last two lines are always these |
| `vintage first_published;` | optional: which version of a revised number. Or `vintage as_of "YYYY-MM-DD";` |
| `settle on solana "address" when final;` | optional, last: a market settles on it. Needs clean rights and reference grade |
| `read bls "SERIES" { release empsit; transform change_x1000; }` | a Bureau of Labor Statistics series. Then there is no sum or count, no adjustment, rounding, still_filling or close statement |

# The parent version

The parent is base typeshi itself.

# Corpus programs

```
no_cap LAYOFFS {
    version 1 from "2026-10-07";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "People filing a first claim for unemployment insurance in the week, added across the 50 states, DC, Puerto Rico and the Virgin Islands. Not seasonally adjusted. The week ends Saturday.";
    unit "claim" "claims";
    decimals 0;
    grade reference;
    source "US Department of Labor, ETA 539 weekly claims file, state rows" {
        page "https://oui.doleta.gov/unemploy/claims.asp";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://www.dol.gov/general/aboutdol/copyright";
        clause "Materials created by the federal government are generally part of the public domain and may be used, reproduced and distributed without permission.";
        read_on "2026-10-07";
    }
    read csv "https://oui.doleta.gov/unemploy/csv/ar539.csv" {
        one_row_per "state" = st;
        period week ending saturday = rptdate;
        value "initial claims" = c3;
    }
    sum over 53 "jurisdictions";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 10 days after "the states' file";
        open until all 53 in;
        never lands => void;
        corrections append;
    }
    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
}
```

```
no_cap HOURS70 {
    version 1 from "2026-12-24";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Hourly readings of one asset's unusual trading score at 70 or more, the score an event opens at, in the 7 days ending that day (UTC). Each reading is the newest of its hour in the asset's 30 days of readings at tickerz.com/api/asset/{symbol}.";
    unit "hour" "hours";
    decimals 0;
    grade display;
    source "Tickerz Terminal, one asset's unusual trading scores (scores_30d)" {
        page "https://tickerz.com/api/asset/{symbol}";
        terms "Tickerz's own measurement. Free to read and quote with credit; a market settles on it only under a Settlement License.";
    }
    rights consent_needed {
        terms_page "https://tickerz.com/terms";
        clause "Read anything Tickerz publishes for free, and quote or chart it in articles, research and posts with credit to Tickerz and a link. To use it inside your own app or service, buy Pro, or pay per call for the data that call returns. Settling a market on an index needs a Settlement License; reselling the data as a feed or training a model on it needs a license from desk@tickerz.com. Each source's own data stays under its source's terms.";
        read_on "2026-12-24";
    }
    read json "https://tickerz.com/api/asset/{symbol}" {
        rows at "scores_30d";
        period day = ts;
        value "unusual trading score" = score;
    }
    count rows where "unusual trading score" >= 70 over 7 days;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 1 day after "the Terminal";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

```
no_cap CPI {
    version 1 from "2026-10-07";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "The month over month percent change in the US Consumer Price Index for all urban consumers, seasonally adjusted, one decimal, computed from the published index.";
    unit "percent" "percent";
    decimals 1;
    grade reference;
    source "US Bureau of Labor Statistics, Consumer Price Index, series CUSR0000SA0" {
        page "https://data.bls.gov/timeseries/CUSR0000SA0";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://www.bls.gov/opub/copyright-information.htm";
        clause "You are free to use our public domain material without specific permission, although we do ask that you cite the Bureau of Labor Statistics as the source.";
        read_on "2026-10-07";
    }
    read bls "CUSR0000SA0" {
        release cpi;
        transform pct_mom_1dp;
    }
    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
}
```

```
no_cap JOBS {
    version 2 from "2026-12-23";
    rulebook "Example, 2026-12-23";
    counts "The monthly change in total nonfarm payroll employment in the United States, seasonally adjusted, in jobs, as first published.";
    unit "job" "jobs";
    decimals 0;
    grade reference;
    source "US Bureau of Labor Statistics, Current Employment Statistics, series CES0000000001" {
        page "https://data.bls.gov/timeseries/CES0000000001";
        terms "US government work, public domain.";
    }
    rights clean {
        terms_page "https://www.bls.gov/opub/copyright-information.htm";
        clause "You are free to use our public domain material without specific permission, although we do ask that you cite the Bureau of Labor Statistics as the source.";
        read_on "2026-10-07";
    }
    read bls "CES0000000001" {
        release empsit;
        transform change_x1000;
    }
    vintage first_published;
    settle on solana "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o" when final;
}
```

```
no_cap PERM {
    version 1 from "2026-12-09";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Rows of Permits (data.nola.gov, dataset rcm3-fn58) dated on the day in filingdate, one per row of the file, as the publisher dates them. Rows dated before 2026-01-01 are not read.";
    unit "row" "rows";
    decimals 0;
    grade display;
    source "data.nola.gov, dataset rcm3-fn58, Permits" {
        page "https://data.nola.gov/d/rcm3-fn58";
        terms "Open data, CC0 1.0 Universal.";
    }
    rights clean {
        terms_page "http://creativecommons.org/publicdomain/zero/1.0/legalcode";
        clause "Affirmer hereby overtly, fully, permanently, irrevocably and unconditionally waives, abandons, and surrenders all of Affirmer's Copyright and Related Rights and associated claims and causes of action, whether now known or unknown (including existing as well as future claims and causes of action), in the Work (i) in all territories worldwide, (ii) for the maximum duration provided by applicable law or treaty (including future time extensions), (iii) in any current or future medium and for any number of copies, and (iv) for any purpose whatsoever, including without limitation commercial, advertising or promotional purposes";
        read_on "2026-12-09";
    }
    read json "https://data.nola.gov/resource/rcm3-fn58.json?$select=filingdate&$where=filingdate%20%3E%3D%20'2026-01-01T00%3A00%3A00'&$order=filingdate%20DESC&$limit=50000" {
        period day = filingdate;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 2 days after "the publisher's file";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
```

# Past proposals

### rejected: bare lines (syntax)
The whole program gets a new surface: no braces, semicolons, quotes or statement names. A program is a fixed sequence of lines. The first nine are known by position alone (header, rulebook, counts sentence, source name, source page, source terms, rights line, clause, read line). The rest are short keyword lines in a fixed order (`rows`, `per`, `day`/`week`/`month`, `value`, `limit`, `sum` or `count`, `nsa`/`sa`, `vintage`, `settle`). Every string and number of the base program is still written, unchanged. Only punctuation and fixed keywords go, such as `no rounding`, `never lands => void`, `corrections append`, `when final`, and the period word in `open until the day is over`.
Reason: gate
- the module does not load: Unexpected token 'export'
Its module:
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

# Your answer

Exactly this, nothing before or after:

NAME: a short name
KIND: syntax, dialect or construct
CHANGE: what changes, in one paragraph
WHY: why it wins, in one or two sentences
NOTES: every rule of the new text that a teacher needs and could miss from the code
THEOREMS: the full names of the Lean theorems, separated by spaces, or none
```js
the whole module
```
```lean
the Lean file, only if one is needed
```
