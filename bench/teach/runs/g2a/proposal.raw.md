NAME: say only the unusual
KIND: construct
CHANGE: The parent's lines and their order stay, but a value is no longer written when it is the usual one or when another line already says it. Version 1, decimals 0, 0 still-filling periods and "not seasonally adjusted" are left out. A plural that is the singular plus `s` is left out. The rights read date is left out when it equals the from-date. The second member count of a sum is left out, and so is the filter's label, which the `value` line already gives. Dates in the header, the rights line and `vintage` are written as eight digits (`20261007`). Any value that is not the usual one is still written, so nothing is lost, and mismatches such as `53/52` stay visible for the compiler to refuse.
WHY: By a hand count this removes roughly 15 to 20 of about 150 tokens per program, all of it repeated or default material rather than facts. The learner has less to write in a line order that already scored 16 of 16, and the longer spellings of these fields are still accepted.
NOTES: One program is one block of lines, and each item below is exactly one line. Never wrap a long sentence or clause. Blank lines are ignored.
Lines 1 to 9 are always present, always in this order, and have no keyword except where shown:
1. `TICKER date grade unit`, for example `LAYOFFS 20261007 reference claim`. The date is the from-date as eight digits, YYYYMMDD. Grade is `reference`, `candidate` or `display`.
   - Version: left out when it is 1. Otherwise write `v2` right after the ticker: `JOBS v2 20261223 reference job`.
   - Decimals: left out when 0. Otherwise write the number between grade and unit: `CPI 20261007 reference 1 percent|percent`.
   - Unit: write only the singular when the plural is exactly the singular plus `s` (`claim` means claim, claims). In every other case write both with a bar: `percent|percent`, `entry|entries`, `person|people`.
2. The rulebook.
3. The counts sentence.
4. The source name.
5. The source page url.
6. The source terms.
7. `status terms-page-url`, for example `clean https://x.gov/terms`. Status is `clean`, `consent_needed` or `blocked`. This means the terms were read on the from-date of line 1. If they were read on any other day, that day must be written between the two: `clean 20261007 https://x.gov/terms`. Always compare the two dates.
8. The clause, word for word.
9. `csv url`, `json url`, or `bls SERIES release transform` (for example `bls CES0000000001 empsit change_x1000`).
Then the short lines, each at most once, best in this order:
- `rows a.b` : JSON only, the path of the array of rows. Leave it out when the document itself is the array.
- `per label|column` : the member column. Required for a sum, forbidden for a count.
- `day column`, `month column`, or `week friday column` : the period column. A week always names its last day in lower case.
- `value label|column` : the figure column. Required for a sum or a filter, forbidden for a count without a filter.
- `limit N` : optional, refuse a response with N rows or more.
- Exactly one of: `sum 53 jurisdictions` (member count, group name; the count is written once); `count` ; `count >= 70` ; `count over 7` ; `count >= 70 over 7`. The filter tests the figure of the `value` line, so its label is not repeated. Operators are `>=`, `>`, `<=`, `<`, `==`, and the number is plain, such as `-2.5`. `over N` is a trailing window of N of the read's own periods, so no period word is needed.
- `+10 the states' file` : about how many days after, then who it lands after. Required for every csv or json program. This form means not seasonally adjusted, with no periods left out as still filling. If the newest 2 closed periods are left out, write `2 +10 the states' file`. If the number is seasonally adjusted, start with `sa`: `sa +10 the states' file`, or `sa 2 +10 the states' file`. The plus sign is always written.
- `vintage first_published` or `vintage 20261201` (as of that date) : optional.
- `settle address` : optional, only with `clean` rights and `reference` grade.
A `bls` program has only the nine lines and optionally `vintage` and `settle`.
Eight-digit dates are only for the header, the rights line and `vintage`. Dates inside texts (rulebook, counts sentence, clause, urls) are copied exactly as given.
Text is written without quotes. Quote marks and apostrophes inside a text are written as they are. Column names are written as they appear in the file, also with capitals, spaces or hyphens (`day Filed On` for a column named Filed On). Only a label, unit or column that itself contains `|` has to be put in double quotes.
Compiler rules that still hold: the counts sentence must agree with the code. It has to contain the week's end day for a weekly rule (`The week ends Saturday.`), the number of a filter, and the length of a window (`in the 7 days ending that day`). A count of rows needs decimals 0. Nothing is written for rounding, for when a period closes, for missing data or for corrections, because these are always the same.
Full example of a sum:
`LAYOFFS 20261007 reference claim`
`Rulebook v0.2, 2026-10-04`
`First claims in the week, added across 53 jurisdictions. The week ends Saturday.`
`US Department of Labor, ETA 539`
`https://oui.doleta.gov/unemploy/claims.asp`
`US government work, public domain.`
`clean https://www.dol.gov/general/aboutdol/copyright`
`Materials created by the federal government are generally part of the public domain.`
`csv https://oui.doleta.gov/unemploy/csv/ar539.csv`
`per state|st`
`week saturday rptdate`
`value initial claims|c3`
`sum 53 jurisdictions`
`+10 the states' file`
`settle 838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o`
The lines after the read line of a filtered JSON count with a window:
`rows scores_30d`
`day ts`
`value unusual trading score|score`
`count >= 70 over 7`
`+1 the Terminal`
THEOREMS: Compact.putBack_leaveOut Compact.Day.read_compact Compact.Day.respelled Compact.Day.readOr_lossless Compact.Number.lossless Compact.lossless
```js
const WHOLE = /^"(?:\\[^]|[^"\\])*"$/;
const BARE = /^[a-z_][a-z0-9_]*$/;
const TIMING = /^(?:(nsa|sa)\s+)?(?:(\d+)\s+)?\+\s*(\d+)\s+(.+)$/;
const SLOT = {
  rows: "rows", per: "per", day: "period", week: "period", month: "period", value: "value", limit: "limit",
  sum: "number", count: "number", vintage: "vintage", settle: "settle",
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

// 20261007 (or 2026-10-07) -> "2026-10-07" as a base string token
function toDate(raw) {
  const m = /^(\d{4})-?(\d\d)-?(\d\d)$/.exec(raw.trim());
  if (!m) throw new Error("expected a date as YYYYMMDD, got: " + raw);
  return '"' + m[1] + "-" + m[2] + "-" + m[3] + '"';
}

// "2026-10-07" as a base string token -> 20261007
function fromDate(s) {
  const m = /^"(\d{4})-(\d\d)-(\d\d)"$/.exec(s);
  if (!m) throw new Error("not a date: " + s);
  return m[1] + m[2] + m[3];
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

// the usual plural of a base string token: the same text with an s at its end
function plural(one) {
  return one.slice(0, -1) + 's"';
}

// "claim" or "percent|percent" -> two base string tokens
function splitUnit(raw) {
  const s = raw.trim();
  if (WHOLE.test(s) || !s.includes("|")) {
    const one = toStr(s);
    return [one, plural(one)];
  }
  const p = splitPair(s);
  return [toStr(p[0]), toStr(p[1])];
}

function match(re, line, what) {
  const m = re.exec(line);
  if (!m) throw new Error("expected " + what + ", got: " + line);
  return m;
}

function expand(text) {
  const L = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (L.length < 9) throw new Error("a program has at least nine lines");

  const h = match(/^([A-Z][A-Z0-9]*)(?:\s+v?(\d+))?\s+(\d{4}-?\d\d-?\d\d)\s+(reference|candidate|display)(?:\s+(\d+))?\s+(\S.*)$/, L[0], "TICKER date grade unit");
  const from = toDate(h[3]);
  const unit = splitUnit(h[6]);
  let o = `no_cap ${h[1]} { version ${h[2] || "1"} from ${from};\n`;
  o += `rulebook ${toStr(L[1])};\ncounts ${toStr(L[2])};\n`;
  o += `unit ${unit[0]} ${unit[1]}; decimals ${h[5] || "0"}; grade ${h[4]};\n`;
  o += `source ${toStr(L[3])} { page ${toStr(L[4])}; terms ${toStr(L[5])}; }\n`;
  const r = match(/^(clean|consent_needed|blocked)\s+(?:(\d{4}-?\d\d-?\d\d)\s+)?(\S.*)$/, L[6], "rights status, date read if it is not the from-date, terms page");
  o += `rights ${r[1]} { terms_page ${toStr(r[3])}; clause ${toStr(L[7])}; read_on ${r[2] ? toDate(r[2]) : from}; }\n`;
  const rd = match(/^(csv|json|bls)\s+(.+)$/, L[8], "csv, json or bls");

  // the short lines, each at most once
  const got = {};
  for (const line of L.slice(9)) {
    const t = TIMING.exec(line);
    let slot, entry;
    if (t) {
      slot = "timing";
      entry = { key: "timing", rest: "", line, t };
    } else {
      const m = match(/^([a-z]+)(?:\s+(.+))?$/, line, "a keyword line");
      slot = Object.prototype.hasOwnProperty.call(SLOT, m[1]) ? SLOT[m[1]] : null;
      if (!slot) throw new Error("unknown line: " + line);
      entry = { key: m[1], rest: m[2] || "", line };
    }
    if (got[slot]) throw new Error("said twice: " + line);
    got[slot] = entry;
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
    let label = null;
    if (got.value) {
      const p = splitPair(got.value.rest);
      label = toStr(p[0]);
      o += `value ${label} = ${toCol(p[1])};\n`;
    }
    if (got.limit) o += `row_limit ${match(/^\d+$/, got.limit.rest, "limit N")[0]};\n`;
    o += "}\n";

    const nl = need("number", "sum or count");
    let open;
    if (nl.key === "sum") {
      const m = match(/^(\d+)(?:\s*\/\s*(\d+))?\s+(.+)$/, nl.rest, "sum N group");
      o += `sum over ${m[1]} ${toStr(m[3])};\n`;
      open = `all ${m[2] || m[1]} in`;
    } else {
      const m = match(/^count(?:(?:\s+(.+))?\s*(>=|<=|==|>|<)\s*(-?\d+(?:\.\d+)?))?(?:\s+over\s+(\d+)(?:\s+([a-z]+))?)?$/, nl.line, "count, count >= 70, or count >= 70 over 7");
      o += "count rows";
      if (m[2]) {
        const said = (m[1] || "").trim();
        if (!said && label === null) throw new Error("a filter needs a value line");
        o += ` where ${said ? toStr(said) : label} ${m[2]} ${m[3]}`;
      }
      if (m[4]) o += ` over ${m[4]} ${m[5] || period + "s"}`;
      o += ";\n";
      open = `the ${period} is over`;
    }

    const t = need("timing", "+days who").t;
    o += `${t[1] === "sa" ? "" : "not "}seasonally_adjusted; no rounding; still_filling ${t[2] || "0"};\n`;
    o += `close { lands about ${t[3]} ${t[3] === "1" ? "day" : "days"} after ${toStr(t[4])}; open until ${open}; never lands => void; corrections append; }\n`;
  }

  if (got.vintage) {
    const v = got.vintage.rest;
    if (v === "first_published") o += "vintage first_published;\n";
    else o += `vintage as_of ${toDate(v)};\n`;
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
  const version = at(rule, "version", 1);
  const from = fromDate(at(rule, "version", 3));
  const decimals = at(rule, "decimals", 1);
  const one = at(rule, "unit", 1), many = at(rule, "unit", 2);
  const unit = toBare(one, true) + (plural(one) === many ? "" : "|" + toBare(many, true));
  const head = [top[0].head[1]];
  if (version !== "1") head.push("v" + version);
  head.push(from, at(rule, "grade", 1));
  // a unit that starts with a digit would be read as the decimals, so then the 0 is written
  if (decimals !== "0" || /^\d/.test(unit)) head.push(decimals);
  head.push(unit);
  out.push(head.join(" "));
  out.push(toBare(at(rule, "rulebook", 1)));
  out.push(toBare(at(rule, "counts", 1)));
  const source = need(rule, "source");
  out.push(toBare(at(rule, "source", 1)));
  out.push(toBare(at(source.body, "page", 1)));
  out.push(toBare(at(source.body, "terms", 1)));
  const rights = need(rule, "rights");
  const readOn = fromDate(at(rights.body, "read_on", 1));
  out.push(at(rule, "rights", 1) + " " + (readOn === from ? "" : readOn + " ") + toBare(at(rights.body, "terms_page", 1)));
  out.push(toBare(at(rights.body, "clause", 1)));

  const read = need(rule, "read");
  const kind = at(rule, "read", 1);
  const url = toBare(at(rule, "read", 2));
  const body = read.body;
  if (!body) throw new Error("a read needs a block");
  if (kind === "bls") {
    out.push(["bls", url, at(body, "release", 1), at(body, "transform", 1)].join(" "));
  } else {
    out.push(kind + " " + url);
    if (find(body, "rows")) out.push("rows " + toBare(at(body, "rows", 2)));
    if (find(body, "one_row_per")) out.push("per " + toBare(at(body, "one_row_per", 1), true) + "|" + colToBare(at(body, "one_row_per", 3)));
    const period = at(body, "period", 1);
    if (period === "week") out.push("week " + at(body, "period", 3) + " " + colToBare(at(body, "period", 5)));
    else out.push(period + " " + colToBare(at(body, "period", 3)));
    const label = find(body, "value") ? at(body, "value", 1) : null;
    if (label !== null) out.push("value " + toBare(label, true) + "|" + colToBare(at(body, "value", 3)));
    if (find(body, "row_limit")) out.push("limit " + at(body, "row_limit", 1));

    const close = need(rule, "close");
    if (find(rule, "sum")) {
      const members = at(rule, "sum", 2), closes = at(close.body, "open", 3);
      // two counts that differ both stay visible, so the compiler can refuse them
      out.push("sum " + members + (closes === members ? "" : "/" + closes) + " " + toBare(at(rule, "sum", 3)));
    } else {
      const c = need(rule, "count").head;
      let line = "count", k = 2;
      if (c[k] === "where") {
        if (c.length < k + 4) throw new Error("incomplete statement: count");
        // a label that is not the value line's stays visible, so the compiler can refuse it
        if (c[k + 1] !== label) line += " " + toBare(c[k + 1]);
        line += " " + c[k + 2] + " " + c[k + 3];
        k += 4;
      }
      if (c[k] === "over") {
        line += " over " + c[k + 1];
        // a window that is not in the read's own period stays visible, so the compiler can refuse it
        if (c[k + 2] !== period + "s") line += " " + c[k + 2];
      }
      out.push(line);
    }
    const still = at(rule, "still_filling", 1);
    out.push((find(rule, "seasonally_adjusted") ? "sa " : "") + (still === "0" ? "" : still + " ") +
      "+" + at(close.body, "lands", 2) + " " + toBare(at(close.body, "lands", 5)));
  }

  if (find(rule, "vintage")) {
    const v = at(rule, "vintage", 1);
    out.push("vintage " + (v === "as_of" ? fromDate(at(rule, "vintage", 2)) : v));
  }
  if (find(rule, "settle")) out.push("settle " + toBare(at(rule, "settle", 3)));

  const text = out.join("\n") + "\n";
  // Anything this surface cannot say exactly is refused here, never changed.
  if (print(lex(expand(text))) !== print(lex(base))) throw new Error("not a canonical rule: it cannot be written in this version");
  return text;
}
```
```lean
namespace Compact

/-- A value is left out when it is the usual one. -/
def leaveOut {α : Type} [DecidableEq α] (usual x : α) : Option α :=
  if x = usual then none else some x

/-- A value that was left out is the usual one. -/
def putBack {α : Type} (usual : α) : Option α → α
  | none => usual
  | some x => x

theorem putBack_leaveOut {α : Type} [DecidableEq α] (usual x : α) :
    putBack usual (leaveOut usual x) = x := by
  unfold leaveOut
  split
  · next h =>
    subst h
    rfl
  · rfl

/-- A date is eight digits. -/
structure Day where
  y1 : Char
  y2 : Char
  y3 : Char
  y4 : Char
  m1 : Char
  m2 : Char
  d1 : Char
  d2 : Char
deriving DecidableEq

/-- The base spelling, YYYY-MM-DD. -/
def Day.base (d : Day) : List Char :=
  [d.y1, d.y2, d.y3, d.y4, '-', d.m1, d.m2, '-', d.d1, d.d2]

/-- The new spelling, YYYYMMDD. -/
def Day.compact (d : Day) : List Char :=
  [d.y1, d.y2, d.y3, d.y4, d.m1, d.m2, d.d1, d.d2]

def Day.read : List Char → Option Day
  | [a, b, c, d, e, f, g, h] => some ⟨a, b, c, d, e, f, g, h⟩
  | _ => none

theorem Day.read_compact (d : Day) : Day.read d.compact = some d := rfl

theorem Day.respelled (d : Day) :
    (Day.read d.compact).map Day.base = some d.base := rfl

/-- A read date that is not written is the from-date. -/
def Day.readOr (usual : Day) : Option (List Char) → Option Day
  | none => some usual
  | some t => Day.read t

theorem Day.readOr_lossless (usual d : Day) :
    Day.readOr usual ((leaveOut usual d).map Day.compact) = some d := by
  unfold leaveOut
  split
  · next h =>
    subst h
    rfl
  · rfl

/-- The number: a sum with its two member counts, a plain count, or a filter
with the label of the value line and the label it names itself. -/
inductive Number where
  | sum (members closes : Nat) (group : String)
  | count
  | filter (valueLabel label test : String)

inductive ShortNumber where
  | sum (members : Nat) (closes : Option Nat) (group : String)
  | count
  | filter (valueLabel : String) (label : Option String) (test : String)

def Number.contract : Number → ShortNumber
  | .sum m c g => .sum m (leaveOut m c) g
  | .count => .count
  | .filter v l t => .filter v (leaveOut v l) t

def ShortNumber.expand : ShortNumber → Number
  | .sum m c g => .sum m (putBack m c) g
  | .count => .count
  | .filter v l t => .filter v (putBack v l) t

theorem Number.lossless (n : Number) : n.contract.expand = n := by
  cases n with
  | sum m c g => simp only [Number.contract, ShortNumber.expand, putBack_leaveOut]
  | count => rfl
  | filter v l t => simp only [Number.contract, ShortNumber.expand, putBack_leaveOut]

structure Rule where
  version : Nat
  day : Day
  decimals : Nat
  one : String
  many : String
  readOn : Day
  still : Nat
  adjusted : Bool
  number : Number

structure Short where
  version : Option Nat
  day : List Char
  decimals : Option Nat
  one : String
  many : Option String
  readOn : Option (List Char)
  still : Option Nat
  adjusted : Option Bool
  number : ShortNumber

def contract (r : Rule) : Short :=
  { version := leaveOut 1 r.version
    day := r.day.compact
    decimals := leaveOut 0 r.decimals
    one := r.one
    many := leaveOut (r.one ++ "s") r.many
    readOn := (leaveOut r.day r.readOn).map Day.compact
    still := leaveOut 0 r.still
    adjusted := leaveOut false r.adjusted
    number := r.number.contract }

def expand (s : Short) : Option Rule :=
  match Day.read s.day with
  | none => none
  | some day =>
    match Day.readOr day s.readOn with
    | none => none
    | some readOn =>
      some
        { version := putBack 1 s.version
          day := day
          decimals := putBack 0 s.decimals
          one := s.one
          many := putBack (s.one ++ "s") s.many
          readOn := readOn
          still := putBack 0 s.still
          adjusted := putBack false s.adjusted
          number := s.number.expand }

theorem lossless (r : Rule) : expand (contract r) = some r := by
  cases r with
  | mk version day decimals one many readOn still adjusted number =>
    simp only [expand, contract, Day.read_compact, Day.readOr_lossless,
      putBack_leaveOut, Number.lossless]

end Compact
```