//! `count rows where "label" >= N over M days;`: the filter and the window, on the first real rule written with
//! them ($HOURS70, one asset's hourly unusual trading scores from tickerz.com) and on seeded files.
//!
//! Three counters have to agree: the compiler's own (`typeshi count`), the TypeScript it writes, and the Lean
//! definition in lean/WindowCount.lean, which recomputes every case below with `decide`. This file writes those
//! cases into the Lean file and fails when they are stale: `TYPESHI_BLESS=1 cargo test --test window` rewrites them,
//! then `scripts/lean-check.sh` checks them.

mod common;

use common::{fixture, root};
use std::collections::BTreeMap;
use typeshi::rule::{self, Cmp, Rule};

/// sha256 of the canonical JSON of $HOURS70 version 1. Tickerz pins the same hash (src/lib/typeshi/hours70.ts).
const HOURS70_HASH: &str = "aeb530fd49568d9f2d54a2905842a0c5b86ffc4bc88528cc36d6a51aaf206995";
const BTC: &str = "rules/asset-btc-2026-12-24.json";
const READ_ON: &str = "2026-12-24";

fn hours70() -> Rule {
    let src = std::fs::read_to_string(root().join("rules/hours70.shi")).unwrap();
    rule::from_source(&src).unwrap().remove(0)
}

fn read(p: &str) -> String {
    std::fs::read_to_string(root().join(p)).unwrap_or_default()
}

#[test]
fn the_rule_hash_is_pinned_and_the_generated_files_are_current() {
    let r = hours70();
    assert_eq!(r.hash(), HOURS70_HASH);
    let from = "rules/hours70.shi";
    let how = "run the commands in docs/rules.md, Regenerating";
    assert_eq!(
        read("rules/hours70/rule.json").trim_end(),
        r.json(),
        "rules/hours70/rule.json is stale; {how}"
    );
    assert_eq!(
        read("rules/hours70/RULE.md"),
        rule::text(&r, from),
        "rules/hours70/RULE.md is stale; {how}"
    );
    assert_eq!(
        read("rules/hours70/count.ts"),
        rule::typescript(&r, from),
        "rules/hours70/count.ts is stale; {how}"
    );
    let bindings = r.bindings_json();
    assert!(bindings.contains(r#""where":"score >= 70""#), "{bindings}");
    assert!(bindings.contains(r#""window":7"#), "{bindings}");
}

/// The plainest reading of the rule, written apart from both counters: for each day from the first whole day read
/// up to (not including) today, the hours at 70 or more in it and the 6 days before it.
fn by_hand(doc: &str, today: &str) -> BTreeMap<String, i64> {
    let mut at70: BTreeMap<String, i64> = BTreeMap::new();
    // One reading is `{"ts":"2026-11-24T17:45:00.224591+00:00","score":3}`; a score may be null.
    for part in doc.split("{\"ts\":\"").skip(1) {
        let day = &part[..10];
        let score = part.split("\"score\":").nth(1).unwrap().split('}').next().unwrap();
        if day >= today {
            continue;
        }
        let e = at70.entry(day.to_string()).or_insert(0);
        if score != "null" && score.parse::<i64>().unwrap() >= 70 {
            *e += 1;
        }
    }
    let days: Vec<String> = at70.keys().cloned().collect();
    let first = rule::days_from_civil(&days[0]).unwrap();
    let mut out = BTreeMap::new();
    for d in &days {
        let n = rule::days_from_civil(d).unwrap();
        if n - 6 < first {
            continue;
        }
        let total = at70.iter().filter(|(k, _)| {
            let k = rule::days_from_civil(k).unwrap();
            k > n - 7 && k <= n
        });
        out.insert(d.clone(), total.map(|(_, v)| *v).sum());
    }
    out
}

#[test]
fn the_real_series_counts_the_same_three_ways() {
    let r = hours70();
    let doc = fixture(BTC);
    let rust = rule::count(&r, &doc, "0000-00-00", READ_ON).unwrap();
    assert_eq!(rust, by_hand(&doc, READ_ON));
    // 24 of the 30 days: the first 6 have no window that starts on or after the first day read. That day, 2026-11-24,
    // starts at 17:45 UTC; the rule can't know a day is partial, so Tickerz counts from the day after (23 days).
    assert_eq!(rust.len(), 24);
    assert_eq!(rust.get("2026-12-05"), Some(&45));
    assert_eq!(rust.get("2026-12-23"), Some(&0));
    let ts = ts_run(&r, &doc, "0000-00-00", READ_ON).unwrap();
    assert_eq!(ts, rust.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>());
    // Every day's count is at most the 7 * 24 hourly readings its window can hold (count_le_per_period).
    assert!(rust.values().all(|v| *v <= 7 * 24));
}

#[test]
fn a_missing_field_or_a_bad_figure_is_handled_the_same_by_both_counters() {
    let r = hours70();
    // A null score is not a row of the rule; the day still counts from its other readings.
    let doc = r#"{"scores_30d":[{"ts":"2026-12-01T00:00:00Z","score":null},{"ts":"2026-12-01T01:00:00Z","score":80},{"ts":"2026-12-02T00:00:00Z","score":"70"},{"ts":"2026-12-03T00:00:00Z","score":69.5},{"ts":"2026-12-04T00:00:00Z","score":70}]}"#;
    let one = |since: &str, today: &str| {
        let rust = rule::count(&r, doc, since, today).unwrap();
        let ts = ts_run(&r, doc, since, today).unwrap();
        assert_eq!(ts, rust.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>());
        rust
    };
    // No day has a whole window yet: 2026-12-01 is the first read, and 7 days ending 12-04 start on 11-28.
    assert!(one("0000-00-00", "2026-12-10").is_empty());
    // A document without the rows' fields is a source that changed shape, in both counters.
    let bare = r#"{"scores_30d":[{"ts":"2026-12-01T00:00:00Z"}]}"#;
    assert!(rule::count(&r, bare, "0000-00-00", "2026-12-10").is_err());
    assert!(ts_run(&r, bare, "0000-00-00", "2026-12-10").is_err());
}

// ---------------------------------------------------------------------------------------------------------------
// Parsing and the checks
// ---------------------------------------------------------------------------------------------------------------

fn synth(op: &str, constant: &str, window: Option<u32>) -> String {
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

fn errors(src: &str) -> String {
    rule::from_source(src)
        .err()
        .map(|d| {
            d.iter()
                .map(|d| format!("{} {}", d.msg, d.label))
                .collect::<Vec<_>>()
                .join(" | ")
        })
        .unwrap_or_default()
}

#[test]
fn every_comparison_and_window_parses() {
    for (op, cmp) in [
        (">=", Cmp::AtLeast),
        (">", Cmp::MoreThan),
        ("<=", Cmp::AtMost),
        ("<", Cmp::LessThan),
        ("==", Cmp::Exactly),
    ] {
        for c in ["70", "-2.5", "0.5"] {
            for w in [None, Some(1), Some(30)] {
                let src = synth(op, c, w);
                let r = rule::from_source(&src)
                    .unwrap_or_else(|e| panic!("{op} {c} {w:?}: {e:?}"))
                    .remove(0);
                let f = r.filter.as_ref().unwrap();
                assert_eq!((f.op, f.constant.as_str(), r.window), (cmp, c, w));
            }
        }
    }
    // A plain `count rows;` keeps its exact JSON: no filter, no window, no new words.
    let plain = synth(">=", "70", None)
        .replace("count rows where \"score\" >= 70;", "count rows;")
        .replace("        value \"score\" = score;\n", "")
        .replace("Rows with a score at least 70.", "Rows.");
    let r = rule::from_source(&plain).unwrap().remove(0);
    assert!(r.filter.is_none() && r.window.is_none());
    assert!(!r.json().contains("whose") && !r.bindings_json().contains("where"));
}

#[test]
fn the_checks_refuse_what_the_code_could_not_do_honestly() {
    let ok = synth(">=", "70", Some(7));
    assert_eq!(errors(&ok), "");
    // The filter compares the read's own figure, by its label.
    assert!(errors(&ok.replace("where \"score\"", "where \"points\"")).contains("but the read's figure is \"score\""));
    assert!(errors(&ok.replace("        value \"score\" = score;\n", "")).contains("the read names no figure"));
    // A figure with no filter is still refused, as before.
    assert!(errors(&ok.replace(" where \"score\" >= 70", "")).contains("unless it filters on the figure"));
    // A window is counted in the rule's own periods.
    assert!(errors(&ok.replace("over 7 days", "over 7 weeks")).contains("but the rule's period is a day"));
    assert!(errors(&ok.replace("over 7 days", "over 0 days")).contains("1 to 3660"));
    // Not a comparison, not a number, or words after the window.
    assert!(errors(&ok.replace(">= 70", "=> 70")).contains("count rows where"));
    assert!(errors(&ok.replace(">= 70", ">= seventy")).contains("not a plain number"));
    assert!(errors(&ok.replace("over 7 days", "over 7 days please")).contains("count rows where"));
    // SHI009: the sentence names the bar and the window the code uses.
    assert!(errors(&ok.replace("at least 70", "at least 80")).contains("never says 70"));
    assert!(errors(&ok.replace("at least 70", "at least 170")).contains("never says 70"));
    assert!(errors(&ok.replace("in the 7 days", "in the week")).contains("never says 7 days"));
    assert!(errors(&ok.replace("in the 7 days", "in the 17 days")).contains("never says 7 days"));
    // Not with a vintage yet: a vintage picks one copy per period, and a window reads several periods.
    let dated = ok
        .replace("    no rounding;", "    vintage first_published;\n    no rounding;")
        .replace("Rows with a score", "Rows as first published with a score");
    assert!(errors(&dated).contains("can't be combined with a `vintage`"));
    // The Lean exports refuse it, and say where its proof is.
    let r = rule::from_source(&ok).unwrap().remove(0);
    let replay = typeshi::proof::replay(&r, b"day,score\n2026-12-01,70\n", "2026-12-01", "2026-12-02");
    assert!(replay.err().unwrap().contains("lean/WindowCount.lean"));
}

// ---------------------------------------------------------------------------------------------------------------
// Seeded files: the two counters on every comparison and window, and the cases Lean recomputes
// ---------------------------------------------------------------------------------------------------------------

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

fn seeded_csv(seed: u64) -> String {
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
    let start = rule::days_from_civil("2026-11-01").unwrap();
    let mut out = String::from("day,score\n");
    for _ in 0..60 {
        // Days with gaps, repeats and one impossible day.
        let day = match s.next(20) {
            0 => "2026-02-30".to_string(),
            _ => rule::civil_from_days(start + s.next(25) as i64),
        };
        out.push_str(&format!("{day},{}\n", figures[s.next(figures.len() as u64) as usize]));
    }
    out
}

/// (name, rule source, file, since, today)
fn cases() -> Vec<(String, String, String, String, String)> {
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

#[test]
fn seeded_files_count_the_same_in_rust_and_typescript() {
    for (name, src, csv, since, today) in cases() {
        let r = rule::from_source(&src).unwrap().remove(0);
        let rust = rule::count(&r, &csv, &since, &today).unwrap();
        let ts = ts_run(&r, &csv, &since, &today).unwrap();
        assert_eq!(
            ts,
            rust.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>(),
            "{name}"
        );
        // Raising the bar of `>=` never raises a count (atLeast_antitone), on the same file.
        let higher = rule::from_source(&synth(">=", "71", r.window)).unwrap().remove(0);
        let lower = rule::from_source(&synth(">=", "70", r.window)).unwrap().remove(0);
        let (hi, lo) = (
            rule::count(&higher, &csv, &since, &today).unwrap(),
            rule::count(&lower, &csv, &since, &today).unwrap(),
        );
        assert!(hi.iter().all(|(k, v)| *v <= lo[k]), "{name}");
    }
}

fn lean_cmp(c: Cmp) -> &'static str {
    match c {
        Cmp::AtLeast => ".atLeast",
        Cmp::MoreThan => ".moreThan",
        Cmp::AtMost => ".atMost",
        Cmp::LessThan => ".lessThan",
        Cmp::Exactly => ".exactly",
    }
}

/// One Lean case: the rows the counter read, and what it reported. Figures and the bar are divided by the largest
/// power of ten that divides them all, which keeps every comparison and makes the numbers short.
fn lean_case(name: &str, r: &Rule, text: &str, since: &str, today: &str) -> String {
    let f = r.filter.as_ref().unwrap();
    let rows = rule::figure_rows(r, text).unwrap();
    let reported = rule::count(r, text, since, today).unwrap();
    let mut scale: i128 = 1;
    while scale < 10i128.pow(18) && f.at % (scale * 10) == 0 && rows.iter().all(|(_, v)| v % (scale * 10) == 0) {
        scale *= 10;
    }
    let day = |d: &str| {
        if d == "0000-00-00" {
            i64::MIN / 4
        } else {
            rule::days_from_civil(d).unwrap()
        }
    };
    let rows_lit: Vec<String> = rows.iter().map(|(d, v)| format!("({d}, {})", v / scale)).collect();
    let rep_lit: Vec<String> = reported
        .iter()
        .map(|(k, v)| format!("({}, {v})", rule::days_from_civil(k).unwrap()))
        .collect();
    format!(
        "def {name}Rows : List (Int × Int) := [{}]\n\nset_option maxRecDepth 200000 in\nset_option maxHeartbeats 40000000 in\ntheorem {name}Agrees : sorted {name}Rows = true ∧\n    counter {} ({}) {} ({}) ({}) {name}Rows = [{}] := by\n  decide\n",
        rows_lit.join(", "),
        lean_cmp(f.op),
        f.at / scale,
        r.window.unwrap_or(1),
        day(since),
        day(today),
        rep_lit.join(", "),
    )
}

const BEGIN: &str =
    "/-! ## Cases written by tests/window.rs: `TYPESHI_BLESS=1 cargo test --test window` rewrites them. -/\n";
const END: &str = "-- End of the cases written by tests/window.rs.\n";

#[test]
fn the_lean_cases_are_the_counters_own_output() {
    let mut block = String::from(BEGIN);
    block.push_str("namespace TypeshiWindowCases\nopen TypeshiWindow\n\n");
    // $HOURS70 on the real file: every day the counter reported, recomputed by Lean from the rows.
    block.push_str(&format!(
        "/-- $HOURS70 (rule {HOURS70_HASH}) on tests/fixtures/{BTC}, read {READ_ON}. -/\n"
    ));
    block.push_str(&lean_case("btc", &hours70(), &fixture(BTC), "0000-00-00", READ_ON));
    for (name, src, csv, since, today) in cases() {
        let r = rule::from_source(&src).unwrap().remove(0);
        block.push('\n');
        block.push_str(&lean_case(&name, &r, &csv, &since, &today));
    }
    block.push_str("\nend TypeshiWindowCases\n");
    block.push_str(END);
    let path = root().join("lean/WindowCount.lean");
    let lean = std::fs::read_to_string(&path).unwrap();
    let (head, tail) = match (lean.find(BEGIN), lean.find(END)) {
        (Some(a), Some(b)) => (&lean[..a], &lean[b + END.len()..]),
        _ => {
            let at = lean.find("\n#print axioms").map(|i| i + 1).unwrap_or(lean.len());
            (&lean[..at], &lean[at..])
        }
    };
    let want = format!("{head}{block}\n{}", tail.trim_start_matches('\n'));
    if std::env::var_os("TYPESHI_BLESS").is_some() {
        std::fs::write(&path, &want).unwrap();
    }
    assert_eq!(
        lean, want,
        "lean/WindowCount.lean cases are stale: TYPESHI_BLESS=1 cargo test --test window, then scripts/lean-check.sh"
    );
}

// ---------------------------------------------------------------------------------------------------------------

fn ts_run(r: &Rule, text: &str, since: &str, today: &str) -> Result<Vec<(String, f64)>, String> {
    static RUN: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = RUN.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("typeshi-window-{}-{n}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("count.ts"), rule::typescript(r, "rules/test.shi")).unwrap();
    std::fs::write(dir.join("in.txt"), text).unwrap();
    std::fs::write(
        dir.join("run.mts"),
        format!(
            "import {{ readFileSync }} from \"node:fs\";\nimport {{ count }} from \"./count.ts\";\nconst m = count(readFileSync(new URL(\"./in.txt\", import.meta.url), \"utf8\"), {{ since: \"{since}\", today: \"{today}\" }});\nconsole.log(JSON.stringify([...m]));\n"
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
    let pairs: Vec<(String, f64)> = serde_pairs(String::from_utf8(out.stdout).unwrap().trim());
    Ok(pairs)
}

fn serde_pairs(s: &str) -> Vec<(String, f64)> {
    s.trim_start_matches('[')
        .trim_end_matches(']')
        .split("],[")
        .filter(|s| !s.is_empty())
        .map(|p| {
            let p = p.trim_matches(|c| c == '[' || c == ']');
            let (k, v) = p.split_once(',').unwrap();
            (k.trim_matches('"').to_string(), v.parse().unwrap())
        })
        .collect()
}

#[test]
fn a_long_history_counts_in_one_pass_and_the_same_in_both_counters() {
    // 20,000 days, one row each: the TypeScript window slides, so this is linear (it was quadratic, about 2.8 s for
    // 10,000 days, before the Codex review on #124).
    let r = rule::from_source(&synth(">=", "70", Some(30))).unwrap().remove(0);
    let start = rule::days_from_civil("1970-01-01").unwrap();
    let mut csv = String::from("day,score\n");
    for i in 0..20_000i64 {
        csv.push_str(&format!("{},{}\n", rule::civil_from_days(start + i), (i * 37) % 101));
    }
    let rust = rule::count(&r, &csv, "0000-00-00", "2030-01-01").unwrap();
    assert_eq!(rust.len(), 20_000 - 29);
    let t = std::time::Instant::now();
    let ts = ts_run(&r, &csv, "0000-00-00", "2030-01-01").unwrap();
    assert_eq!(ts, rust.iter().map(|(k, v)| (k.clone(), *v as f64)).collect::<Vec<_>>());
    eprintln!("TypeScript counter on 20,000 days: {:?}", t.elapsed());
}
