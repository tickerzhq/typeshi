//! `tock rule <file> --emit blood`: the Blood counter against `rule::count` on every committed rule and fixture,
//! the seeded files of tests/window.rs, and files written to reach each branch of the readers.
//!
//! Blood is pre-alpha and not every machine has it. The generated files are checked everywhere; the Blood programs
//! run when `TOCK_BLOOD` names a `blood` binary or `blood` is on PATH, as `TOCK_LEAN` does for Lean. CI's
//! blood job installs the version in `tock::rule::blood::BLOOD_VERSION`.

mod common;

use common::seeded::{cases, seeded_csv, seeded_csv_over, synth};
use common::{fixture, root};
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use tock::rule::{self, blood, Rule};

fn load(src: &str) -> Rule {
    rule::from_source(src).unwrap_or_else(|d| panic!("{d:?}")).remove(0)
}

fn committed(name: &str) -> Rule {
    load(&std::fs::read_to_string(root().join(format!("rules/{name}.shi"))).unwrap())
}

/// The rules in rules/ that Blood counts: every one but the BLS series.
fn blood_rules() -> Vec<String> {
    let mut names: Vec<String> = std::fs::read_dir(root().join("rules"))
        .unwrap()
        .filter_map(|e| {
            let p = e.unwrap().path();
            (p.extension()? == "shi").then(|| p.file_stem().unwrap().to_string_lossy().into_owned())
        })
        .filter(|n| blood::unsupported(&committed(n)).is_none())
        .collect();
    names.sort();
    names
}

#[test]
fn the_committed_blood_counters_are_current() {
    let names = blood_rules();
    assert_eq!(names, ["hours70", "layoffs"]);
    let how = "run the commands in docs/rules.md, Regenerating";
    for n in names {
        let r = committed(&n);
        let from = format!("rules/{n}.shi");
        let read = |f: &str| std::fs::read_to_string(root().join(format!("rules/{n}/blood/{f}"))).unwrap_or_default();
        assert_eq!(
            read("count.blood"),
            blood::counter(&r, &from),
            "rules/{n}/blood/count.blood is stale; {how}"
        );
        assert_eq!(
            read("package.blood"),
            blood::package(&r),
            "rules/{n}/blood/package.blood is stale; {how}"
        );
    }
}

#[test]
fn a_rule_blood_cannot_count_yet_is_refused_by_name() {
    for n in ["cpi", "corecpi", "jobs", "unemp"] {
        assert!(blood::unsupported(&committed(n)).unwrap().contains("BLS"), "{n}");
        let out = Command::new(env!("CARGO_BIN_EXE_tock"))
            .current_dir(root())
            .args(["rule", &format!("rules/{n}.shi"), "--emit", "blood"])
            .output()
            .unwrap();
        assert!(!out.status.success(), "{n}");
        assert!(
            String::from_utf8_lossy(&out.stderr).contains("no Blood counter yet"),
            "{n}"
        );
    }
}

#[test]
fn the_counter_names_its_rule_and_its_constants() {
    let r = committed("hours70");
    let b = blood::counter(&r, "rules/hours70.shi");
    assert!(b.contains(&format!("pub const RULE_HASH: str = \"{}\"", r.hash())));
    assert!(b.contains(&format!("pub const CODE_HASH: str = \"{}\"", r.code_hash())));
    assert!(b.contains("namespace rule_hours70"));
    assert!(b.contains("priv fn rows_at() -> Vec<str> { [\"scores_30d\"] }"));
    assert!(b.contains("priv const WINDOW: Span = 7"));
    assert!(b.contains("priv const WHERE: str = \"70\""));
    assert!(b.contains("pre-alpha"));
    // A filter gets both seeded properties; `==` has no direction, so it gets only the window bound.
    assert!(b.contains("test \"a stricter bar never counts more\""));
    assert!(b.contains("test \"a count is at most the rows in its window\""));
    let exactly = blood::counter(&load(&synth("==", "70", Some(3))), "rules/test.shi");
    assert!(!exactly.contains("a stricter bar"));
    assert!(exactly.contains("a count is at most the rows in its window"));
    // A sum has no filter, so neither property applies.
    let sum = blood::counter(&committed("layoffs"), "rules/layoffs.shi");
    assert!(!sum.contains("(seed: u64, mut random: std.Tape)"));
    // Text from the rule is a string, never code: `$` would interpolate and `"` would end it.
    let odd = load(&EVICTIONS.replace(r#""filed-on""#, r#""filed$on\"x""#));
    assert!(blood::counter(&odd, "rules/e.shi").contains(r#"priv const PERIOD: str = "filed$$on\"x""#));
}

// ---------------------------------------------------------------------------------------------------------------
// Running the Blood counter
// ---------------------------------------------------------------------------------------------------------------

/// The `blood` to run: `TOCK_BLOOD`, else `blood` on PATH. None on a machine without Blood. A `TOCK_BLOOD`
/// that does not run fails the test, so CI's blood job cannot pass by checking nothing.
fn blood_bin() -> Option<PathBuf> {
    let runs = |bin: &Path| {
        Command::new(bin)
            .arg("--version")
            .output()
            .is_ok_and(|o| o.status.success())
    };
    if let Some(bin) = std::env::var_os("TOCK_BLOOD").map(PathBuf::from) {
        assert!(runs(&bin), "TOCK_BLOOD={} does not run", bin.display());
        return Some(bin);
    }
    runs(Path::new("blood")).then(|| "blood".into())
}

/// One rule's Blood counter, built once.
struct Built {
    exe: PathBuf,
    dir: PathBuf,
    runs: std::cell::Cell<usize>,
}

fn build(bin: &Path, r: &Rule, name: &str, test: bool) -> Built {
    let dir = common::scratch(&format!("blood-{name}"));
    std::fs::write(dir.join("package.blood"), blood::package(r)).unwrap();
    std::fs::write(dir.join("count.blood"), blood::counter(r, "rules/test.shi")).unwrap();
    let run = |args: &[&str]| {
        let out = Command::new(bin).current_dir(&dir).args(args).output().unwrap();
        assert!(
            out.status.success(),
            "blood {args:?} failed for {name}:\n{}{}",
            String::from_utf8_lossy(&out.stdout),
            String::from_utf8_lossy(&out.stderr)
        );
    };
    run(&["check"]);
    if test {
        run(&["test"]);
        // The seeded properties, on more seeds than the default.
        if r.filter.is_some() {
            run(&["test", "--seeds", "64"]);
        }
    }
    let exe = dir.join("count");
    run(&["build", "-o", exe.to_str().unwrap()]);
    Built {
        exe,
        dir,
        runs: 0.into(),
    }
}

impl Built {
    /// The counter on one file: its periods and values, or Err when it refuses the file.
    fn count(&self, text: &str, since: &str, today: &str) -> Result<BTreeMap<String, i64>, String> {
        let n = self.runs.get();
        self.runs.set(n + 1);
        let file = self.dir.join(format!("in-{n}"));
        std::fs::write(&file, text).unwrap();
        let out = Command::new(&self.exe)
            .arg(&file)
            .args([since, today])
            .output()
            .unwrap();
        if !out.status.success() {
            assert_eq!(out.status.code(), Some(1), "{}", String::from_utf8_lossy(&out.stderr));
            return Err(String::from_utf8_lossy(&out.stderr).into_owned());
        }
        Ok(String::from_utf8(out.stdout)
            .unwrap()
            .lines()
            .map(|l| {
                let (p, v) = l.split_once(' ').unwrap();
                (p.to_string(), v.parse().unwrap())
            })
            .collect())
    }

    /// Both refuse the file for a row dated a day that names no period, and for no other reason.
    fn refuses_another_day(&self, r: &Rule, text: &str, since: &str, today: &str) {
        for e in [rule::count(r, text, since, today), self.count(text, since, today)] {
            let e = e.expect_err("a row on another day");
            assert!(e.starts_with("source_row_on_another_day: a row is dated "), "{e}");
        }
    }

    /// Blood and `rule::count` agree on the file: the same periods and values, or both refuse it.
    fn agrees(&self, r: &Rule, text: &str, since: &str, today: &str, what: &str) -> BTreeMap<String, i64> {
        let rust = rule::count(r, text, since, today);
        let got = self.count(text, since, today);
        match (&rust, &got) {
            (Ok(a), Ok(b)) => assert_eq!(a, b, "{what}: Blood and Rust differ"),
            (Err(_), Err(_)) => {}
            _ => panic!("{what}: Rust {rust:?}, Blood {got:?}"),
        }
        rust.unwrap_or_default()
    }
}

#[test]
fn every_committed_rule_counts_the_same_in_blood_and_rust() {
    let Some(bin) = blood_bin() else { return };
    // $LAYOFFS: the Labor Department's ar539.csv from 2026-08-01, as read on 2026-12-07.
    let r = committed("layoffs");
    let b = build(&bin, &r, "layoffs", true);
    let file = fixture("rules/ar539-from-2026-08-01.csv");
    let weeks = b.agrees(&r, &file, "2026-08-01", "2026-12-07", "ar539");
    assert!(weeks.len() >= 17, "{weeks:?}");
    b.agrees(
        &r,
        &file,
        "2026-08-01",
        "2026-11-28",
        "ar539 before the last week is over",
    );
    b.agrees(&r, &file, "2026-10-01", "2026-12-07", "ar539 from October");
    // One row moved to a Friday refuses the file.
    let friday = file.replacen("2026-11-28", "2026-11-27", 1);
    b.refuses_another_day(&r, &friday, "2026-08-01", "2026-12-07");
    b.agrees(&r, &friday, "2026-11-28", "2026-12-07", "the Friday is before since");
    // A jurisdiction missing, a row twice, a row that disagrees, a header that changed.
    let without_wy: String = file
        .lines()
        .filter(|l| !l.starts_with("\"WY\""))
        .map(|l| format!("{l}\n"))
        .collect();
    assert!(b
        .agrees(&r, &without_wy, "2026-08-01", "2026-12-07", "no WY")
        .is_empty());
    let mut twice = file.clone();
    twice.push_str(file.lines().nth(1).unwrap());
    twice.push('\n');
    b.agrees(&r, &twice, "2026-08-01", "2026-12-07", "a row twice");
    let clash = format!("{file}{}\n", file.lines().nth(1).unwrap().replacen(",341,", ",342,", 1));
    b.agrees(&r, &clash, "2026-08-01", "2026-12-07", "a row that disagrees");
    b.agrees(
        &r,
        "st,week,ic\nAK,2026-11-28,1\n",
        "2026-01-01",
        "2026-12-07",
        "a changed header",
    );
    b.agrees(
        &r,
        &format!("\u{feff}{}", file.replace('\n', "\r\n")),
        "2026-08-01",
        "2026-12-07",
        "BOM and CRLF",
    );

    // $HOURS70: one asset's hourly scores from tickerz.com, as read on 2026-12-24.
    let r = committed("hours70");
    let b = build(&bin, &r, "hours70", true);
    let doc = fixture("rules/asset-btc-2026-12-24.json");
    let days = b.agrees(&r, &doc, "2026-11-25", "2026-12-24", "btc");
    assert_eq!(days.len(), 23);
    b.agrees(&r, &doc, "0000-00-00", "2026-12-24", "btc from the start");
    b.agrees(&r, &doc, "2026-12-10", "2026-12-20", "btc in December");
    let edge = r#"{"scores_30d":[{"ts":"2026-12-01T00:00:00Z","score":null},{"ts":"2026-12-01T01:00:00Z","score":80},{"ts":"2026-12-02T00:00:00Z","score":"70"},{"ts":"2026-12-03T00:00:00Z","score":69.5},{"ts":"2026-12-04T00:00:00Z","score":70}]}"#;
    for (since, today) in [("0000-00-00", "2026-12-10"), ("2026-11-20", "2026-12-30")] {
        b.agrees(&r, edge, since, today, "a null, a string and a fraction");
    }
    b.agrees(
        &r,
        r#"{"scores_30d":[{"ts":"2026-12-01T00:00:00Z"}]}"#,
        "0000-00-00",
        "2026-12-10",
        "no score field",
    );
}

#[test]
fn the_seeded_files_count_the_same_in_blood_and_rust() {
    let Some(bin) = blood_bin() else { return };
    for (name, src, csv, since, today) in cases() {
        let r = load(&src);
        let b = build(&bin, &r, &name, true);
        b.agrees(&r, &csv, &since, &today, &name);
        // The same rule on every other seed's file, so each comparison meets every kind of figure.
        for other in 0..10 {
            b.agrees(
                &r,
                &seeded_csv(other),
                &since,
                &today,
                &format!("{name} on seed{other}"),
            );
            // 90 rows over 50 days, so a 30-day window closes and its count is compared.
            let wide = seeded_csv_over(other, "2026-10-01", 50, 90);
            let what = format!("{name} on wide seed{other}");
            let counts = b.agrees(&r, &wide, "0000-00-00", &today, &what);
            assert!(!counts.is_empty(), "{what} counted no period");
            b.agrees(&r, &wide, "2026-10-05", &today, &format!("{what} from October 5"));
        }
    }
    // A long history: 20,000 days, one row each, through the sliding window.
    let r = load(&synth(">=", "70", Some(30)));
    let b = build(&bin, &r, "long", false);
    let start = rule::days_from_civil("1970-01-01").unwrap();
    let mut csv = String::from("day,score\n");
    for i in 0..20_000i64 {
        csv.push_str(&format!("{},{}\n", rule::civil_from_days(start + i), (i * 37) % 101));
    }
    assert_eq!(
        b.agrees(&r, &csv, "0000-00-00", "2030-01-01", "long").len(),
        20_000 - 29
    );
}

// ---------------------------------------------------------------------------------------------------------------
// The other shapes: a JSON sum, `count rows` in both formats, a row limit, months, places and still filling
// ---------------------------------------------------------------------------------------------------------------

const EVICTIONS: &str = r#"
no_cap EVICTIONS {
    version 1 from "2026-12-09";
    rulebook "Rulebook v0.2, 2026-10-04";
    counts "Eviction filings logged in the day, added across the five boroughs.";
    unit "filing" "filings";
    decimals 0;
    grade candidate;
    source "City court filings" { page "https://data.example.gov/evictions"; terms "Open data, CC0."; }
    rights clean { terms_page "https://data.example.gov/terms"; clause "Open data."; read_on "2026-12-09"; }
    read json "https://data.example.gov/api/evictions.json" {
        rows at "data.items";
        one_row_per "borough" = Borough;
        period day = "filed-on";
        value "filings" = n;
    }
    sum over 5 "boroughs";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 2 days after "the court's daily file";
        open until all 5 in;
        never lands => void;
        corrections append;
    }
}
"#;

fn doc(rows: &[&str]) -> String {
    format!(r#"{{"meta":{{"n":1}},"data":{{"items":[{}]}}}}"#, rows.join(","))
}

/// Five boroughs on 2026-12-01 and 2026-12-02, with every kind of member and figure the reader takes or skips.
fn borough_docs() -> Vec<(&'static str, String)> {
    let five = |day: &str, n: [&str; 5]| -> Vec<String> {
        ["BX", "BK", "MN", "QN", "SI"]
            .iter()
            .zip(n)
            .map(|(b, n)| format!(r#"{{"Borough":"{b}","filed-on":"{day}","n":{n}}}"#))
            .collect()
    };
    let mut a = five("2026-12-01", ["1", "2", "3", "4", "5"]);
    a.extend(five(
        "2026-12-02T09:00:00",
        ["\"10\"", "2.0", "1e1", "-0", "9007199254740991"],
    ));
    let a: Vec<&str> = a.iter().map(String::as_str).collect();
    let mut all = vec![("whole", doc(&a))];
    let mut more = a.clone();
    more.extend([
        // lower case is the same member, the same figure again is no conflict
        r#"{"Borough":"bx","filed-on":"2026-12-01","n":1}"#,
        // a member written as a number, an escaped key and a key given twice (the last one counts)
        r#"{"Borough":7,"filed-on":"2026-12-03","n":1,"n":2}"#,
        r#"{"Bor\u006fugh":"MN","filed-on":"2026-12-03","n":"3.5"}"#,
        r#"{"Borough":"\ud83d\ude00","filed-on":"2026-12-03","n":"0.5"}"#,
        r#"{"Borough":"\ud800","filed-on":"2026-12-03","n":"0.25"}"#,
        r#"{"Borough":"SI","filed-on":"2026-12-03","n":"0.75"}"#,
        // no period, a period that is not a string, a day no calendar has, no member, a figure past a double
        r#"{"Borough":"BX","n":1}"#,
        r#"{"Borough":"BX","filed-on":20261204,"n":1}"#,
        r#"{"Borough":"BX","filed-on":"2026-02-30","n":1}"#,
        r#"{"filed-on":"2026-12-04","n":1}"#,
        r#"{"Borough":"BK","filed-on":"2026-12-04","n":9007199254740993}"#,
        r#"[1,2]"#,
        r#"null"#,
    ]);
    all.push(("every member and figure", doc(&more)));
    let mut clash = a.clone();
    clash.push(r#"{"Borough":"BX","filed-on":"2026-12-01","n":2}"#);
    all.push(("a member that disagrees", doc(&clash)));
    all.push(("an empty array", doc(&[])));
    all.push(("not JSON", "{\"data\":{\"items\":[}}".into()));
    all.push(("a trailing comma", doc(&a).replace("]}}", ",]}}")));
    all.push(("no rows there", r#"{"data":{"items":{}}}"#.into()));
    all.push(("no data", r#"{"meta":{}}"#.into()));
    all.push(("rows without fields", doc(&[r#"{"x":1}"#])));
    all.push(("stray text", format!("{} x", doc(&a))));
    all.push((
        "a bad escape",
        doc(&[r#"{"Borough":"\q","filed-on":"2026-12-01","n":1}"#]),
    ));
    all.push((
        "a leading zero",
        doc(&[r#"{"Borough":"BX","filed-on":"2026-12-01","n":01}"#]),
    ));
    all
}

#[test]
fn a_json_sum_counts_the_same_in_blood_and_rust() {
    let Some(bin) = blood_bin() else { return };
    let r = load(EVICTIONS);
    let b = build(&bin, &r, "evictions", true);
    // Not every case is a refusal: the whole file counts both days, a string, a fraction and an exponent included.
    let whole = b.agrees(&r, &borough_docs()[0].1, "0000-00-00", "2026-12-10", "whole");
    assert_eq!(whole["2026-12-01"], 15);
    assert_eq!(whole["2026-12-02"], 10 + 2 + 10 + 9_007_199_254_740_991);
    for (what, d) in borough_docs() {
        for (since, today) in [
            ("0000-00-00", "2026-12-10"),
            ("2026-12-02", "2026-12-10"),
            ("0000-00-00", "2026-12-02"),
        ] {
            b.agrees(&r, &d, since, today, what);
        }
    }
    // A running total that leaves the i128 range at 10^-18 in the order the members are read, and not in key order
    // (BK, BX, MN, QN, SI), which is the order Rust sums them in: the day counts 1 in both.
    let big = "100000000000000000000";
    let doc = format!(
        r#"{{"data":{{"items":[{}]}}}}"#,
        [
            ("BK", big.to_string()),
            ("MN", big.to_string()),
            ("BX", format!("-{big}")),
            ("QN", format!("-{big}")),
            ("SI", "1".to_string())
        ]
        .iter()
        .map(|(b, n)| format!(r#"{{"Borough":"{b}","filed-on":"2026-12-01","n":"{n}"}}"#))
        .collect::<Vec<_>>()
        .join(",")
    );
    let order = b.agrees(
        &r,
        &doc,
        "0000-00-00",
        "2026-12-10",
        "a total that fits only in key order",
    );
    assert_eq!(order.get("2026-12-01"), Some(&1), "{order:?}");
    // The document itself the array, two places past the point, and the newest day still filling.
    let r = load(
        &EVICTIONS
            .replace("        rows at \"data.items\";\n", "")
            .replace("decimals 0;", "decimals 2;")
            .replace("still_filling 0;", "still_filling 1;"),
    );
    let b = build(&bin, &r, "evictions-places", false);
    for (what, d) in borough_docs() {
        let bare = d
            .trim_start_matches(r#"{"meta":{"n":1},"data":{"items":"#)
            .trim_end_matches("}}");
        b.agrees(&r, bare, "0000-00-00", "2026-12-10", what);
    }
}

/// `count rows;` over the same file in either format.
fn filings(format: &str) -> String {
    let mut s = EVICTIONS
        .replace("EVICTIONS", "FILINGS")
        .replace("        one_row_per \"borough\" = Borough;\n", "")
        .replace("        value \"filings\" = n;\n", "")
        .replace("sum over 5 \"boroughs\";", "count rows;")
        .replace("open until all 5 in;", "open until the day is over;")
        .replace("added across the five boroughs", "one per row of the court's file");
    if format == "csv" {
        s = s
            .replace("read json", "read csv")
            .replace("        rows at \"data.items\";\n", "");
    }
    s
}

#[test]
fn count_rows_counts_the_same_in_blood_and_rust() {
    let Some(bin) = blood_bin() else { return };
    let r = load(&filings("csv"));
    let b = build(&bin, &r, "filings-csv", false);
    let csv = "Filed-On,other\n2026-12-02,x\n2026-12-01T05:00:00,\"a,b\"\n2026-11-30\n\n2026-12-01,\"say \"\"hi\"\"\"\ninvalid\n2026-12-03\n";
    for (since, today) in [
        ("0000-00-00", "2026-12-03"),
        ("2026-12-01", "2026-12-05"),
        ("0000-00-00", "2026-11-30"),
    ] {
        b.agrees(&r, csv, since, today, "filings csv");
    }
    b.agrees(&r, "day\n2026-12-01\n", "0000-00-00", "2026-12-05", "no period column");
    // 3,000 rows in one day: each row is its own member, found by key, not by a scan of the day's rows.
    let many = format!("filed-on\n{}", "2026-12-01\n".repeat(3000));
    assert_eq!(
        b.agrees(&r, &many, "0000-00-00", "2026-12-05", "3,000 rows in a day")["2026-12-01"],
        3000
    );
    b.agrees(&r, "", "0000-00-00", "2026-12-05", "an empty file");
    // A row limit refuses a response that may be capped, before a row is read.
    let capped = load(&filings("csv").replace("        period day", "        row_limit 3;\n        period day"));
    let c = build(&bin, &capped, "filings-capped", false);
    c.agrees(
        &capped,
        "filed-on\n2026-12-01\n2026-12-01\n",
        "0000-00-00",
        "2026-12-05",
        "under the limit",
    );
    c.agrees(
        &capped,
        "filed-on\n2026-12-01\n\n2026-12-01\n2026-12-02\n",
        "0000-00-00",
        "2026-12-05",
        "at the limit",
    );

    let r = load(&filings("json"));
    let b = build(&bin, &r, "filings-json", false);
    let d = doc(&[
        r#"{"filed-on":"2026-12-01"}"#,
        r#"{"filed-on":"2026-12-01T10:00:00","x":1}"#,
        r#"{"filed-on":5}"#,
        r#"{"filed-on":"2026-12-02"}"#,
        r#"{"other":"2026-12-02"}"#,
    ]);
    b.agrees(&r, &d, "0000-00-00", "2026-12-05", "filings json");
    b.agrees(
        &r,
        &doc(&[r#"{"other":1}"#]),
        "0000-00-00",
        "2026-12-05",
        "rows without a period",
    );
    let capped = load(&filings("json").replace("        period day", "        row_limit 2;\n        period day"));
    let c = build(&bin, &capped, "filings-json-capped", false);
    c.agrees(&capped, &d, "0000-00-00", "2026-12-05", "a json row limit");
}

#[test]
fn weeks_and_months_close_the_same_in_blood_and_rust() {
    let Some(bin) = blood_bin() else { return };
    // Months, keyed by their first day, with a window of 3 months and a filter.
    let monthly = synth(">", "0", Some(3))
        .replace("period day = day;", "period month = day;")
        .replace(" over 3 days;", " over 3 months;")
        .replace("in the 3 days ending that day", "in the 3 months ending that month")
        .replace("open until the day is over;", "open until the month is over;");
    let r = load(&monthly);
    let b = build(&bin, &r, "monthly", true);
    // A row with no readable figure is not a row of the rule, so its day refuses nothing.
    let mut csv = String::from("day,score\n");
    for (i, m) in ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-05"]
        .iter()
        .enumerate()
    {
        csv.push_str(&format!("{m}-01,{i}\n{m}-01,-1\n{m}-15,abc\n"));
    }
    for today in ["2026-03-31", "2026-04-01", "2026-06-01"] {
        b.agrees(&r, &csv, "0000-00-00", today, "months");
        b.agrees(&r, &csv, "2026-01-01", today, "months from January");
    }
    assert!(!rule::count(&r, &csv, "0000-00-00", "2026-06-01").unwrap().is_empty());
    // A row on another day refuses the file, whether it passes the filter or not, unless it is before `since`.
    for row in ["2025-12-15,9", "2025-12-15,-1"] {
        let off = format!("{csv}{row}\n");
        b.refuses_another_day(&r, &off, "0000-00-00", "2026-06-01");
        b.agrees(&r, &off, "2026-01-01", "2026-06-01", "the other day is before since");
    }
    // Weeks ending Saturday, summed over a window of 2 weeks.
    let weekly = synth("<=", "-2.5", Some(2))
        .replace("period day = day;", "period week ending saturday = day;")
        .replace(" over 2 days;", " over 2 weeks;")
        .replace("in the 2 days ending that day", "in the 2 weeks ending that week")
        .replace("open until the day is over;", "open until the week is over;");
    let r = load(&weekly);
    let b = build(&bin, &r, "weekly", true);
    for seed in 0..10 {
        // Daily dates are refused; the same rows moved to the Saturday their week ends on are counted.
        let daily = seeded_csv(seed);
        b.refuses_another_day(&r, &daily, "0000-00-00", "2026-11-29");
        let counts = b.agrees(
            &r,
            &by_saturday(&daily),
            "0000-00-00",
            "2026-12-31",
            &format!("weeks on seed{seed}"),
        );
        assert!(!counts.is_empty(), "seed{seed} counted no week");
    }
    // `count rows` with no filter, in both formats, over three rows a day from 2026-08-01 to 2026-11-30.
    let days = rule::days_from_civil("2026-08-01").unwrap()..=rule::days_from_civil("2026-11-30").unwrap();
    let days: Vec<String> = days.map(rule::civil_from_days).collect();
    for (format, cadence, period) in [("csv", "month", "month"), ("json", "week", "week ending saturday")] {
        let r = load(
            &filings(format)
                .replace("period day =", &format!("period {period} ="))
                .replace("until the day is over", &format!("until the {cadence} is over")),
        );
        let b = build(&bin, &r, &format!("filings-{cadence}"), false);
        let file = |dates: &[&String]| match format {
            "csv" => format!(
                "filed-on\n{}",
                dates.iter().map(|d| format!("{d}\n{d}\n{d}\n")).collect::<String>()
            ),
            _ => {
                let rows: Vec<String> = dates.iter().map(|d| format!(r#"{{"filed-on":"{d}"}}"#)).collect();
                doc(&rows.iter().map(String::as_str).collect::<Vec<_>>())
            }
        };
        b.refuses_another_day(&r, &file(&days.iter().collect::<Vec<_>>()), "2026-08-01", "2026-12-10");
        // Every seventh day from Saturday 2026-08-01, or the first of each month, is keyed as the rule reads it.
        let keyed: Vec<&String> = match cadence {
            "week" => days.iter().step_by(7).collect(),
            _ => days.iter().filter(|d| d.ends_with("-01")).collect(),
        };
        let counts = b.agrees(&r, &file(&keyed), "2026-08-01", "2026-12-10", cadence);
        assert_eq!(counts.len(), keyed.len(), "{cadence}");
    }
}

/// Each row of a `day,score` file moved to the Saturday its week ends on.
fn by_saturday(csv: &str) -> String {
    csv.lines()
        .map(|l| {
            let Some((date, rest)) = l.split_once(',') else {
                return format!("{l}\n");
            };
            let Some(day) = rule::days_from_civil(date) else {
                return format!("{l}\n");
            };
            let saturday = rule::civil_from_days(day + (6 - (day + 4)).rem_euclid(7));
            format!("{saturday},{rest}\n")
        })
        .collect()
}
