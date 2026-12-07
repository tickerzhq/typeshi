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
