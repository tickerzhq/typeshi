//! `count rows where "label" >= N over M days;`: a filter on each row's figure, and a trailing window.
//!
//! Both are optional parts of `count rows`. A filter keeps a row only when its figure compares true
//! against one constant. A window replaces each period's number with the sum of the numbers of the
//! M periods that end with it, so `over 30 days` reads "in the 30 days ending that day".
//! `lean/WindowCount.lean` proves the window holds exactly M periods, that raising the bar never
//! raises a count, and that a count is bounded by the rows in its window.

use super::{civil_from_days, days_from_civil, exact, Cadence, Rule};
use std::collections::BTreeMap;

/// How a row's figure is compared with the constant.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Cmp {
    AtLeast,
    MoreThan,
    AtMost,
    LessThan,
    Exactly,
}

impl Cmp {
    /// From the punctuation as written: `>=`, `>`, `<=`, `<` or `==`.
    pub fn parse(s: &str) -> Option<Cmp> {
        Some(match s {
            ">=" => Cmp::AtLeast,
            ">" => Cmp::MoreThan,
            "<=" => Cmp::AtMost,
            "<" => Cmp::LessThan,
            "==" => Cmp::Exactly,
            _ => return None,
        })
    }

    pub fn symbol(self) -> &'static str {
        match self {
            Cmp::AtLeast => ">=",
            Cmp::MoreThan => ">",
            Cmp::AtMost => "<=",
            Cmp::LessThan => "<",
            Cmp::Exactly => "==",
        }
    }

    pub fn words(self) -> &'static str {
        match self {
            Cmp::AtLeast => "at least",
            Cmp::MoreThan => "more than",
            Cmp::AtMost => "at most",
            Cmp::LessThan => "less than",
            Cmp::Exactly => "exactly",
        }
    }

    /// Whether a figure passes, both held as exact integers at 10^-18.
    pub fn holds(self, figure: i128, at: i128) -> bool {
        match self {
            Cmp::AtLeast => figure >= at,
            Cmp::MoreThan => figure > at,
            Cmp::AtMost => figure <= at,
            Cmp::LessThan => figure < at,
            Cmp::Exactly => figure == at,
        }
    }
}

/// `where "label" OP constant`: the label is the read's `value` label, so the column it compares is named there.
#[derive(Debug, Clone)]
pub struct Filter {
    pub label: String,
    pub op: Cmp,
    /// The constant as written (`70`, `-2.5`): what the words and the bindings name.
    pub constant: String,
    /// The constant as an exact integer at 10^-18, what a figure is compared with.
    pub at: i128,
}

impl Filter {
    /// `whose unusual trading score is at least 70`.
    pub fn words(&self) -> String {
        format!("whose {} is {} {}", self.label, self.op.words(), self.constant)
    }
}

/// What `count rows` says after `rows`: the filter (label, comparison, constant as written) and the window (length
/// and unit word).
pub type Parsed = (Option<(String, Cmp, String)>, Option<(u32, String)>);

/// The parts of `count rows ...` after `rows`, already split into words. Returns the filter, the
/// window and its unit word, or what to write instead.
pub fn parse(words: &[String]) -> Result<Parsed, String> {
    const HOW: &str =
        "write `count rows;`, `count rows where \"score\" >= 70;` or `count rows where \"score\" >= 70 over 30 days;`";
    let mut i = 0;
    let mut filter = None;
    let mut window = None;
    if words.get(i).map(String::as_str) == Some("where") {
        let label = words
            .get(i + 1)
            .and_then(|w| syn::parse_str::<syn::LitStr>(w).ok())
            .map(|l| l.value())
            .ok_or(HOW)?;
        i += 2;
        // The tokenizer gives `>=` as `>` then `=`.
        let mut op = words.get(i).cloned().ok_or(HOW)?;
        if matches!(op.as_str(), ">" | "<" | "=") && words.get(i + 1).map(String::as_str) == Some("=") {
            op.push('=');
            i += 1;
        }
        let op = Cmp::parse(&op).ok_or(HOW)?;
        i += 1;
        let mut constant = String::new();
        if words.get(i).map(String::as_str) == Some("-") {
            constant.push('-');
            i += 1;
        }
        constant.push_str(words.get(i).ok_or(HOW)?);
        i += 1;
        if exact(&constant).is_none() {
            return Err(format!(
                "`{constant}` is not a plain number: compare with a constant like `70` or `-2.5`"
            ));
        }
        filter = Some((label, op, constant));
    }
    if words.get(i).map(String::as_str) == Some("over") {
        let n: u32 = words
            .get(i + 1)
            .and_then(|w| w.replace('_', "").parse().ok())
            .ok_or(HOW)?;
        let unit = words.get(i + 2).cloned().ok_or(HOW)?;
        if n == 0 || n > MAX_WINDOW {
            return Err(format!("a window holds 1 to {MAX_WINDOW} periods"));
        }
        window = Some((n, unit));
        i += 3;
    }
    if i != words.len() {
        return Err(HOW.into());
    }
    Ok((filter, window))
}

/// The longest window a rule may name, in periods: ten years of days.
pub const MAX_WINDOW: u32 = 3660;

/// The unit word a window over `n` periods of this cadence is written with.
pub fn unit_ok(cadence: &Cadence, n: u32, unit: &str) -> bool {
    let (one, many) = match cadence {
        Cadence::Day => ("day", "days"),
        Cadence::Week(_) => ("week", "weeks"),
        Cadence::Month => ("month", "months"),
    };
    unit == many || (n == 1 && unit == one)
}

/// `30 days`, `1 week`.
pub fn window_words(r: &Rule, n: u32) -> String {
    let p = r.cadence_name();
    if n == 1 {
        format!("1 {p}")
    } else {
        format!("{n} {p}s")
    }
}

/// The period `back` periods before `period` under the rule's cadence: a day, a week of seven
/// days, or a month keyed by its first day.
fn shift_back(r: &Rule, period: &str, back: u32) -> Option<String> {
    match r.cadence {
        Cadence::Day => Some(civil_from_days(days_from_civil(period)? - i64::from(back))),
        Cadence::Week(_) => Some(civil_from_days(days_from_civil(period)? - 7 * i64::from(back))),
        Cadence::Month => {
            let y: i64 = period.get(0..4)?.parse().ok()?;
            let m: i64 = period.get(5..7)?.parse().ok()?;
            let k = y * 12 + (m - 1) - i64::from(back);
            Some(format!("{:04}-{:02}-01", k.div_euclid(12), k.rem_euclid(12) + 1))
        }
    }
}

/// Each counted period's number becomes the sum over the `n` periods ending with it. A period
/// whose window starts before the first period read (the first counted one, and never before
/// `since`) is left out: part of its window was never read, so it would undercount. A period
/// inside the window with no rows adds nothing. Periods are the keys of `per_period`, all closed.
pub fn trailing(r: &Rule, per_period: &BTreeMap<String, i64>, n: u32, since: &str) -> BTreeMap<String, i64> {
    let mut out = BTreeMap::new();
    let Some(first_read) = per_period.keys().next() else {
        return out;
    };
    let floor = first_read.as_str().max(since);
    for period in per_period.keys() {
        let Some(first) = shift_back(r, period, n - 1) else {
            continue;
        };
        if first.as_str() < floor {
            continue;
        }
        let total = per_period.range(first..=period.clone()).map(|(_, v)| *v).sum();
        out.insert(period.clone(), total);
    }
    out
}
