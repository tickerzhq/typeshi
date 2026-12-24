//! `typeshi prove`: a day of a counting rule becomes one sentence, and the compiler in `lean/proven`
//! turns the sentence into a Linux program with a theorem about every file it can be given.
//!
//! The step from the rule to the sentence is plain code, tested against `count` and not proved.

use crate::rule::{count, days_from_civil, is_over, Cadence, Rule};

/// All that Lean may say about a certificate: the theorem rests on its three usual axioms.
pub const ACCEPTED: &str = "'program_answers' depends on axioms: [propext, Classical.choice, Quot.sound]";

/// What the program counts, in the words `lean/proven` reads. `at_least` asks whether the count
/// reaches a number, which is what a yes or no question about a day settles on.
pub fn sentence(r: &Rule, day: &str, at_least: Option<u32>) -> Result<String, String> {
    if days_from_civil(day).is_none() {
        return Err(format!("`{day}` is not a date like 2026-12-07"));
    }
    if r.json {
        return Err("only a rule that reads a csv can be proved: this one reads json".into());
    }
    if r.filter.is_some() || r.window.is_some() {
        return Err(
            "a filtered or windowed count can't be proved by this command yet: lean/WindowCount.lean proves the rule"
                .into(),
        );
    }
    if !r.count_rows || !matches!(r.cadence, Cadence::Day) {
        return Err("only a rule that counts the rows of a day can be proved so far".into());
    }
    if r.vintage.is_some() {
        return Err("a rule with a `vintage` can't be proved: it picks one of several dated copies of the source, and the theorem is about one file".into());
    }
    let column = r.period.name.to_lowercase();
    if column.is_empty() || column.trim() != column || column.contains('"') || !column.is_ascii() {
        return Err(format!(
            "the column `{}` can't be proved: its name needs plain ASCII letters",
            r.period.name
        ));
    }
    let ask = match at_least {
        None => "count rows".to_string(),
        Some(n) => format!("at least {n} rows"),
    };
    let limit = r.row_limit.map(|n| format!(" refuse {n} rows")).unwrap_or_default();
    Ok(format!("{ask} where \"{column}\" begins {day}{limit}"))
}

/// Whether the rule reports this day at all, as `count` decides it: the day must be over on `today`,
/// and it must not be one of the newest days that the rule calls still filling in. The theorem is about
/// the rows of the file and knows neither.
pub fn reported(r: &Rule, day: &str, text: &str, today: &str) -> Result<(), String> {
    if !is_over(r, day, today) {
        return Err(format!(
            "{day} is not over on {today}, so the rule does not count it yet"
        ));
    }
    if r.still_filling > 0 {
        let mut whole = r.clone();
        whole.still_filling = 0;
        let days = count(&whole, text, "", today)?;
        let newest: Vec<_> = days.keys().rev().take(r.still_filling as usize).collect();
        if newest.last().is_none_or(|first| day >= first.as_str()) {
            return Err(format!(
                "the rule leaves out the newest {} days of the file as still filling in, and {day} is one of them or later",
                r.still_filling
            ));
        }
    }
    Ok(())
}

/// What the number that the program prints means.
pub fn meaning(printed: &str) -> Result<i64, String> {
    match printed.trim_end_matches('\n').parse::<i64>() {
        Ok(-1) => Err("the file has no such column: the source changed its shape, so nothing is counted".into()),
        Ok(-2) => Err("the file has as many rows as the source gives at most, so it may be cut short".into()),
        Ok(n) if n >= 0 => Ok(n),
        _ => Err("the program printed something that is not a count".into()),
    }
}

/// The program that a certificate is about: its rows of hexadecimal, each up to 48 bytes.
pub fn certified(certificate: &str) -> Option<Vec<u8>> {
    let mut bytes = vec![];
    for row in certificate.lines().filter_map(|l| l.strip_prefix("  0x")) {
        let row = row.trim_end_matches([',', ']']).as_bytes();
        for pair in row.chunks(2) {
            bytes.push(u8::from_str_radix(std::str::from_utf8(pair).ok().filter(|p| p.len() == 2)?, 16).ok()?);
        }
    }
    (!bytes.is_empty()).then_some(bytes)
}
