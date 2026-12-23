//! Which version of a number a rule uses, when the source can revise it.
//!
//! A source that revises its past publishes many versions of one number. A rule that names a
//! `vintage` is counted over dated copies of the source, and the counters pick the copy: the first
//! one a period is new in, the newest one recorded by a day, or the newest there is. The last can
//! always change, so no market may settle on it. `lean/Vintage.lean` proves that a copy recorded
//! later never changes the first two.

use super::{count_copy, days_from_civil, is_date, json_string, Json, Rule};
use std::collections::BTreeMap;

/// Rules that apply from this day on must name a vintage before a market may settle on them.
/// Earlier rules keep the text and the hash they were published with.
pub const VINTAGE_REQUIRED_FROM: &str = "2026-12-23";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Vintage {
    /// The number in the first copy where its period is the newest one counted.
    FirstPublished,
    /// The number as the source stood at the end of this UTC day.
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

    /// What the counters do, in words, for a period called `p`.
    pub(super) fn words(&self, p: &str) -> String {
        match self {
            Self::FirstPublished => format!("The number is the one first published: the {p} is read from the first dated copy of the source where it is the newest {p} counted. A later revision never changes it. A {p} with no such copy is not counted."),
            Self::AsOf(day) => format!("The number is the one the source showed at the end of {day} (UTC): every {p} is read from the newest copy recorded by then. A copy recorded after that day is never used, and nothing is counted until the day is over."),
            Self::Latest => format!("The number is the one in the newest copy of the source, so any {p} can change with the next copy. No market may settle on it."),
        }
    }
}

/// The dated copies a rule may read on `today`, oldest first. Each needs its own real day.
fn dated<'a>(copies: &'a [Copy], today: &str) -> Result<Vec<&'a Copy>, String> {
    let mut by_day = BTreeMap::new();
    for c in copies {
        if !is_date(&c.recorded) || days_from_civil(&c.recorded).is_none() {
            return Err("bad_recorded_day".into());
        }
        if by_day.insert(c.recorded.as_str(), c).is_some() {
            return Err("duplicate_recorded_day".into());
        }
    }
    Ok(by_day.into_values().filter(|c| c.recorded.as_str() <= today).collect())
}

/// Count dated copies of the source under the rule's vintage. Each copy is counted as if on the
/// day it was recorded, so a period still open that day is not read from it.
pub fn count_copies(r: &Rule, copies: &[Copy], since: &str, today: &str) -> Result<BTreeMap<String, Reading>, String> {
    let Some(vintage) = &r.vintage else {
        return Err("this rule names no vintage: count one file with it, or add `vintage first_published;`".into());
    };
    let copies = dated(copies, today)?;
    let mut out = BTreeMap::new();
    let mut take = |c: &Copy, readings: Vec<(String, i64)>| {
        for (period, value) in readings {
            if period.as_str() >= since {
                let recorded = c.recorded.clone();
                out.entry(period).or_insert(Reading { value, recorded });
            }
        }
    };
    let all = |c: &Copy| count_copy(r, &c.text, "0000-00-00", &c.recorded);
    match vintage {
        Vintage::FirstPublished => {
            for c in copies {
                take(c, all(c)?.into_iter().next_back().into_iter().collect());
            }
        }
        Vintage::AsOf(day) if today <= day.as_str() => {}
        Vintage::AsOf(day) => {
            if let Some(c) = copies.into_iter().rfind(|c| c.recorded <= *day) {
                take(c, all(c)?.into_iter().collect());
            }
        }
        Vintage::Latest => {
            if let Some(c) = copies.last() {
                take(c, all(c)?.into_iter().collect());
            }
        }
    }
    Ok(out)
}

/// The generated counter for a rule with a vintage. The one-file counter stops being exported, so
/// nothing can count a file without the day it was recorded.
pub(super) fn typescript(one_file: &str, v: &Vintage) -> String {
    let private = one_file.replacen("export function count(", "function countCopy(", 1);
    let day = match v {
        Vintage::AsOf(day) => day.as_str(),
        _ => "",
    };
    format!(
        "{private}\n/** Which version of the number this rule uses. */\nexport const VINTAGE: string = {};\n/** The last day a copy may be recorded on; empty unless VINTAGE is as_of. */\nexport const AS_OF = {};\n{COPIES}",
        json_string(v.kind()),
        json_string(day)
    )
}

const COPIES: &str = r#"
/** One dated copy of the source: the UTC day it was recorded and the text it held. */
export interface Copy { recorded: string; text: string }
/** A counted number and the day of the copy it was read from. */
export interface Reading { value: number; recorded: string }

/**
 * Count dated copies of the source under VINTAGE. Each copy is counted as if on the day it was recorded, so a period
 * still open that day is not read from it. For as_of, a copy recorded after AS_OF is never opened.
 */
export function count(copies: Copy[], opts: { since?: string; today?: string } = {}): Map<string, Reading> {
  const since = opts.since ?? "0000-00-00";
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  if (!Array.isArray(copies)) throw new Error("dated_copies_needed");
  for (const { recorded } of copies) {
    const t = typeof recorded === "string" && /^\d{4}-\d{2}-\d{2}$/.test(recorded) ? Date.parse(recorded + "T00:00:00Z") : NaN;
    if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== recorded) throw new Error("bad_recorded_day");
  }
  if (new Set(copies.map((c) => c.recorded)).size !== copies.length) throw new Error("duplicate_recorded_day");
  let usable = copies.filter((c) => c.recorded <= today).sort((a, b) => (a.recorded < b.recorded ? -1 : 1));
  if (VINTAGE === "as_of") usable = today <= AS_OF ? [] : usable.filter((c) => c.recorded <= AS_OF);
  if (VINTAGE !== "first_published") usable = usable.slice(-1);
  const out = new Map<string, Reading>();
  for (const c of usable) {
    const readings = [...countCopy(c.text, { today: c.recorded })];
    for (const [period, value] of VINTAGE === "first_published" ? readings.slice(-1) : readings) {
      if (period >= since && !out.has(period)) out.set(period, { value, recorded: c.recorded });
    }
  }
  return new Map([...out].sort((a, b) => (a[0] < b[0] ? -1 : 1)));
}
"#;
