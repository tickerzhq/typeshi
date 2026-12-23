//! `typeshi prove`: a day of a counting rule becomes one sentence, and the compiler in `lean/proven`
//! turns the sentence into a Linux program with a theorem about every file it can be given.
//!
//! The step from the rule to the sentence is plain code, tested against `count` and not proved.

use crate::rule::{days_from_civil, Cadence, Rule};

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
    if !r.count_rows || !matches!(r.cadence, Cadence::Day) {
        return Err("only a rule that counts the rows of a day can be proved so far".into());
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
