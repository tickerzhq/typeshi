//! Export the inputs and claims for a Lean replay of a counting rule: daily row counts, sums over
//! members per period, and monthly series read from a BLS release.

use crate::rule::{
    count, count_copies, csv_fields, dated, days_from_civil, hex, member_rows, monthly_levels, newest_closed, sha256,
    Cadence, Copy, Rule, Vintage, EXACT_DIGITS,
};
use std::collections::BTreeMap;
use std::fmt::Write as _;

const MODEL: &str = include_str!("../lean/DailyRows.lean");
const MONTHLY: &str = include_str!("../lean/MonthlySeries.lean");
const VINTAGE: &str = include_str!("../lean/Vintage.lean");
const SUMS: &str = include_str!("../lean/PeriodSums.lean");
const MAX_DATED_ROWS: usize = 512;
const MAX_MEMBER_ROWS: usize = 2048;

pub struct DailyReplay {
    pub proof: String,
    pub readings: BTreeMap<String, i64>,
    pub rule_hash: String,
    pub code_hash: String,
    pub source_hash: String,
}

/// Compile one bounded CSV row-count run into a standalone Lean file without executing it.
pub fn daily_rows(rule: &Rule, bytes: &[u8], since: &str, today: &str) -> Result<DailyReplay, String> {
    if rule.filter.is_some() || rule.window.is_some() {
        return Err("Lean replay of a filtered or windowed count is not written yet: lean/WindowCount.lean proves the rule itself".into());
    }
    if !rule.count_rows || rule.cadence != Cadence::Day || rule.json || rule.decimals != 0 || rule.still_filling != 0 {
        return Err("Lean replay needs a daily CSV `count rows` rule with decimals 0 and still_filling 0".into());
    }
    let since_day = days_from_civil(since).ok_or("invalid start date")?;
    let today_day = days_from_civil(today).ok_or("invalid end date")?;

    let text = String::from_utf8_lossy(bytes);
    let mut lines = text.strip_prefix('\u{feff}').unwrap_or(&text).lines();
    let period_column = rule.period.name.to_lowercase();
    let column = csv_fields(lines.next().unwrap_or(""))
        .iter()
        .position(|name| name.to_lowercase() == period_column)
        .ok_or("CSV period column is missing")?;
    let mut days: Vec<i64> = lines
        .filter_map(|line| {
            let column = csv_fields(line).into_iter().nth(column)?;
            days_from_civil(&column.chars().take(10).collect::<String>())
        })
        .take(MAX_DATED_ROWS + 1)
        .collect();
    if days.len() > MAX_DATED_ROWS {
        return Err(format!(
            "Lean replay supports at most {MAX_DATED_ROWS} dated rows per source file"
        ));
    }
    days.sort_unstable();
    let readings = count(rule, &text, since, today)?;

    let mut out = MODEL.to_owned();
    let rule_hash = rule.hash();
    let code_hash = rule.code_hash();
    let source_hash = hex(&sha256(bytes));
    // Only fixed labels, numeric data and hashes become Lean syntax. Raw fields and paths stay out.
    let _ = write!(
        out,
        "\nnamespace TypeshiReplay\n\ndef ruleHash : String := \"{rule_hash}\"\n\
         def codeHash : String := \"{code_hash}\"\n\
         def sourceHash : String := \"{source_hash}\"\n\
         def datedRows : List Int := {days:?}\n\
         def reported : List (Int × Nat) := ["
    );
    for (index, (period, value)) in readings.iter().enumerate() {
        let day = days_from_civil(period).ok_or("counter returned an invalid date")?;
        if *value < 0 {
            return Err("row counter returned a negative count".into());
        }
        if index > 0 {
            out.push_str(", ");
        }
        let _ = write!(out, "({day}, {value})");
    }
    let _ = writeln!(
        out,
        "]\n\nset_option maxRecDepth 20000 in\n\
         set_option maxHeartbeats 5000000 in\n\
         theorem readingsAgree : TypeshiDailyRows.ordered datedRows = true ∧\n\
         \x20   TypeshiDailyRows.replay ({since_day}) ({today_day}) datedRows = reported := by\n  decide\n\n\
         end TypeshiReplay"
    );
    Ok(DailyReplay {
        proof: out,
        readings,
        rule_hash,
        code_hash,
        source_hash,
    })
}

/// A Lean replay for any rule it supports: a BLS monthly series, a daily CSV row count, or a sum
/// over members per period in whole units.
pub fn replay(rule: &Rule, bytes: &[u8], since: &str, today: &str) -> Result<DailyReplay, String> {
    let text = String::from_utf8_lossy(bytes);
    if let Some((transform, levels)) = monthly_levels(rule, &text)? {
        return monthly(rule, bytes, transform, &levels, since, today);
    }
    if rule.count_rows {
        return daily_rows(rule, bytes, since, today);
    }
    sums(rule, bytes, since, today)
}

/// A month as year * 12 + (month - 1), from `YYYY-MM-DD`.
fn month_index(date: &str) -> Option<i64> {
    let year: i64 = date.get(0..4)?.parse().ok()?;
    let month: i64 = date.get(5..7)?.parse().ok()?;
    days_from_civil(date)?;
    Some(year * 12 + month - 1)
}

fn header(rule: &Rule, bytes: &[u8]) -> (String, String, String) {
    (rule.hash(), rule.code_hash(), hex(&sha256(bytes)))
}

fn monthly(
    rule: &Rule,
    bytes: &[u8],
    transform: u8,
    levels: &std::collections::BTreeMap<String, i128>,
    since: &str,
    today: &str,
) -> Result<DailyReplay, String> {
    // The counter keeps months whose first day is on or after `since` and whose next month has begun.
    let since_month = month_index(since).ok_or("invalid start date")? + i64::from(!since.ends_with("-01"));
    let closed = month_index(today).ok_or("invalid end date")?;
    let readings = count(rule, &String::from_utf8_lossy(bytes), since, today)?;
    let (rule_hash, code_hash, source_hash) = header(rule, bytes);
    let mut out = MONTHLY.to_owned();
    let pairs: Vec<String> = levels
        .iter()
        .map(|(month, level)| Ok(format!("({}, {level})", month_index(month).ok_or("invalid BLS month")?)))
        .collect::<Result<_, String>>()?;
    let claims: Vec<String> = readings
        .iter()
        .map(|(month, value)| Ok(format!("({}, {value})", month_index(month).ok_or("invalid BLS month")?)))
        .collect::<Result<_, String>>()?;
    let _ = writeln!(
        out,
        "\nnamespace TypeshiReplay\n\ndef ruleHash : String := \"{rule_hash}\"\n\
         def codeHash : String := \"{code_hash}\"\n\
         def sourceHash : String := \"{source_hash}\"\n\
         def levels : List (Int × Int) := [{}]\n\
         def reported : List (Int × Int) := [{}]\n\n\
         set_option maxRecDepth 20000 in\n\
         theorem readingsAgree : TypeshiMonthly.increasing levels = true ∧\n\
         \x20   TypeshiMonthly.replay {transform} ({since_month}) ({closed}) levels = reported := by\n  decide\n\n\
         end TypeshiReplay",
        pairs.join(", "),
        claims.join(", ")
    );
    Ok(DailyReplay {
        proof: out,
        readings,
        rule_hash,
        code_hash,
        source_hash,
    })
}

fn sums(rule: &Rule, bytes: &[u8], since: &str, today: &str) -> Result<DailyReplay, String> {
    if rule.decimals != 0 || rule.still_filling != 0 || rule.all_in == 0 {
        return Err("Lean replay needs a sum rule with decimals 0 and still_filling 0".into());
    }
    let since_day = days_from_civil(since).ok_or("invalid start date")?;
    // The first period key that is not over yet, as count's is_over decides: a month is over once
    // the next month begins, so every month keyed before the first of today's month; any other
    // period is over once its key is before today.
    let open_from = match rule.cadence {
        Cadence::Month => format!("{}01", today.get(..8).ok_or("invalid end date")?),
        _ => today.to_owned(),
    };
    let today_day = days_from_civil(&open_from).ok_or("invalid end date")?;
    let text = String::from_utf8_lossy(bytes);
    let unit = 10i128.pow(EXACT_DIGITS);
    let mut rows = vec![];
    for (period, _, value) in member_rows(rule, &text, since)? {
        let day = days_from_civil(&period).ok_or("counter returned an invalid date")?;
        if day >= today_day {
            continue;
        }
        if value % unit != 0 {
            return Err("Lean replay needs whole-number values".into());
        }
        rows.push(format!("({day}, {})", value / unit));
    }
    if rows.len() > MAX_MEMBER_ROWS {
        return Err(format!(
            "Lean replay supports at most {MAX_MEMBER_ROWS} member rows: pass a later --since"
        ));
    }
    let readings = count(rule, &text, since, today)?;
    let claims: Vec<String> = readings
        .iter()
        .map(|(period, value)| Ok(format!("({}, {value})", days_from_civil(period).ok_or("invalid date")?)))
        .collect::<Result<_, String>>()?;
    let (rule_hash, code_hash, source_hash) = header(rule, bytes);
    let mut out = SUMS.to_owned();
    let _ = writeln!(
        out,
        "\nnamespace TypeshiReplay\n\ndef ruleHash : String := \"{rule_hash}\"\n\
         def codeHash : String := \"{code_hash}\"\n\
         def sourceHash : String := \"{source_hash}\"\n\
         def rows : List (Int × Int) := [{}]\n\
         def reported : List (Int × Int) := [{}]\n\n\
         set_option maxRecDepth 20000 in\n\
         set_option maxHeartbeats 5000000 in\n\
         theorem readingsAgree : TypeshiPeriodSums.ordered rows = true ∧\n\
         \x20   TypeshiPeriodSums.replay ({since_day}) ({today_day}) {} rows = reported := by\n  decide\n\n\
         end TypeshiReplay",
        rows.join(", "),
        claims.join(", "),
        rule.all_in
    );
    Ok(DailyReplay {
        proof: out,
        readings,
        rule_hash,
        code_hash,
        source_hash,
    })
}

/// A Lean replay of a BLS monthly rule with a `vintage`, over dated copies of the release. Lean gets every
/// copy the rule reads (one, for `as_of`) and checks which copy each reading comes from.
pub fn vintage(rule: &Rule, copies: &[Copy], since: &str, today: &str) -> Result<String, String> {
    let since_month = month_index(since).ok_or("invalid start date")? + i64::from(!since.ends_with("-01"));
    let chosen = rule.vintage.as_ref().ok_or("this rule names no vintage")?;
    let mut readings: Vec<_> = count_copies(rule, copies, since, today)?.into_iter().collect();
    readings.sort_by(|a, b| (&a.1.recorded, &a.0).cmp(&(&b.1.recorded, &b.0)));
    if readings.is_empty() {
        return Err("no reading is final in these copies, so there is nothing to prove".into());
    }
    let dated = dated(chosen, copies, today)?;
    let day = |d: &str| days_from_civil(d).ok_or("invalid date");
    let mut transform = 0;
    let mut sources = vec![];
    let mut bodies = vec![];
    for c in dated {
        let Some((t, levels)) = monthly_levels(rule, &c.text)? else {
            return Err("Lean replay of a vintage needs a `read bls` rule".into());
        };
        transform = t;
        let pairs: Vec<String> = levels
            .iter()
            .map(|(month, level)| Ok(format!("({}, {level})", month_index(month).ok_or("invalid BLS month")?)))
            .collect::<Result<_, String>>()?;
        let closed = month_index(&c.recorded).ok_or("invalid recorded day")?;
        let newest = newest_closed(rule, &c.text, &c.recorded)?;
        let held = match newest.as_deref().map(month_index) {
            None => "none".to_string(),
            Some(month) => format!("some {}", month.ok_or("invalid BLS month")?),
        };
        sources.push(format!("\"{}\"", hex(&sha256(c.text.as_bytes()))));
        bodies.push(format!(
            "⟨{}, ({closed}, {held}, [{}])⟩",
            day(&c.recorded)?,
            pairs.join(", ")
        ));
    }
    let claims: Vec<String> = readings
        .iter()
        .map(|(month, x)| {
            let period = month_index(month).ok_or("invalid BLS month")?;
            Ok(format!("({period}, {}, {})", x.value, day(&x.recorded)?))
        })
        .collect::<Result<_, String>>()?;
    let kept = format!("fun r => decide (({since_month} : Int) ≤ r.1)");
    let from = |copy: String| {
        format!("(({copy}).toList.flatMap fun c => (read c.body).map fun r => (r.1, r.2, c.recorded)).filter ({kept})")
    };
    let replayed = match chosen {
        Vintage::FirstPublished => format!("(TypeshiVintage.firstPublished held read copies).filter ({kept})"),
        Vintage::AsOf(cutoff) => from(format!("TypeshiVintage.asOf ({}) copies", day(cutoff)?)),
        Vintage::Latest => from("TypeshiVintage.latest copies".into()),
    };
    let mut out = format!("{MONTHLY}\n{VINTAGE}");
    let _ = writeln!(
        out,
        "\nnamespace TypeshiReplay\n\ndef ruleHash : String := \"{}\"\n\
         def codeHash : String := \"{}\"\n\
         def sourceHashes : List String := [{}]\n\
         /-- Each copy: the day it was recorded, the month that day is in, the newest closed month it has a row for, and its levels. -/\n\
         def copies : List (TypeshiVintage.Copy (Int × Option Int × List (Int × Int))) := [{}]\n\
         def held (body : Int × Option Int × List (Int × Int)) : Option Int := body.2.1\n\
         def read (body : Int × Option Int × List (Int × Int)) : List (Int × Int) := TypeshiMonthly.replay {transform} 0 body.1 body.2.2\n\
         /-- Each reading: the month, the number, and the day its copy was recorded. -/\n\
         def reported : List (Int × Int × Int) := [{}]\n\n\
         set_option maxRecDepth 20000 in\n\
         theorem readingsAgree : TypeshiVintage.increasing copies = true ∧\n\
         \x20   (copies.all fun c => TypeshiMonthly.increasing c.body.2.2) = true ∧\n\
         \x20   {replayed} = reported := by\n  decide\n\n\
         end TypeshiReplay",
        rule.hash(),
        rule.code_hash(),
        sources.join(", "),
        bodies.join(", "),
        claims.join(", ")
    );
    Ok(out)
}
