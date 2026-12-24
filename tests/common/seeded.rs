//! The seeded files of tests/window.rs, shared with tests/blood.rs: the same rules and files for every counter.

use typeshi::rule;

/// A `count rows where "score" OP constant [over N days]` rule reading a CSV of `day,score`.
pub fn synth(op: &str, constant: &str, window: Option<u32>) -> String {
    let words = match op {
        ">=" => "at least",
        ">" => "more than",
        "<=" => "at most",
        "<" => "less than",
        _ => "exactly",
    };
    let (over, span) = match window {
        Some(1) => (" over 1 day".to_string(), " in the 1 day ending that day".to_string()),
        Some(n) => (format!(" over {n} days"), format!(" in the {n} days ending that day")),
        None => (String::new(), String::new()),
    };
    format!(
        r#"no_cap SYNTH {{
    version 1 from "2026-12-24";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Rows with a score {words} {constant}{span}.";
    unit "row" "rows";
    decimals 0;
    grade display;
    source "A seeded file" {{ page "https://example.com/"; terms "Test data."; }}
    rights clean {{ terms_page "https://example.com/terms"; clause "Test data."; read_on "2026-12-24"; }}
    read csv "https://example.com/rows.csv" {{
        period day = day;
        value "score" = score;
    }}
    count rows where "score" {op} {constant}{over};
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {{
        lands about 1 day after "the test";
        open until the day is over;
        never lands => void;
        corrections append;
    }}
}}
"#
    )
}

struct Seed(u64);
impl Seed {
    fn next(&mut self, n: u64) -> u64 {
        self.0 = self
            .0
            .wrapping_mul(6364136223846793005)
            .wrapping_add(1442695040888963407);
        (self.0 >> 33) % n
    }
}

/// 60 rows over 25 days from 2026-11-01: the files tests/window.rs and lean/WindowCount.lean recompute.
pub fn seeded_csv(seed: u64) -> String {
    seeded_csv_over(seed, "2026-11-01", 25, 60)
}

/// `rows` rows over `days` days from `start`, with gaps, repeats and one impossible day.
pub fn seeded_csv_over(seed: u64, start: &str, days: u64, rows: usize) -> String {
    let mut s = Seed(seed);
    let figures = [
        "70",
        "70.000",
        "69.5",
        "71",
        "-2.5",
        "0.5",
        "0",
        "1e2",
        "abc",
        "",
        "-3",
        "70.0000000000000000001",
    ];
    let start = rule::days_from_civil(start).unwrap();
    let mut out = String::from("day,score\n");
    for _ in 0..rows {
        // Days with gaps, repeats and one impossible day.
        let day = match s.next(20) {
            0 => "2026-02-30".to_string(),
            _ => rule::civil_from_days(start + s.next(days) as i64),
        };
        out.push_str(&format!("{day},{}\n", figures[s.next(figures.len() as u64) as usize]));
    }
    out
}

/// (name, rule source, file, since, today)
pub fn cases() -> Vec<(String, String, String, String, String)> {
    let mut all = vec![];
    let ops = [">=", ">", "<=", "<", "=="];
    let constants = ["70", "-2.5", "0.5"];
    for seed in 0..10u64 {
        let op = ops[(seed % 5) as usize];
        let c = constants[(seed % 3) as usize];
        let w = [1, 3, 7, 10, 30][(seed % 5) as usize];
        let since = if seed % 2 == 0 { "0000-00-00" } else { "2026-11-05" };
        all.push((
            format!("seed{seed}"),
            synth(op, c, Some(w)),
            seeded_csv(seed),
            since.to_string(),
            "2026-11-22".to_string(),
        ));
    }
    all
}
