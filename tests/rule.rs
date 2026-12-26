//! `no_cap` counting rules. The live `$LAYOFFS` rule, written in tock, has to compile to the
//! exact bytes tickerz.com serves and hashes, and its counter has to reproduce the published weeks
//! from the Labor Department's own file. Every generated file is checked fresh.

mod common;

use common::{fixture, root};
use tock::rule::{self, Rule};
use tock::{transpile, Options};

/// sha256 of the canonical JSON of $LAYOFFS rule version 1, as tickerz.com/api/indices/layoffs/rule
/// served it on 2026-12-07 and the oracle's Solana feed holds it.
const LIVE_HASH: &str = "366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f";

fn layoffs() -> Rule {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let mut rules = rule::from_source(&src).unwrap_or_else(|d| panic!("{d:?}"));
    assert_eq!(rules.len(), 1);
    rules.remove(0)
}

#[test]
fn compiles_to_the_live_rule_byte_for_byte() {
    let r = layoffs();
    // tests/fixtures/rules/layoffs.tickerz.json: ruleJson(ruleFor("LAYOFFS")) from tickerz's
    // src/lib/oracle/rules.ts, whose hash get_rule returned live.
    assert_eq!(r.json(), fixture("rules/layoffs.tickerz.json").trim_end());
    assert_eq!(r.hash(), LIVE_HASH);
}

#[test]
fn every_generated_file_is_fresh() {
    let r = layoffs();
    let from = "rules/layoffs.shi";
    let read = |p: &str| std::fs::read_to_string(root().join(p)).unwrap_or_else(|e| panic!("{p}: {e}"));
    let how = "regenerate it: see docs/rules.md, Regenerating";
    assert_eq!(
        read("rules/layoffs/rule.json"),
        format!("{}\n", r.json()),
        "rules/layoffs/rule.json is stale; {how}"
    );
    assert_eq!(
        read("rules/layoffs/RULE.md"),
        rule::text(&r, from),
        "rules/layoffs/RULE.md is stale; {how}"
    );
    assert_eq!(
        read("rules/layoffs/count.ts"),
        rule::typescript(&r, from),
        "rules/layoffs/count.ts is stale; {how}"
    );
    assert_eq!(
        read("examples/trenches/programs/layoffs_settle/src/lib.rs"),
        rule::anchor(&r, from).unwrap(),
        "the settlement program is stale; {how}"
    );
    assert_eq!(
        read("examples/trenches/programs/layoffs_settle/Cargo.toml"),
        rule::anchor_manifest(&r),
        "the settlement program's Cargo.toml is stale; {how}"
    );
}

#[test]
fn the_generated_words_come_from_the_code() {
    let r = layoffs();
    assert_eq!(r.rows_text(), "state rows, initial claims (c3), week ending Saturday");
    assert_eq!(r.aggregation_text(), "sum over the 53 jurisdictions");
    let t = rule::text(&r, "rules/layoffs.shi");
    for s in [
        LIVE_HASH,
        "column `c3`",
        "column `rptdate`",
        "only while the feed's rule hash is the hash above",
    ] {
        assert!(t.contains(s), "the rule text should say {s:?}");
    }
    assert!(
        !t.contains('\u{2014}') && !t.contains('\u{2013}'),
        "no em or en dashes in reader text"
    );
}

/// (period, value now, value as first published, revised) from tickerz-open prints/LAYOFFS.csv.
fn published() -> Vec<(String, i64, i64, bool)> {
    fixture("rules/layoffs-prints-from-2026-08-01.csv")
        .lines()
        .skip(1)
        .map(|l| {
            let f: Vec<&str> = l.split(',').collect();
            (
                f[1].to_string(),
                f[2].parse().unwrap(),
                f[3].parse().unwrap(),
                f[4] == "true",
            )
        })
        .collect()
}

#[test]
fn the_counter_reproduces_the_published_weeks() {
    let r = layoffs();
    // The Labor Department's ar539.csv, every row from 2026-08-01, as read on 2026-12-07
    // (User-Agent tickerz-agent/tock), byte for byte.
    let weeks = rule::count(
        &r,
        &fixture("rules/ar539-from-2026-08-01.csv"),
        "2026-08-01",
        "2026-12-07",
    )
    .unwrap();
    let record = published();
    assert_eq!(weeks.len(), record.len());
    let mut first = 0;
    for (period, now, signed, revised) in &record {
        assert_eq!(weeks.get(period), Some(now), "{period}");
        if !revised {
            assert_eq!(weeks.get(period), Some(signed), "{period} as first published");
            first += 1;
        }
    }
    // 15 weeks are as first published; the source revised three after Tickerz signed them, and the
    // record keeps both numbers (2026-10-10: 191,033 signed, 191,099 now).
    assert_eq!(first, 15);
}

#[test]
fn a_week_not_closed_or_not_complete_is_not_counted() {
    let r = layoffs();
    let file = fixture("rules/ar539-from-2026-08-01.csv");
    let before = rule::count(&r, &file, "2026-08-01", "2026-11-28").unwrap();
    assert!(!before.contains_key("2026-11-28"), "a week keyed today has not closed");

    // Drop Wyoming's row for the newest week: 52 of 53 in, so the week stays open.
    let without_wy: String = file
        .lines()
        .filter(|l| !l.starts_with("\"WY\",\"2026-11-28\""))
        .map(|l| format!("{l}\n"))
        .collect();
    let w = rule::count(&r, &without_wy, "2026-08-01", "2026-12-07").unwrap();
    assert!(!w.contains_key("2026-11-28") && w.contains_key("2026-11-21"));

    // Wyoming twice with one figure counts once; twice with two figures makes the week unreadable.
    let wy = file.lines().find(|l| l.starts_with("\"WY\",\"2026-11-28\"")).unwrap();
    let twice = format!("{file}{wy}\n");
    assert_eq!(
        rule::count(&r, &twice, "2026-08-01", "2026-12-07")
            .unwrap()
            .get("2026-11-28"),
        Some(&181_457)
    );
    let other = wy.replacen(",328,", ",329,", 1);
    let conflict = format!("{file}{other}\n");
    assert!(!rule::count(&r, &conflict, "2026-08-01", "2026-12-07")
        .unwrap()
        .contains_key("2026-11-28"));

    // A file that lost its columns is refused, not read as zero.
    assert!(rule::count(&r, "st,week,ic\nAK,2026-11-28,1\n", "2026-01-01", "2026-12-07").is_err());
}

#[test]
fn a_rule_is_not_a_program() {
    // `tock check` reads a rule file without asking for a stealth_launch, and finds nothing wrong.
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let o = transpile(&src, &Options::default()).unwrap_or_else(|d| panic!("{d:?}"));
    assert!(o.diags.iter().all(|d| !d.is_error()), "{:?}", o.diags);
}

#[test]
fn shi009_refuses_words_that_disagree_with_the_code() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let code = |s: &str| {
        rule::from_source(s)
            .err()
            .map(|d| d.iter().filter_map(|x| x.code).collect::<Vec<_>>())
            .unwrap_or_default()
    };
    assert_eq!(
        code(&src.replace("The week ends Saturday.", "The week ends Friday.")),
        vec!["SHI009"]
    );
    assert_eq!(
        code(&src.replace("Not seasonally adjusted.", "Seasonally adjusted.")),
        vec!["SHI009"]
    );
    assert_eq!(
        code(&src.replace("open until all 53 in;", "open until all 52 in;")),
        vec!["SHI009"]
    );
    assert_eq!(code(&src.replace("grade reference;", "grade display;")), vec!["SHI009"]);
    // Without the settle line, a display rule is fine: published, never settled.
    let display = src.replace("grade reference;", "grade display;");
    let display = display.replace(
        "    settle on solana \"838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o\" when final;\n",
        "",
    );
    let r = rule::from_source(&display)
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    assert!(!rule::settleable(&r) && rule::anchor(&r, "x").is_none());
}

#[test]
fn a_missing_part_is_named() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let d = rule::from_source(&src.replace("    still_filling 0;\n", "")).unwrap_err();
    assert!(d.iter().any(|x| x.msg.contains("never says `still_filling`")), "{d:?}");
}

/// The same digits the TypeScript counter's `exact` is checked against in tests/rules/count.test.mts.
const EXACT_CASES: &[(&str, i128)] = &[
    ("0.964", 964_000_000_000_000_000),
    ("-4.5", -4_500_000_000_000_000_000),
    ("1e3", 1_000_000_000_000_000_000_000),
    ("2.5e-18", 3),
    ("-2.5e-18", -3),
    ("2.4e-19", 0),
    ("1.23456789012345678949", 1_234_567_890_123_456_789),
    (".5", 500_000_000_000_000_000),
];

#[test]
fn the_code_hash_covers_the_column_bindings() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let base = layoffs();
    let one = |s: &str| rule::from_source(s).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    let row = one(&src.replace("\"state\" = st;", "\"state\" = state_code;"));
    let period = one(&src.replace("saturday = rptdate;", "saturday = reflecting_week_ended;"));
    // The published hash is the words alone (tickerz-rule/1), so it stays the live one...
    assert_eq!(row.hash(), LIVE_HASH);
    assert_eq!(period.hash(), LIVE_HASH);
    // ...and the code hash, which names that hash and every binding the counters read, moves.
    assert_ne!(row.code_hash(), base.code_hash());
    assert_ne!(period.code_hash(), base.code_hash());
    assert_ne!(row.code_hash(), period.code_hash());
    assert!(base.bindings_json().contains(LIVE_HASH));
    assert!(base.bindings_json().contains("\"row\":\"st\"") && base.bindings_json().contains("\"period\":\"rptdate\""));
}

#[test]
fn values_are_summed_exactly_whatever_the_row_order() {
    for (s, want) in EXACT_CASES {
        assert_eq!(rule::exact(s), Some(*want), "{s}");
    }
    assert_eq!(rule::exact("NaN"), None);
    assert_eq!(rule::exact("1e400"), None);
    // Three members, two decimals. In floating point 0.964 + 0.517 + 0.424 rounds to 1.90 or 1.91
    // depending on the order; the exact sum is 1.905, which rounds half up to 1.91 in every order.
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let small = src
        .replace("sum over 53", "sum over 3")
        .replace("all 53 in", "all 3 in")
        .replace("decimals 0;", "decimals 2;");
    let r = rule::from_source(&small).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    let rows = [
        "\"AK\",\"2026-11-28\",0.964",
        "\"CA\",\"2026-11-28\",0.517",
        "\"PR\",\"2026-11-28\",0.424",
    ];
    for order in [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] {
        let csv = std::iter::once("st,rptdate,c3")
            .chain(order.iter().map(|&i| rows[i]))
            .collect::<Vec<_>>()
            .join("\n");
        let got = rule::count(&r, &csv, "2026-01-01", "2026-12-07").unwrap();
        assert_eq!(got.get("2026-11-28"), Some(&191), "order {order:?}");
    }
    // The real file, rows reversed, counts the same.
    let file = fixture("rules/ar539-from-2026-08-01.csv");
    let mut lines: Vec<&str> = file.lines().collect();
    lines[1..].reverse();
    let base = layoffs();
    assert_eq!(
        rule::count(&base, &lines.join("\n"), "2026-08-01", "2026-12-07").unwrap(),
        rule::count(&base, &file, "2026-08-01", "2026-12-07").unwrap()
    );
}

#[test]
fn a_day_that_does_not_exist_is_not_a_period() {
    for d in [
        "2025-02-29",
        "1900-02-29",
        "2026-04-31",
        "2026-13-01",
        "2026-00-10",
        "2026-06-00",
    ] {
        assert_eq!(rule::days_from_civil(d), None, "{d}");
    }
    for d in ["2024-02-29", "2000-02-29", "2026-04-30", "2026-12-31"] {
        let n = rule::days_from_civil(d).unwrap_or_else(|| panic!("{d}"));
        assert_eq!(rule::civil_from_days(n), d);
    }
    // 2025-02-29 would key a week ending Saturday (it rolls to Saturday Mar 1); it is not counted.
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let small = src
        .replace("sum over 53", "sum over 1")
        .replace("all 53 in", "all 1 in");
    let r = rule::from_source(&small).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    let got = rule::count(
        &r,
        "st,rptdate,c3\nAK,2025-02-29,5\nAK,2025-03-01,7",
        "2025-01-01",
        "2026-01-01",
    )
    .unwrap();
    assert_eq!(got.into_iter().collect::<Vec<_>>(), vec![("2025-03-01".to_string(), 7)]);
}

#[test]
fn a_monthly_market_opens_only_on_the_first() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let monthly = src
        .replace("period week ending saturday = rptdate;", "period month = rptdate;")
        .replace(" The week ends Saturday.", "");
    let r = rule::from_source(&monthly)
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    let program = rule::anchor(&r, "rules/monthly.shi").unwrap();
    assert!(program.contains("day_of_month(period_start / 86_400) == 1"));
    assert!(program.contains("fn day_of_month(days: i64) -> i64"));
    // The generated day_of_month is civil_from_days's day: check it on every day of four years.
    fn day_of_month(days: i64) -> i64 {
        let z = days + 719_468;
        let era = z.div_euclid(146_097);
        let doe = z - era * 146_097;
        let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        let mp = (5 * doy + 2) / 153;
        doy - (153 * mp + 2) / 5 + 1
    }
    assert!(program.contains("let mp = (5 * doy + 2) / 153;"));
    let start = rule::days_from_civil("2023-01-01").unwrap();
    for n in start..start + 4 * 366 {
        let civil = rule::civil_from_days(n);
        assert_eq!(day_of_month(n), civil[8..10].parse::<i64>().unwrap(), "{civil}");
    }
}

/// Run the TypeScript counter tock writes for `r` on `csv`, with Node, and return what it counts.
fn ts_count(r: &Rule, csv: &str, since: &str, today: &str) -> Vec<(String, f64)> {
    ts_run(r, csv, since, today).unwrap_or_else(|e| panic!("{e}"))
}

/// The same, and the error the counter threw when it counted nothing.
fn ts_run(r: &Rule, csv: &str, since: &str, today: &str) -> Result<Vec<(String, f64)>, String> {
    // One directory per call: the tests run in parallel, so a shared one would mix their files.
    static RUN: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = RUN.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("tock-ts-{}-{n}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("count.ts"), rule::typescript(r, "rules/test.shi")).unwrap();
    std::fs::write(dir.join("in.csv"), csv).unwrap();
    std::fs::write(
        dir.join("run.mts"),
        format!(
            "import {{ readFileSync }} from \"node:fs\";\nimport {{ count }} from \"./count.ts\";\nconst m = count(readFileSync(new URL(\"./in.csv\", import.meta.url), \"utf8\"), {{ since: \"{since}\", today: \"{today}\" }});\nconsole.log(JSON.stringify([...m]));\n"
        ),
    )
    .unwrap();
    let out = std::process::Command::new("node")
        .args(["--experimental-strip-types", "--no-warnings"])
        .arg(dir.join("run.mts"))
        .output()
        .expect("node 22 or later runs the generated TypeScript counter");
    let _ = std::fs::remove_dir_all(&dir);
    if !out.status.success() {
        return Err(String::from_utf8_lossy(&out.stderr).into_owned());
    }
    let pairs: Vec<(String, f64)> = String::from_utf8(out.stdout)
        .unwrap()
        .trim()
        .trim_start_matches('[')
        .trim_end_matches(']')
        .split("],[")
        .filter(|s| !s.is_empty())
        .map(|p| {
            let p = p.trim_matches(|c| c == '[' || c == ']');
            let (k, v) = p.split_once(',').unwrap();
            (k.trim_matches('"').to_string(), v.parse().unwrap())
        })
        .collect();
    Ok(pairs)
}

fn one_member(src: &str) -> String {
    src.replace("sum over 53", "sum over 1")
        .replace("all 53 in", "all 1 in")
}

#[test]
fn a_total_too_big_for_a_print_is_skipped_by_both_counters() {
    // 10,000,000 at 12 decimals is 10^19 as a scaled integer: past i64, which a print carries.
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let r = rule::from_source(&one_member(&src).replace("decimals 0;", "decimals 12;"))
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    let csv = "st,rptdate,c3\nAK,2026-11-21,10000000\nAK,2026-11-28,1000000";
    let rust = rule::count(&r, csv, "2026-01-01", "2026-12-07").unwrap();
    assert_eq!(
        rust.into_iter().collect::<Vec<_>>(),
        vec![("2026-11-28".to_string(), 1_000_000_000_000_000_000)]
    );
    assert_eq!(
        ts_count(&r, csv, "2026-01-01", "2026-12-07"),
        vec![("2026-11-28".to_string(), 1_000_000.0)]
    );
}

#[test]
fn a_month_counts_only_once_it_is_over() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let monthly = one_member(&src)
        .replace("period week ending saturday = rptdate;", "period month = rptdate;")
        .replace(" The week ends Saturday.", "");
    let r = rule::from_source(&monthly)
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    let csv = "st,rptdate,c3\nAK,2026-11-01,5\nAK,2026-12-01,7";
    // On Dec 2, December is not over: only November counts.
    let want = vec![("2026-11-01".to_string(), 5)];
    assert_eq!(
        rule::count(&r, csv, "2026-01-01", "2026-12-02")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
    assert_eq!(
        ts_count(&r, csv, "2026-01-01", "2026-12-02"),
        vec![("2026-11-01".to_string(), 5.0)]
    );
    // On Dec 1, November has just ended; on Nov 30 it has not.
    assert_eq!(rule::count(&r, csv, "2026-01-01", "2026-12-01").unwrap().len(), 1);
    assert!(rule::count(&r, csv, "2026-01-01", "2026-11-30").unwrap().is_empty());
    assert!(ts_count(&r, csv, "2026-01-01", "2026-11-30").is_empty());
    // January closes into the next year.
    let jan = "st,rptdate,c3\nAK,2026-12-01,9";
    assert!(rule::count(&r, jan, "2026-01-01", "2026-12-31").unwrap().is_empty());
    assert_eq!(rule::count(&r, jan, "2026-01-01", "2027-01-01").unwrap().len(), 1);
}

#[test]
fn a_month_is_keyed_by_its_first_day_only() {
    let src = std::fs::read_to_string(root().join("rules/layoffs.shi")).unwrap();
    let monthly = one_member(&src)
        .replace("period week ending saturday = rptdate;", "period month = rptdate;")
        .replace(" The week ends Saturday.", "");
    let r = rule::from_source(&monthly)
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    // One figure a day for a member: reading only the 1st gave that day's figure as the month's.
    let since = "2026-01-01";
    let today = "2026-12-07";
    let refused = |r: &Rule, csv: &str| {
        let rust = rule::count(r, csv, since, today).expect_err("a row on another day");
        assert!(rust.starts_with("source_row_on_another_day: a row is dated "), "{rust}");
        let ts = ts_run(r, csv, since, today).expect_err("a row on another day");
        assert!(ts.contains("source_row_on_another_day"), "{ts}");
    };
    let keyed = "st,rptdate,c3\nAK,2026-11-01,5\n";
    refused(&r, &format!("{keyed}AK,2026-11-15,9\n"));
    assert!(rule::text(&r, "rules/m.shi").contains("refuse the whole file"));
    // Before `since`, no member, no figure and no real day are no rows of the rule: they refuse nothing.
    for extra in [
        "AK,2025-11-15,9",
        ",2026-11-15,9",
        "AK,2026-11-15,",
        "AK,2026-11-15,n/a",
        "AK,2026-11-31,9",
    ] {
        let csv = format!("{keyed}{extra}\n");
        let rust = rule::count(&r, &csv, since, today).unwrap();
        assert_eq!(rust, [("2026-11-01".to_string(), 5)].into(), "{extra}");
        assert_eq!(
            ts_count(&r, &csv, since, today),
            [("2026-11-01".to_string(), 5.0)],
            "{extra}"
        );
    }
    // A week, on the published rule: the Labor Department's file with one row moved to a Friday.
    let weekly = layoffs();
    let file = common::fixture("rules/ar539-from-2026-08-01.csv");
    assert!(!rule::count(&weekly, &file, since, today).unwrap().is_empty());
    refused(&weekly, &file.replacen("2026-11-28", "2026-11-27", 1));
}

// ---------------------------------------------------------------------------------------------
// `read json`: a source that is a JSON document, not a CSV file
// ---------------------------------------------------------------------------------------------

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

fn evictions() -> Rule {
    rule::from_source(EVICTIONS)
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0)
}

fn day_doc(rows: &[&str]) -> String {
    format!(r#"{{"meta":{{"n":1}},"data":{{"items":[{}]}}}}"#, rows.join(","))
}

#[test]
fn a_json_rule_says_it_reads_json_and_where() {
    let r = evictions();
    assert!(r.json);
    assert_eq!(r.rows_at, ["data", "items"]);
    // The words a reader sees name the format and the place; the CSV words are untouched.
    assert!(
        r.json().contains("JSON objects in the array at `data.items`"),
        "{}",
        r.json()
    );
    assert!(rule::text(&r, "rules/e.shi").contains("The rows are the array at `data.items`"));
    assert!(r.bindings_json().contains("\"format\":\"json\""));
    // Field names are matched exactly in JSON, so the bindings keep their case.
    assert!(r.bindings_json().contains("\"row\":\"Borough\""));
    assert_ne!(r.hash(), layoffs().hash());
}

#[test]
fn the_json_columns_move_the_code_hash() {
    let a = evictions();
    let b = rule::from_source(&EVICTIONS.replace("= Borough;", "= borough;"))
        .unwrap()
        .remove(0);
    // Same words but a different field to read: the rule hash is the same, the code hash is not.
    assert_ne!(a.json(), b.json().replace("borough", "Borough"));
    assert_ne!(a.code_hash(), b.code_hash());
}

#[test]
fn both_counters_read_a_json_document_the_same_way() {
    let r = evictions();
    let ok = |b: &str, d: &str, n: &str| format!(r#"{{"Borough":"{b}","filed-on":"{d}","n":{n}}}"#);
    let rows: Vec<String> = vec![
        // 2026-12-01: five boroughs, one of them a number written as a string and one as a whole number.
        ok("BX", "2026-12-01", "10"),
        ok("BK", "2026-12-01", r#""20""#),
        ok("MN", "2026-12-01", "30.0"),
        ok("QN", "2026-12-01", "40"),
        ok("SI", "2026-12-01", "5"),
        // 2026-12-02: a fraction is no whole number, so that row is unreadable and the day is short.
        ok("BX", "2026-12-02", "1.5"),
        ok("BK", "2026-12-02", "2"),
        ok("MN", "2026-12-02", "3"),
        ok("QN", "2026-12-02", "4"),
        ok("SI", "2026-12-02", "5"),
        // 2026-12-03: complete, with a repeated row that agrees, a null row, a row that is not an object, and a
        // boroughs in lower case that counts as the same one.
        ok("BX", "2026-12-03", "1"),
        ok("bx", "2026-12-03", "1"),
        ok("BK", "2026-12-03", "2"),
        ok("MN", "2026-12-03", "3"),
        ok("QN", "2026-12-03", "4"),
        ok("SI", "2026-12-03", "5"),
        "null".to_string(),
        "7".to_string(),
        r#"{"Borough":null,"filed-on":"2026-12-03","n":99}"#.to_string(),
        // 2026-12-04: the same borough twice with two figures: the day is unreadable.
        ok("BX", "2026-12-04", "1"),
        ok("BX", "2026-12-04", "2"),
        ok("BK", "2026-12-04", "2"),
        ok("MN", "2026-12-04", "3"),
        ok("QN", "2026-12-04", "4"),
        ok("SI", "2026-12-04", "5"),
        // 2026-12-05: a repeated key in one object keeps the last figure, as JSON.parse does; an escaped key is the
        // same field.
        r#"{"Borough":"BX","filed-on":"2026-12-05","n":999,"n":1}"#.to_string(),
        r#"{"Borough":"BK","filed-on":"2026-12-05","n":2}"#.to_string(),
        r#"{"Borough":"MN","filed-on":"2026-12-05","n":3}"#.to_string(),
        r#"{"Borough":"QN","filed-on":"2026-12-05","n":4}"#.to_string(),
        r#"{"Boro\u0075gh":"SI","filed-on":"2026-12-05","n":5}"#.to_string(),
        // a day that does not exist, and a day not over yet
        ok("BX", "2026-02-30", "1"),
        ok("BX", "2026-12-09", "1"),
    ];
    let doc = day_doc(&rows.iter().map(String::as_str).collect::<Vec<_>>());
    let want = vec![
        ("2026-12-01".to_string(), 105),
        ("2026-12-03".to_string(), 15),
        ("2026-12-05".to_string(), 15),
    ];
    let rust = rule::count(&r, &doc, "2026-01-01", "2026-12-09").unwrap();
    assert_eq!(rust.into_iter().collect::<Vec<_>>(), want);
    let ts = ts_count(&r, &doc, "2026-01-01", "2026-12-09");
    assert_eq!(ts, want.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>());
    // A byte order mark in front is ignored by both.
    let bom = format!("\u{feff}{doc}");
    assert_eq!(rule::count(&r, &bom, "2026-01-01", "2026-12-09").unwrap().len(), 3);
    assert_eq!(ts_count(&r, &bom, "2026-01-01", "2026-12-09").len(), 3);
}

#[test]
fn a_json_source_that_changed_shape_counts_nothing_in_both() {
    let r = evictions();
    let rows = r#"{"Borough":"BX","filed-on":"2026-12-01","n":1}"#;
    for (why, doc) in [
        ("not json", "Borough,filed-on,n\nBX,2026-12-01,1".to_string()),
        ("trailing comma", r#"{"data":{"items":[],}}"#.to_string()),
        ("no data key", format!(r#"{{"items":[{rows}]}}"#)),
        ("no array", r#"{"data":{"items":{"a":1}}}"#.to_string()),
        (
            "a different field",
            r#"{"data":{"items":[{"Borough":"BX","day":"2026-12-01","n":1}]}}"#.to_string(),
        ),
    ] {
        assert!(
            rule::count(&r, &doc, "2026-01-01", "2026-12-09").is_err(),
            "rust: {why}"
        );
        assert!(ts_run(&r, &doc, "2026-01-01", "2026-12-09").is_err(), "ts: {why}");
    }
    // An empty array is a quiet period, not a changed shape.
    let empty = day_doc(&[]);
    assert!(rule::count(&r, &empty, "2026-01-01", "2026-12-09").unwrap().is_empty());
    assert!(ts_count(&r, &empty, "2026-01-01", "2026-12-09").is_empty());
}

#[test]
fn a_json_document_may_be_the_array_itself() {
    let src = EVICTIONS.replace("        rows at \"data.items\";\n", "");
    let r = rule::from_source(&src).unwrap().remove(0);
    assert!(r.rows_at.is_empty());
    let rows = ["BX", "BK", "MN", "QN", "SI"]
        .iter()
        .map(|b| format!(r#"{{"Borough":"{b}","filed-on":"2026-12-01","n":2}}"#))
        .collect::<Vec<_>>()
        .join(",");
    let doc = format!("[{rows}]");
    let want = vec![("2026-12-01".to_string(), 10)];
    assert_eq!(
        rule::count(&r, &doc, "2026-01-01", "2026-12-09")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
    assert_eq!(
        ts_count(&r, &doc, "2026-01-01", "2026-12-09"),
        vec![("2026-12-01".to_string(), 10.0)]
    );
}

#[test]
fn a_json_read_is_refused_when_it_is_malformed() {
    let bad = |from: &str, to: &str| {
        let err = rule::from_source(&EVICTIONS.replace(from, to)).unwrap_err();
        err.iter().map(|d| d.msg.clone()).collect::<Vec<_>>().join(" | ")
    };
    assert!(bad("rows at \"data.items\";", "rows at \"data..items\";").contains("rows at"));
    assert!(bad("rows at \"data.items\";", "rows \"data\";").contains("rows \"data\""));
    assert!(bad("one_row_per \"borough\" = Borough;", "").contains("needs `one_row_per`"));
    // `rows at` belongs to a json read, not a csv one.
    let csv = EVICTIONS.replace("read json", "read csv");
    assert!(rule::from_source(&csv).is_err());
}

// ---------------------------------------------------------------------------------------------
// `count rows`: the number is how many rows a period has
// ---------------------------------------------------------------------------------------------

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
fn lean_replay_checks_every_closed_period() {
    let temp = common::scratch("lean-row-replay");
    let csv = "filed-on\n2026-12-02\n2026-12-01T05:00:00\n2026-11-30\n2026-12-01\ninvalid\n2026-12-03\n";
    std::fs::write(temp.join("rule.shi"), filings("csv")).unwrap();
    let emit = |csv: &str, since: &str, today: &str| {
        std::fs::write(temp.join("data.csv"), csv).unwrap();
        let out = std::process::Command::new(env!("CARGO_BIN_EXE_tock"))
            .current_dir(&temp)
            .args([
                "count", "rule.shi", "data.csv", "--since", since, "--today", today, "--emit", "lean",
            ])
            .output()
            .unwrap();
        assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
        String::from_utf8(out.stdout).unwrap()
    };
    let proof = emit(csv, "2026-12-01", "2026-12-03");
    let first = rule::days_from_civil("2026-12-01").unwrap();
    let second = rule::days_from_civil("2026-12-02").unwrap();
    let report = format!("def reported : List (Int × Nat) := [({first}, 2), ({second}, 1)]");
    assert!(proof.contains(&report));
    assert!(proof.contains(&rule::hex(&rule::sha256(csv.as_bytes()))));

    // The Lean CI job supplies its pinned compiler. The CLI assertions also run on Rust-only machines.
    if let Some(lean) = std::env::var_os("TOCK_LEAN") {
        let file = temp.join("Replay.lean");
        let check = |proof: &str| {
            std::fs::write(&file, proof).unwrap();
            std::process::Command::new(&lean).arg(&file).output().unwrap()
        };
        let ok = check(&proof);
        assert!(ok.status.success(), "{}", String::from_utf8_lossy(&ok.stdout));
        let tampered = proof.replace(&report, &format!("def reported : List (Int × Nat) := [({first}, 2)]"));
        let wrong = check(&tampered);
        assert!(!wrong.status.success());
        assert!(String::from_utf8_lossy(&wrong.stdout).contains("is false"));

        // The supported limit also has to work when every row becomes its own reported period.
        let start = rule::days_from_civil("2024-01-01").unwrap();
        let dates: Vec<_> = (start..start + 512).rev().map(rule::civil_from_days).collect();
        let csv = format!("filed-on\n{}\n", dates.join("\n"));
        let ok = check(&emit(&csv, "2024-01-01", "2026-12-10"));
        assert!(ok.status.success(), "{}", String::from_utf8_lossy(&ok.stdout));
    }
}

#[test]
fn a_source_row_limit_is_hashed_and_checks_the_response_before_row_filtering() {
    let first = r#"{"filed-on":"2026-12-01"}"#;
    let outside = r#"{"filed-on":"2026-11-01"}"#;
    let malformed = r#"{"other":"2026-12-01"}"#;
    let json = [
        day_doc(&[first]),
        day_doc(&[first, outside]),
        day_doc(&[first, outside, malformed]),
        day_doc(&[first, outside, malformed, first]),
    ];
    let csv = [
        "filed-on,info\r\n2026-12-01,a\r\n".to_string(),
        "filed-on,info\r\n2026-12-01,a\r\n\r\n2026-11-01,b\r\n".to_string(),
        "filed-on,info\n2026-12-01,a\n2026-11-01,b\ninvalid,c\n".to_string(),
        "filed-on,info\n2026-12-01,a\n2026-11-01,b\ninvalid,c\n2026-12-01,a\n".to_string(),
    ];
    for (format, responses) in [("json", json), ("csv", csv)] {
        let uncapped = filings(format);
        let capped = uncapped.replace("        period day", "        row_limit 3;\n        period day");
        let base = rule::from_source(&uncapped).unwrap().remove(0);
        let r = rule::from_source(&capped).unwrap().remove(0);
        assert!(!base.json().contains("row_limit"));
        assert_eq!(r.row_limit, Some(3));
        assert!(r.json().contains("\"row_limit\":3"));
        assert!(r.bindings_json().contains("\"row_limit\":3"));
        assert_ne!(r.hash(), base.hash());
        assert_ne!(r.code_hash(), base.code_hash());
        assert!(rule::text(&r, "rules/f.shi").contains("row limit of 3"));
        for response in &responses[..2] {
            assert_eq!(
                rule::count(&r, response, "2026-12-01", "2026-12-09").unwrap()["2026-12-01"],
                1
            );
            assert_eq!(
                ts_count(&r, response, "2026-12-01", "2026-12-09"),
                [("2026-12-01".to_string(), 1.0)]
            );
        }
        for response in &responses[2..] {
            let native = rule::count(&r, response, "2026-12-01", "2026-12-09").unwrap_err();
            let generated = ts_run(&r, response, "2026-12-01", "2026-12-09").unwrap_err();
            assert_eq!(native, "source_row_limit_reached");
            assert!(generated.contains(&native));
        }
        assert!(rule::from_source(&capped.replace("row_limit 3;", "row_limit 0;")).is_err());
        assert!(rule::from_source(&capped.replace("row_limit 3;", "row_limit 3; row_limit 4;")).is_err());
    }
}

#[test]
fn lands_accepts_one_day_and_preserves_older_plural_rules() {
    for source in [EVICTIONS.to_string(), filings("json")] {
        let singular = source.replace("lands about 2 days", "lands about 1 day");
        let plural = singular.replace("lands about 1 day", "lands about 1 days");
        let r = rule::from_source(&singular).unwrap().remove(0);
        let old = rule::from_source(&plural).unwrap().remove(0);
        assert_eq!(r.lands_days, 1);
        assert!(r.revision_text().contains("lands about one day after"));
        assert!(old.json().contains("lands about one days after"));
        assert_eq!(old.json().replace("one days after", "one day after"), r.json());
        assert!(rule::from_source(&singular.replace("lands about 1 day", "lands about 2 day")).is_err());
    }
}

#[test]
fn a_rule_can_count_rows_in_json_and_csv() {
    let r = rule::from_source(&filings("json"))
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    assert!(r.count_rows);
    assert!(r.json().contains("count of the rows in the day"), "{}", r.json());
    assert!(r.json().contains("counted from every row in the day"));
    assert!(rule::text(&r, "rules/f.shi").contains("Every row with a real day there counts once"));
    assert!(r.bindings_json().contains("\"count\":\"rows\""));
    let doc = day_doc(&[
        r#"{"filed-on":"2026-12-01","x":1}"#,
        r#"{"filed-on":"2026-12-01"}"#,
        r#"{"filed-on":"2026-12-01T09:30:00"}"#,
        r#"{"filed-on":"2026-12-01"}"#, // a row listed twice counts twice: rows are events
        r#"{"filed-on":"2026-12-02"}"#,
        r#"{"filed-on":"2026-02-30"}"#, // no such day
        r#"{"filed-on":12}"#,           // a period is text
        r#"{"other":"2026-12-02"}"#,    // no period: not a row of this rule
        r#"{"filed-on":"2026-12-09"}"#, // not over yet
    ]);
    let want = vec![("2026-12-01".to_string(), 4), ("2026-12-02".to_string(), 1)];
    assert_eq!(
        rule::count(&r, &doc, "2026-01-01", "2026-12-09")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
    assert_eq!(
        ts_count(&r, &doc, "2026-01-01", "2026-12-09"),
        want.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>()
    );
    // A different shape counts nothing, in both.
    for bad in [r#"{"data":{"items":[{"day":"2026-12-01"}]}}"#, "not json"] {
        assert!(rule::count(&r, bad, "2026-01-01", "2026-12-09").is_err());
        assert!(ts_run(&r, bad, "2026-01-01", "2026-12-09").is_err());
    }

    let c = rule::from_source(&filings("csv"))
        .unwrap_or_else(|d| panic!("{d:?}"))
        .remove(0);
    let csv = "Filed-On,Court\n2026-12-01,a\n2026-12-01,a\n2026-12-01,b\n2026-12-02,a\n2026-12-09,a\n\n";
    let want = vec![("2026-12-01".to_string(), 3), ("2026-12-02".to_string(), 1)];
    assert_eq!(
        rule::count(&c, csv, "2026-01-01", "2026-12-09")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
    assert_eq!(
        ts_count(&c, csv, "2026-01-01", "2026-12-09"),
        want.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>()
    );
    assert!(rule::count(&c, "Court\na\n", "2026-01-01", "2026-12-09").is_err());
    assert!(ts_run(&c, "Court\na\n", "2026-01-01", "2026-12-09").is_err());
}

/// `filings` with a month or a week (ending Saturday) for its period.
fn filings_by(format: &str, cadence: &str) -> Rule {
    let period = match cadence {
        "week" => "week ending saturday",
        other => other,
    };
    let src = filings(format)
        .replace("period day =", &format!("period {period} ="))
        .replace("until the day is over", &format!("until the {cadence} is over"));
    rule::from_source(&src).unwrap_or_else(|d| panic!("{d:?}")).remove(0)
}

/// One row per date, in either format.
fn dated_rows(format: &str, dates: &[String]) -> String {
    if format == "csv" {
        return format!("filed-on\n{}\n", dates.join("\n"));
    }
    let rows: Vec<String> = dates.iter().map(|d| format!(r#"{{"filed-on":"{d}"}}"#)).collect();
    day_doc(&rows.iter().map(String::as_str).collect::<Vec<_>>())
}

#[test]
fn a_count_of_rows_by_month_or_week_refuses_a_file_of_daily_dates() {
    // Three rows a day from 2026-08-01 to 2026-11-30. August holds 93 rows; reading only the 1st printed 3.
    let (from, to) = ("2026-08-01", "2026-11-30");
    let days = rule::days_from_civil(from).unwrap()..=rule::days_from_civil(to).unwrap();
    let daily: Vec<String> = days.flat_map(|d| vec![rule::civil_from_days(d); 3]).collect();
    for format in ["json", "csv"] {
        let file = dated_rows(format, &daily);
        for (cadence, key) in [("month", "its first day"), ("week", "the Saturday it ends on")] {
            let r = filings_by(format, cadence);
            let rust = rule::count(&r, &file, from, "2026-12-10").expect_err("daily dates are refused");
            assert!(
                rust.starts_with("source_row_on_another_day: a row is dated 2026-08-02"),
                "{rust}"
            );
            assert!(rust.contains(key) && rust.contains("nothing is counted"), "{rust}");
            let ts = ts_run(&r, &file, from, "2026-12-10").expect_err("daily dates are refused");
            assert!(ts.contains("source_row_on_another_day"), "{ts}");
            // The generated rule says so.
            let text = rule::text(&r, "rules/f.shi");
            assert!(text.contains("refuse the whole file") && text.contains(key), "{text}");
        }
        // The same file by day is what the rule can count.
        let r = filings_by(format, "day");
        let by_day = rule::count(&r, &file, from, "2026-12-10").unwrap();
        assert_eq!((by_day.len(), by_day["2026-08-02"]), (122, 3));
        assert!(!rule::text(&r, "rules/f.shi").contains("refuse the whole file"));
    }
}

#[test]
fn a_count_of_rows_keyed_by_month_or_week_still_counts() {
    let rows = |dates: &[&str]| dates.iter().map(|d| d.to_string()).collect::<Vec<_>>();
    for format in ["json", "csv"] {
        for (cadence, dates, since, first, second) in [
            // Before `since`, no real day and no date are no rows of the rule, as before: they refuse nothing.
            (
                "month",
                rows(&[
                    "2026-09-01",
                    "2026-10-01T00:00:00",
                    "2026-09-01",
                    "2026-08-15",
                    "2026-02-30",
                    "soon",
                ]),
                "2026-09-01",
                "2026-09-01",
                "2026-10-01",
            ),
            (
                "week",
                rows(&[
                    "2026-11-21",
                    "2026-11-28T09:00:00",
                    "2026-11-21",
                    "2026-11-13",
                    "2026-02-30",
                    "soon",
                ]),
                "2026-11-14",
                "2026-11-21",
                "2026-11-28",
            ),
        ] {
            let r = filings_by(format, cadence);
            let file = dated_rows(format, &dates);
            let rust = rule::count(&r, &file, since, "2026-12-10").unwrap();
            assert_eq!(rust, [(first.to_string(), 2), (second.to_string(), 1)].into());
            assert_eq!(
                ts_count(&r, &file, since, "2026-12-10"),
                [(first.to_string(), 2.0), (second.to_string(), 1.0)]
            );
            // The row before `since` is on another day, so from the start of the file both refuse it.
            assert!(rule::count(&r, &file, "2026-01-01", "2026-12-10").is_err());
            assert!(ts_run(&r, &file, "2026-01-01", "2026-12-10").is_err());
        }
    }
}

#[test]
fn a_filtered_count_by_month_refuses_another_day_only_for_a_row_it_can_read() {
    let src = common::seeded::synth(">=", "70", Some(2))
        .replace("period day = day;", "period month = day;")
        .replace(" over 2 days;", " over 2 months;")
        .replace("in the 2 days ending that day", "in the 2 months ending that month")
        .replace("open until the day is over;", "open until the month is over;");
    let r = rule::from_source(&src).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    let keyed = "day,score\n2026-09-01,80\n2026-10-01,70\n2026-10-01,5\n";
    // A row whose figure is no number is not a row of the rule, whatever its day.
    for extra in ["", "2026-10-15,\n", "2026-10-15,abc\n"] {
        let file = format!("{keyed}{extra}");
        let rust = rule::count(&r, &file, "2026-01-01", "2026-12-10").unwrap();
        assert_eq!(rust, [("2026-10-01".to_string(), 2)].into());
        assert_eq!(
            ts_count(&r, &file, "2026-01-01", "2026-12-10"),
            [("2026-10-01".to_string(), 2.0)]
        );
    }
    // A row that does not pass is still a row of its month, so it refuses the file as one that passes does.
    for extra in ["2026-10-15,90\n", "2026-10-15,1\n"] {
        let file = format!("{keyed}{extra}");
        assert!(rule::count(&r, &file, "2026-01-01", "2026-12-10").is_err());
        let ts = ts_run(&r, &file, "2026-01-01", "2026-12-10").unwrap_err();
        assert!(ts.contains("source_row_on_another_day"), "{ts}");
    }
}

#[test]
fn a_count_of_rows_and_a_sum_do_not_mix() {
    let msgs = |src: String| -> String {
        rule::from_source(&src)
            .unwrap_err()
            .iter()
            .map(|d| d.msg.clone())
            .collect::<Vec<_>>()
            .join(" | ")
    };
    // counting rows with a member and a figure
    let both = filings("json").replace(
        "        period day",
        "        one_row_per \"court\" = Court;\n        period day",
    );
    assert!(msgs(both).contains("reads no member and no figure"));
    // counting rows but waiting for members
    let wait = filings("json").replace("open until the day is over;", "open until all 5 in;");
    assert!(msgs(wait).contains("no member list to wait for"));
    // a period that is not the read's
    let other = filings("json").replace("open until the day is over;", "open until the month is over;");
    assert!(msgs(other).contains("but its period is a day"));
    // fractions
    let frac = filings("json").replace("decimals 0;", "decimals 2;");
    assert!(msgs(frac).contains("whole number"));
    // a sum that says it closes when the day is over
    let sum = EVICTIONS.replace("open until all 5 in;", "open until the day is over;");
    assert!(msgs(sum).contains("is for a rule that counts rows"));
}

#[test]
fn a_socrata_feed_counts_rows_by_the_day_of_a_floating_timestamp() {
    // The index factory's shape: one Socrata dataset, rows counted per day of a floating_timestamp field, read as
    // JSON for one counter and as the CSV export for the other. The URL's query string is part of the rule as
    // written: `$limit` and `$order` are kept byte for byte in the rule JSON, so they are under the hash.
    let url = "https://data.cityofnewyork.us/resource/6z8x-wfk4.json?$limit=50000&$order=executed_date";
    let src = filings("json")
        .replace("https://data.example.gov/api/evictions.json", url)
        .replace("        rows at \"data.items\";\n", "")
        .replace("period day = \"filed-on\";", "period day = executed_date;");
    let r = rule::from_source(&src).unwrap_or_else(|d| panic!("{d:?}")).remove(0);
    assert!(r.json().contains(&rule::json_string(url)), "{}", r.json());
    let other = rule::from_source(&src.replace("$limit=50000", "$limit=1000"))
        .unwrap()
        .remove(0);
    assert_ne!(r.hash(), other.hash());

    // Dec 2 has no rows at all: it is absent, never a zero.
    let doc = r#"[
        {"executed_date":"2026-12-01T09:30:00.000","borough":"BRONX"},
        {"executed_date":"2026-12-01T23:59:59.999"},
        {"executed_date":"2026-12-03T00:00:00.000"}
    ]"#;
    let want = vec![("2026-12-01".to_string(), 2), ("2026-12-03".to_string(), 1)];
    let rust: Vec<_> = rule::count(&r, doc, "2026-01-01", "2026-12-09")
        .unwrap()
        .into_iter()
        .collect();
    assert_eq!(rust, want);
    assert_eq!(
        ts_count(&r, doc, "2026-01-01", "2026-12-09"),
        want.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>()
    );

    // The same rule over the CSV export: the other counter, another endpoint, the same numbers.
    let csv_rule = rule::from_source(&src.replace("read json", "read csv").replace(".json?", ".csv?"))
        .unwrap()
        .remove(0);
    let csv = "executed_date\n2026-12-01T09:30:00.000\n2026-12-01T23:59:59.999\n2026-12-03T00:00:00.000\n";
    assert_eq!(
        rule::count(&csv_rule, csv, "2026-01-01", "2026-12-09")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
}

#[path = "rules/bls.rs"]
mod bls;

/// The command scripts/replays.sh runs for each committed replay, unsigned.
fn replay_of(args: &[&str]) -> String {
    let out = std::process::Command::new(env!("CARGO_BIN_EXE_tock"))
        .current_dir(root())
        .env_remove(tock::seal::SEED_ENV)
        .arg("count")
        .args(args)
        .args(["--emit", "lean"])
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    String::from_utf8(out.stdout).unwrap()
}

#[test]
fn every_production_counter_has_a_fresh_sealed_replay() {
    let bls = "tests/fixtures/rules/bls-2026-12-13.json";
    let ar539 = "tests/fixtures/rules/ar539-from-2026-08-01.csv";
    let cases: [(&str, Vec<&str>); 6] = [
        ("jobs", vec!["rules/jobs.shi", bls, "--today", "2026-12-13"]),
        ("unemp", vec!["rules/unemp.shi", bls, "--today", "2026-12-13"]),
        ("cpi", vec!["rules/cpi.shi", bls, "--today", "2026-12-13"]),
        ("corecpi", vec!["rules/corecpi.shi", bls, "--today", "2026-12-13"]),
        ("layoffs", vec!["rules/layoffs.shi", ar539, "--today", "2026-12-13"]),
        (
            "perm",
            vec![
                "site/fixtures/lean/perm.shi",
                "site/fixtures/lean/perm.csv",
                "--since",
                "2026-12-05",
                "--today",
                "2026-12-08",
            ],
        ),
    ];
    for (name, args) in cases {
        let fresh = replay_of(&args);
        let committed = std::fs::read_to_string(root().join(format!("replays/{name}.lean"))).unwrap();
        assert_eq!(committed, fresh, "replays/{name}.lean is stale: run scripts/replays.sh");
        let checked = tock::seal::check(&committed, None).unwrap();
        assert_eq!(checked.signer, None);
        // Every reading the counter publishes is a claim Lean has to prove.
        let file = args[1];
        let rules = rule::from_source(&std::fs::read_to_string(root().join(args[0])).unwrap()).unwrap();
        let (since, today) = match args.len() {
            6 => (args[3], args[5]),
            _ => ("0000-01-01", args[3]),
        };
        let data = std::fs::read_to_string(root().join(file)).unwrap();
        let readings = rule::count(&rules[0], &data, since, today).unwrap();
        assert!(!readings.is_empty(), "{name}");
        assert!(committed.contains("def reported"), "{name}");
    }
}

#[test]
fn the_vintage_replays_are_fresh() {
    for name in ["jobs_first", "jobs_as_of"] {
        let rule = format!("examples/vintage/{name}.shi");
        let fresh = replay_of(&[
            &rule,
            "examples/vintage/releases",
            "--since",
            "2026-07-01",
            "--today",
            "2026-12-23",
        ]);
        let committed = std::fs::read_to_string(root().join(format!("replays/{name}.lean"))).unwrap();
        assert_eq!(committed, fresh, "replays/{name}.lean is stale: run scripts/replays.sh");
        assert!(tock::seal::check(&committed, None).is_ok());
    }
}

#[test]
fn the_lean_check_record_covers_every_lean_file_as_committed() {
    let record: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(root().join("replays/checks.json")).unwrap()).unwrap();
    let toolchain = std::fs::read_to_string(root().join("lean-toolchain")).unwrap();
    assert_eq!(
        toolchain.trim().strip_prefix("leanprover/lean4:v"),
        record["lean"].as_str(),
        "lean-toolchain and replays/checks.json disagree"
    );
    let checked = record["checked"].as_array().unwrap();
    let paths: Vec<&str> = checked.iter().map(|e| e["path"].as_str().unwrap()).collect();
    for dir in [
        "lean",
        "replays",
        "labs/replay",
        "labs/inheritance",
        "site/public",
        "site/public/recount",
    ] {
        for entry in std::fs::read_dir(root().join(dir)).unwrap() {
            let path = entry.unwrap().path();
            if path.extension().is_some_and(|e| e == "lean") {
                let rel = path.strip_prefix(root()).unwrap().to_str().unwrap().to_owned();
                assert!(
                    paths.contains(&rel.as_str()),
                    "{rel} is not in replays/checks.json: run scripts/lean-check.sh"
                );
            }
        }
    }
    for entry in checked {
        let path = entry["path"].as_str().unwrap();
        let bytes = std::fs::read(root().join(path)).unwrap();
        assert_eq!(
            entry["sha256"].as_str().unwrap(),
            rule::hex(&rule::sha256(&bytes)),
            "{path} changed after its Lean check: run scripts/lean-check.sh"
        );
    }
}

#[test]
fn a_signed_replay_holds_only_for_its_bytes_and_its_key() {
    use tock::seal;
    let replay = std::fs::read_to_string(root().join("replays/jobs.lean")).unwrap();
    let body = seal::body(&replay).unwrap();
    // A fixed test seed, never the company key.
    let seed = seal::b64_encode(&[7u8; 32]);
    let signed = seal::seal(body, Some(&seed)).unwrap();
    assert_eq!(
        signed,
        seal::seal(body, Some(&seed)).unwrap(),
        "signing is deterministic"
    );
    assert_eq!(seal::body(&signed), Some(body));
    let key = seal::check(&signed, None).unwrap().signer.unwrap();
    assert_eq!(
        seal::check(&signed, Some(&key)).unwrap().signer.as_deref(),
        Some(key.as_str())
    );
    assert!(seal::check(&signed, Some(seal::COMPANY_KEY_SHA256))
        .unwrap_err()
        .contains("not the pinned key"));
    let changed = signed.replacen("(24289, 206000)", "(24289, 206001)", 1);
    assert!(seal::check(&changed, None).unwrap_err().contains("was changed"));
    // Change the body and its hash line together: the signature still catches it.
    let rehashed = seal::seal(seal::body(&changed).unwrap(), None).unwrap();
    let forged = signed
        .lines()
        .take(6)
        .enumerate()
        .map(|(i, l)| if i == 1 { rehashed.lines().nth(1).unwrap() } else { l })
        .collect::<Vec<_>>()
        .join("\n")
        + "\n"
        + seal::body(&changed).unwrap();
    assert!(seal::check(&forged, None).unwrap_err().contains("does not hold"));
}

#[test]
fn the_october_recount_carries_the_same_seal_the_cli_writes() {
    let october = std::fs::read_to_string(root().join("site/public/recount/october.lean")).unwrap();
    let checked = tock::seal::check(&october, None).unwrap();
    let body = tock::seal::body(&october).unwrap();
    assert_eq!(tock::seal::seal(body, None).unwrap(), october);
    assert_eq!(checked.sha256, rule::hex(&rule::sha256(body.as_bytes())));
}

#[test]
fn a_monthly_sum_replay_reports_only_months_that_are_over() {
    // Mid-December, December is complete in the file but not over: count leaves it out, and so must Lean.
    let temp = common::scratch("lean-month-sum");
    let rule = include_str!("../rules/layoffs.shi")
        .replace("period week ending saturday = rptdate;", "period month = rptdate;")
        .replace("sum over 53 \"jurisdictions\";", "sum over 2 \"states\";")
        .replace("open until all 53 in;", "open until all 2 in;");
    let csv = "st,rptdate,c3\nAL,2026-11-01,5\nAK,2026-11-01,7\nAL,2026-12-01,1\nAK,2026-12-01,2\n";
    std::fs::write(temp.join("rule.shi"), rule).unwrap();
    std::fs::write(temp.join("data.csv"), csv).unwrap();
    let out = std::process::Command::new(env!("CARGO_BIN_EXE_tock"))
        .current_dir(&temp)
        .args([
            "count",
            "rule.shi",
            "data.csv",
            "--since",
            "2026-11-01",
            "--today",
            "2026-12-14",
            "--emit",
            "lean",
        ])
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    let proof = String::from_utf8(out.stdout).unwrap();
    let nov = rule::days_from_civil("2026-11-01").unwrap();
    assert!(
        proof.contains(&format!("def reported : List (Int × Int) := [({nov}, 12)]")),
        "{proof}"
    );
    if let Some(lean) = std::env::var_os("TOCK_LEAN") {
        let file = temp.join("Replay.lean");
        std::fs::write(&file, &proof).unwrap();
        let ok = std::process::Command::new(&lean).arg(&file).output().unwrap();
        assert!(ok.status.success(), "{}", String::from_utf8_lossy(&ok.stdout));
    }
}
