//! `no_cap` counting rules. The live `$LAYOFFS` rule, written in typeshi, has to compile to the
//! exact bytes tickerz.com serves and hashes, and its counter has to reproduce the published weeks
//! from the Labor Department's own file. Every generated file is checked fresh.

mod common;

use common::{fixture, root};
use typeshi::rule::{self, Rule};
use typeshi::{transpile, Options};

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
    // (User-Agent tickerz-agent/typeshi), byte for byte.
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
    // `typeshi check` reads a rule file without asking for a stealth_launch, and finds nothing wrong.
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

/// Run the TypeScript counter typeshi writes for `r` on `csv`, with Node, and return what it counts.
fn ts_count(r: &Rule, csv: &str, since: &str, today: &str) -> Vec<(String, f64)> {
    // One directory per call: the tests run in parallel, so a shared one would mix their files.
    static RUN: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = RUN.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("typeshi-ts-{}-{n}", std::process::id()));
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
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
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
    pairs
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
    // A Nov 15 row is no month key: it is skipped, so November is one period, from the Nov 1 row.
    let csv = "st,rptdate,c3\nAK,2026-11-01,5\nAK,2026-11-15,9";
    let want = vec![("2026-11-01".to_string(), 5)];
    assert_eq!(
        rule::count(&r, csv, "2026-01-01", "2026-12-07")
            .unwrap()
            .into_iter()
            .collect::<Vec<_>>(),
        want
    );
    assert_eq!(
        ts_count(&r, csv, "2026-01-01", "2026-12-07"),
        vec![("2026-11-01".to_string(), 5.0)]
    );
}
