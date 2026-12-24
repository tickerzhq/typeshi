//! Which version of a number a rule uses, when the source can revise it.
//!
//! A source that revises its past publishes many versions of one number. A rule that names a
//! `vintage` is counted over dated copies of the source, and the counters pick the copy: the first
//! one a period is new in, the one recorded on a day, or the newest there is. The last can always
//! change, so no market may settle on it. `lean/Vintage.lean` proves that a copy recorded later
//! never changes the first two.

use super::{count_copy, days_from_civil, is_date, json_string, newest_closed, Json, Rule};
use std::collections::BTreeMap;

/// Rules that apply from this day on must name a vintage before a market may settle on them.
/// Earlier rules keep the text and the hash they were published with.
pub const VINTAGE_REQUIRED_FROM: &str = "2026-12-23";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Vintage {
    /// The number in the first copy that counts its period while it is the newest any copy has had so far.
    FirstPublished,
    /// The number in the copy recorded on this UTC day. An older copy can't stand in for a missing
    /// one: nothing would show what the source changed in between.
    AsOf(String),
    /// The number in the newest copy. It never becomes final.
    Latest,
}

/// One dated copy of the source: the UTC day it was recorded and the bytes it held.
#[derive(Debug, Clone)]
pub struct Copy {
    pub recorded: String,
    pub text: String,
}

/// A counted number and the day of the copy it was read from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Reading {
    pub value: i64,
    pub recorded: String,
}

impl Vintage {
    /// The words after `vintage`, or None when they name no version.
    pub(super) fn parse(kind: Option<&str>, day: Option<String>, len: usize) -> Option<Self> {
        match (kind, day, len) {
            (Some("first_published"), None, 2) => Some(Self::FirstPublished),
            (Some("latest"), None, 2) => Some(Self::Latest),
            (Some("as_of"), Some(d), 3) if days_from_civil(&d).is_some() => Some(Self::AsOf(d)),
            _ => None,
        }
    }

    pub(super) fn json(&self) -> Json {
        let s = |x: &str| Json::Str(x.to_string());
        let mut kv = vec![("kind".to_string(), s(self.kind()))];
        if let Self::AsOf(day) = self {
            kv.push(("day".to_string(), s(day)));
        }
        Json::Obj(kv)
    }

    pub fn kind(&self) -> &'static str {
        match self {
            Self::FirstPublished => "first_published",
            Self::AsOf(_) => "as_of",
            Self::Latest => "latest",
        }
    }

    /// A name for the settlement program, so two vintages of one ticker are two programs.
    pub(super) fn slug(&self) -> String {
        match self {
            Self::FirstPublished => "first".into(),
            Self::AsOf(day) => format!("as_of_{}", day.replace('-', "_")),
            Self::Latest => "latest".into(),
        }
    }

    /// Whether the counters open a copy recorded on this day. A copy they do not open can hold anything.
    pub fn reads(&self, recorded: &str, today: &str) -> bool {
        match self {
            Self::AsOf(day) => recorded == day && day.as_str() < today,
            Self::FirstPublished | Self::Latest => recorded <= today,
        }
    }

    /// Why the sentence after `counts` and the `vintage` line can't both be true: what is wrong, and the fix.
    pub(super) fn disagrees(&self, sentence: &str) -> Option<(&'static str, String)> {
        let says = |x: &str| sentence.contains(x);
        let days = || (0..sentence.len()).filter_map(|i| sentence.get(i..i + 10).filter(|d| is_date(d)));
        match self {
            Self::FirstPublished if !says("first published") => Some((
                "the code reads the number as first published, the rule never says so.",
                "end the sentence with `as first published`".into(),
            )),
            Self::FirstPublished if says("revis") || says("latest") => Some((
                "the code reads the number as first published, the rule also speaks of a later one.",
                "say only `as first published`: the rule's revision policy already says what a revision does".into(),
            )),
            Self::AsOf(_) | Self::Latest if says("first published") => Some((
                "the rule says first published, the code reads another version.",
                "change the sentence, or write `vintage first_published;`".into(),
            )),
            Self::AsOf(day) if !says(day) || days().any(|d| d != day) || says("latest") => Some((
                "the code reads the number as it stood on one day, the rule doesn't name that day and only that day.",
                format!("end the sentence with `as it stood on {day}`, and name no other day"),
            )),
            Self::Latest if days().next().is_some() => Some((
                "the code reads the latest number, the rule names a day.",
                "take the day out of the sentence, or write `vintage as_of` with it".into(),
            )),
            _ => None,
        }
    }

    /// What the counters do, in words, for a period called `p`.
    pub(super) fn words(&self, p: &str, still_filling: u32) -> String {
        let past = if still_filling > 0 {
            format!(", leaving out the newest {still_filling} still filling in")
        } else {
            String::new()
        };
        match self {
            Self::FirstPublished => format!("The number is the one first published: the {p} is read from the first dated copy kept of the source that counts it while no copy has shown a newer {p} that is over{past}. A later revision never changes it. A {p} with no such copy is not counted."),
            Self::AsOf(day) => format!("The number is the one in the copy of the source recorded on {day} (UTC), and every {p} is read from that copy alone. A change the source made after the copy was taken is not in it. Nothing is counted until the day is over, or when no copy was recorded on it."),
            Self::Latest => format!("The number is the one in the newest copy of the source, so any {p} can change with the next copy. No market may settle on it."),
        }
    }
}

fn real_day(s: &str) -> bool {
    is_date(s) && days_from_civil(s).is_some()
}

/// The dated copies a rule reads on `today`, oldest first. Each needs its own real day. For `as_of`
/// that is the day's own copy, and the others are not looked at.
pub(crate) fn dated<'a>(v: &Vintage, copies: &'a [Copy], today: &str) -> Result<Vec<&'a Copy>, String> {
    if !real_day(today) {
        return Err("bad_today".into());
    }
    if !matches!(v, Vintage::AsOf(_)) && copies.iter().any(|c| !real_day(&c.recorded)) {
        return Err("bad_recorded_day".into());
    }
    let mut by_day = BTreeMap::new();
    for c in copies.iter().filter(|c| v.reads(&c.recorded, today)) {
        if by_day.insert(c.recorded.as_str(), c).is_some() {
            return Err("duplicate_recorded_day".into());
        }
    }
    match v {
        Vintage::AsOf(day) if day.as_str() < today && by_day.is_empty() => Err("no_copy_on_as_of_day".into()),
        _ => Ok(by_day.into_values().collect()),
    }
}

/// Count dated copies of the source under the rule's vintage. Each copy is counted as if on the
/// day it was recorded, so a period still open that day is not read from it.
pub fn count_copies(r: &Rule, copies: &[Copy], since: &str, today: &str) -> Result<BTreeMap<String, Reading>, String> {
    let Some(vintage) = &r.vintage else {
        return Err("this rule names no vintage: count one file with it, or add `vintage first_published;`".into());
    };
    let mut copies = dated(vintage, copies, today)?;
    let first = *vintage == Vintage::FirstPublished;
    if !first {
        copies.drain(..copies.len().saturating_sub(1));
    }
    let mut out: BTreeMap<String, Reading> = BTreeMap::new();
    let mut held: Option<String> = None;
    // `newest_closed` leaves out the periods still filling in, so the count must not leave out others.
    let whole = Rule {
        still_filling: if first { 0 } else { r.still_filling },
        ..r.clone()
    };
    for c in copies {
        let named = |e: String| format!("{e} (the copy recorded on {})", c.recorded);
        let mut readings = count_copy(&whole, &c.text, "0000-00-00", &c.recorded).map_err(named)?;
        if first {
            // Only the newest closed period the copy has a row for, and none older than an earlier copy had.
            // When the newest can't be counted or was dropped, the one before it is a revised number.
            let newest = newest_closed(r, &c.text, &c.recorded).map_err(named)?;
            readings.retain(|p, _| Some(p) == newest.as_ref() && newest >= held && !out.contains_key(p));
            held = held.max(newest);
        }
        for (period, value) in readings {
            let recorded = c.recorded.clone();
            out.insert(period, Reading { value, recorded });
        }
    }
    out.retain(|period, _| period.as_str() >= since);
    Ok(out)
}

/// The generated counter for a rule with a vintage. The one-file counter stops being exported, so
/// nothing can count a file without the day it was recorded.
pub(super) fn typescript(one_file: &str, r: &Rule, v: &Vintage) -> String {
    let rows = match (r.bls.is_some(), r.json) {
        (true, _) => BLS_PERIODS,
        (_, true) => JSON_PERIODS,
        _ => CSV_PERIODS,
    };
    let mut private = one_file.replacen("export function count(", "function countCopy(", 1);
    if *v == Vintage::FirstPublished {
        // `newestClosed` leaves out the periods still filling in, so the count must not leave out others.
        private = private.replacen(STILL_FILLING_LOOP, "", 1);
    }
    let day = match v {
        Vintage::AsOf(day) => day.as_str(),
        _ => "",
    };
    format!(
        "{private}\n/** Which version of the number this rule uses. */\nexport const VINTAGE: string = {};\n/** The day of the only copy that counts; empty unless VINTAGE is as_of. */\nexport const AS_OF = {};\n{}{COPIES}",
        json_string(v.kind()),
        json_string(day),
        rows.replace("{newestOf}", NEWEST_OF)
    )
}

const STILL_FILLING_LOOP: &str = r#"  for (let i = 0; i < STILL_FILLING; i++) {
    const last = [...out.keys()].pop();
    if (last !== undefined) out.delete(last);
  }
"#;

const BLS_PERIODS: &str = r#"
/** The newest closed month a copy has a row for, counted or not. */
function newestClosed(text: string, today: string): string | undefined {
  const rows: { year?: unknown; period?: unknown }[] = JSON.parse(text.replace(/^\uFEFF/, "")).Results.series.find((s: { seriesID?: unknown }) => s?.seriesID === SERIES).data;
  return rows
    .filter((x) => (typeof x?.year === "string" || typeof x?.year === "number") && /^\d{4}$/.test(String(x.year)))
    .filter((x) => typeof x.period === "string" && /^M(0[1-9]|1[0-2])$/.test(x.period))
    .map((x) => x.year + "-" + String(x.period).slice(1) + "-01")
    .filter((month) => month.slice(0, 7) < today.slice(0, 7))
    .sort()
    .pop();
}
"#;

const JSON_PERIODS: &str = r#"
/** The newest closed period a copy has a row for, counted or not, past those still filling in. */
function newestClosed(text: string, today: string): string | undefined {
  let node = JSON.parse(text.replace(/^\uFEFF/, ""));
  for (const step of ROWS_AT) node = node[step];
  const own = (o: unknown) => o !== null && typeof o === "object" && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, PERIOD);
  const rows: unknown[] = node.filter(own).map((o: Record<string, unknown>) => o[PERIOD]);
  return newestOf(rows, today);
}
{newestOf}"#;

const CSV_PERIODS: &str = r#"
/** The newest closed period a copy has a row for, counted or not, past those still filling in. */
function newestClosed(text: string, today: string): string | undefined {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const at = fields(lines[0] ?? "").findIndex((h) => h.toLowerCase() === PERIOD);
  return newestOf(lines.slice(1).filter(Boolean).map((line) => fields(line)[at]), today);
}
{newestOf}"#;

const NEWEST_OF: &str = r#"
function newestOf(rows: unknown[], today: string): string | undefined {
  const closed = rows
    .map((p) => (typeof p === "string" ? p.slice(0, 10) : ""))
    .filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p) && isDay(p) && p < today && isOver(p, today))
    .filter((p) => ENDS_ON < 0 || new Date(p + "T00:00:00Z").getUTCDay() === ENDS_ON)
    .filter((p) => !MONTHLY || p.slice(8, 10) === "01");
  return [...new Set(closed)].sort().reverse()[STILL_FILLING];
}
"#;

const COPIES: &str = r#"
/** One dated copy of the source: the UTC day it was recorded and the text it held. */
export interface Copy { recorded: string; text: string }
/** A counted number and the day of the copy it was read from. */
export interface Reading { value: number; recorded: string }

/** A day that exists, written YYYY-MM-DD and nothing more: a time would sort after its own day. */
function realDay(day: unknown): boolean {
  const t = typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day + "T00:00:00Z") : NaN;
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === day;
}

/**
 * Count dated copies of the source under VINTAGE. Each copy is counted as if on the day it was recorded, so a period
 * still open that day is not read from it. For as_of, only the copy recorded on AS_OF is opened.
 */
export function count(copies: Copy[], opts: { since?: string; today?: string } = {}): Map<string, Reading> {
  const since = opts.since ?? "0000-00-00";
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  if (!Array.isArray(copies)) throw new Error("dated_copies_needed");
  if (!realDay(today)) throw new Error("bad_today");
  if (VINTAGE !== "as_of" && !copies.every((c) => realDay(c.recorded))) throw new Error("bad_recorded_day");
  let usable = copies.filter((c) => (VINTAGE === "as_of" ? c.recorded === AS_OF && AS_OF < today : c.recorded <= today));
  if (new Set(usable.map((c) => c.recorded)).size !== usable.length) throw new Error("duplicate_recorded_day");
  if (VINTAGE === "as_of" && AS_OF < today && usable.length === 0) throw new Error("no_copy_on_as_of_day");
  usable.sort((a, b) => (a.recorded < b.recorded ? -1 : 1));
  if (VINTAGE !== "first_published") usable = usable.slice(-1);
  const out = new Map<string, Reading>();
  let held = "";
  for (const c of usable) {
    let readings: [string, number][];
    try {
      readings = [...countCopy(c.text, { today: c.recorded })].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    } catch (e) {
      throw new Error(`${e instanceof Error ? e.message : String(e)} (the copy recorded on ${c.recorded})`);
    }
    if (VINTAGE === "first_published") {
      // Only the newest closed period the copy has a row for, and none older than an earlier copy had. When the
      // newest can't be counted or was dropped, the one before it is a revised number.
      const newest = newestClosed(c.text, c.recorded) ?? "";
      readings = readings.filter(([period]) => period === newest && period >= held && !out.has(period));
      if (newest > held) held = newest;
    }
    for (const [period, value] of readings) out.set(period, { value, recorded: c.recorded });
  }
  return new Map([...out].filter(([period]) => period >= since));
}
"#;
