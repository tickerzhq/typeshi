//! Native CLI export of the inputs and claims for a Lean replay of a daily row-count rule.

use std::collections::BTreeMap;
use std::fmt::Write as _;
use typeshi::rule::{csv_fields, days_from_civil, hex, sha256, Cadence, Rule};

const MODEL: &str = include_str!("../lean/DailyRows.lean");
const MAX_DATED_ROWS: usize = 512;

pub(super) fn daily_rows(
    rule: &Rule,
    bytes: &[u8],
    text: &str,
    since: &str,
    today: &str,
    periods: &BTreeMap<String, i64>,
) -> Result<String, String> {
    if !rule.count_rows || rule.cadence != Cadence::Day || rule.json || rule.decimals != 0 || rule.still_filling != 0 {
        return Err("Lean replay needs a daily CSV `count rows` rule with decimals 0 and still_filling 0".into());
    }
    let since = days_from_civil(since).ok_or("invalid start date")?;
    let today = days_from_civil(today).ok_or("invalid end date")?;

    let mut lines = text.strip_prefix('\u{feff}').unwrap_or(text).lines();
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

    let mut out = MODEL.to_owned();
    let rule_hash = rule.hash();
    let binding_hash = rule.code_hash();
    let source_hash = hex(&sha256(bytes));
    // Only fixed labels, numeric data and hashes become Lean syntax. Raw fields and paths stay out.
    let _ = write!(
        out,
        "\nnamespace TypeshiReplay\n\ndef ruleHash : String := \"{rule_hash}\"\n\
         def codeHash : String := \"{binding_hash}\"\n\
         def sourceHash : String := \"{source_hash}\"\n\
         def datedRows : List Int := {days:?}\n\
         def reported : List (Int × Nat) := ["
    );
    for (index, (period, value)) in periods.iter().enumerate() {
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
         \x20   TypeshiDailyRows.replay ({since}) ({today}) datedRows = reported := by\n  decide\n\n\
         end TypeshiReplay"
    );
    Ok(out)
}
