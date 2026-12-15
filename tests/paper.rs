//! The Tickerz paper record's rules in typeshi (examples/trenches/programs/paper_rules) against the
//! record tickerz keeps: the constants and rules in the .shi are the ones in engine/paper-rules.json
//! as read at the commit in tests/fixtures/paper/source.json, and lean/PaperTables.lean checks the
//! same rows as the golden tables. The .shi itself runs on those tables in the program's own
//! tests/golden.rs (CI, anchor job), against the real Anchor crates.

mod common;

use common::{fixture, root};
use typeshi::rule;

const SHI: &str = "examples/trenches/programs/paper_rules/src/lib.shi";

fn shi() -> String {
    std::fs::read_to_string(root().join(SHI)).unwrap()
}

fn spec() -> serde_json::Value {
    serde_json::from_str(&fixture("paper/paper-rules.json")).unwrap()
}

fn source() -> serde_json::Value {
    serde_json::from_str(&fixture("paper/source.json")).unwrap()
}

/// The value of `pub const NAME: i64 = v;` in the .shi.
fn constant(src: &str, name: &str) -> i64 {
    let head = format!("pub const {name}: i64 = ");
    let at = src.find(&head).unwrap_or_else(|| panic!("{SHI} has no {name}")) + head.len();
    src[at..].split(';').next().unwrap().trim().parse().unwrap()
}

#[test]
fn the_constants_are_the_rules_file() {
    let (src, spec) = (shi(), spec());
    for (name, key) in [
        ("ENTRY_Z_MILLI", "z_milli"),
        ("COST_MILLI", "cost_milli"),
        ("PRICE_FLOOR_MILLI", "price_floor_milli"),
        ("PRICE_CAP_MILLI", "price_cap_milli"),
        ("DRAWDOWN_LIMIT_MILLI", "drawdown_limit_milli"),
    ] {
        assert_eq!(
            constant(&src, name),
            spec[key].as_i64().unwrap(),
            "{name} and paper-rules.json {key}"
        );
    }
    assert_eq!(constant(&src, "STAKE_MILLI"), 1000);
}

#[test]
fn the_rules_and_exclusions_are_the_rules_file() {
    let (src, spec) = (shi(), spec());
    let rules = spec["rules"].as_array().unwrap();
    let at = src.find("pub const RULES").unwrap();
    let block = &src[at..at + src[at..].find("];\n").unwrap()];
    let mut last = 0;
    for r in rules {
        let id = r["id"].as_str().unwrap();
        let start = block
            .find(&format!("id: \"{id}\""))
            .unwrap_or_else(|| panic!("{id} is not in RULES"));
        assert!(start > last, "{id} is out of order");
        last = start;
        let reg = start + block[start..].find("registered: ").unwrap();
        let body = &block[start..reg + block[reg..].find('\n').unwrap()];
        let kind = match r["kind"].as_str().unwrap() {
            "revert" => "Kind::Revert",
            "continue" => "Kind::Continue",
            k => panic!("a new kind of rule: {k}"),
        };
        assert!(body.contains(kind), "{id} is not {kind}");
        let registered = r["registered"].as_bool().unwrap();
        assert!(body.contains(&format!("registered: {registered}")), "{id} registered");
        let tickers: Vec<String> = r["tickers"]
            .as_array()
            .unwrap()
            .iter()
            .map(|t| format!("\"{}\"", t.as_str().unwrap()))
            .collect();
        let listed: Vec<&str> = body.matches('"').collect();
        assert_eq!(
            listed.len(),
            2 * (tickers.len() + 1),
            "{id} names other tickers than paper-rules.json"
        );
        let mut from = 0;
        for t in &tickers {
            let i = body[from..]
                .find(t.as_str())
                .unwrap_or_else(|| panic!("{id} lacks {t}, or in another order"));
            from += i + t.len();
        }
    }
    assert_eq!(block.matches("PaperRule {").count(), rules.len());
    let excluded: Vec<&String> = spec["excluded"].as_object().unwrap().keys().collect();
    let line = src.lines().find(|l| l.starts_with("pub const EXCLUDED")).unwrap();
    assert!(line.contains(&format!("[&str; {}]", excluded.len())), "{line}");
    for t in excluded {
        assert!(
            line.contains(&format!("\"{t}\"")),
            "{t} is excluded in paper-rules.json, not in {SHI}"
        );
    }
}

#[test]
fn the_program_places_nothing() {
    // Simulated only: no program id, no accounts, no instructions, nothing that moves money.
    let shi = shi();
    let code: String = shi
        .lines()
        .filter(|l| !l.trim_start().starts_with("//"))
        .collect::<Vec<_>>()
        .join("\n")
        .to_lowercase();
    for word in [
        "gm!",
        "declare_id",
        "stealth_launch",
        "program",
        "cap_table",
        "accounts",
        "context<",
        "lock_in",
        "ape fn",
        "instruction",
        "entry fn",
        "send_it",
        "full_send",
        "transfer",
        "invoke",
        "cpi",
        "lamports",
        "signer",
        "pubkey",
        "printer_go_brrr",
        "mint!",
        "burn!",
    ] {
        assert!(!code.contains(word), "{SHI} contains {word}");
    }
}

#[test]
fn the_golden_tables_name_their_source() {
    let s = source();
    assert_eq!(s["repository"], "tickerzhq/tickerz");
    let commit = s["commit"].as_str().unwrap();
    assert!(
        commit.len() == 40 && commit.bytes().all(|b| b.is_ascii_hexdigit()),
        "{commit}"
    );
    assert_eq!(s["rules"]["path"], "src/lib/paper/rules.ts");
    assert_eq!(s["spec"]["path"], "engine/paper-rules.json");
    assert_eq!(
        s["spec"]["sha256"].as_str().unwrap(),
        rule::hex(&rule::sha256(fixture("paper/paper-rules.json").as_bytes())),
        "tests/fixtures/paper/paper-rules.json is not the file the tables were written from"
    );
    assert_eq!(s["spec"]["version"], spec()["version"]);
    let lean = std::fs::read_to_string(root().join("lean/PaperTables.lean")).unwrap();
    assert!(
        lean.contains(&format!("-- tickerzhq/tickerz {commit}\n")),
        "lean/PaperTables.lean is from another commit"
    );
}

fn csv(name: &str) -> Vec<Vec<String>> {
    fixture(&format!("paper/{name}"))
        .lines()
        .skip(1)
        .map(|l| l.split(',').map(str::to_owned).collect())
        .collect()
}

fn int(s: &str) -> String {
    if s.starts_with('-') {
        format!("({s})")
    } else {
        s.to_owned()
    }
}

/// The rows between `def name ... := [` and `]` in the Lean file.
fn lean_rows(lean: &str, name: &str) -> Vec<String> {
    let at = lean
        .find(&format!("def {name} "))
        .unwrap_or_else(|| panic!("no {name}"));
    let body = &lean[at..];
    let open = body.find(":= [\n").unwrap() + 5;
    let close = body.find("\n]\n").unwrap();
    body[open..close]
        .lines()
        .map(|l| l.trim().trim_end_matches(',').to_owned())
        .collect()
}

#[test]
fn lean_checks_the_golden_tables_row_for_row() {
    let lean = std::fs::read_to_string(root().join("lean/PaperTables.lean")).unwrap();
    let how = "rerun scripts/paper-golden.mts, then scripts/lean-check.sh";

    let price: Vec<String> = csv("price.csv")
        .iter()
        .map(|r| {
            let runs: Vec<String> = r[1]
                .split_whitespace()
                .map(|run| {
                    let (v, n) = run.split_once(':').unwrap();
                    format!("({}, {n})", int(v))
                })
                .collect();
            let p = if r[5] == "none" {
                "none".to_owned()
            } else {
                format!("some {}", r[5])
            };
            format!("([{}], {}, {}, {p})", runs.join(", "), int(&r[2]), int(&r[3]))
        })
        .collect();
    assert_eq!(
        lean_rows(&lean, "priceRows"),
        price,
        "Lean's price table is not price.csv; {how}"
    );

    let outcome: Vec<String> = csv("outcome.csv")
        .iter()
        .map(|r| format!("({}, {}, {}, .{}, {})", int(&r[0]), int(&r[1]), r[2], r[3], int(&r[4])))
        .collect();
    assert_eq!(
        lean_rows(&lean, "outcomeRows"),
        outcome,
        "Lean's outcome table is not outcome.csv; {how}"
    );

    let side: Vec<String> = csv("side.csv")
        .iter()
        .map(|r| format!("({}, {}, {})", r[0] == "revert", int(&r[1]), int(&r[3])))
        .collect();
    assert_eq!(
        lean_rows(&lean, "sideRows"),
        side,
        "Lean's side table is not side.csv; {how}"
    );

    let mut stop: Vec<(String, Vec<String>, Vec<String>)> = Vec::new();
    for r in csv("stop.csv").into_iter().filter(|r| !r[0].starts_with("seeded")) {
        if stop.last().is_none_or(|(n, _, _)| *n != r[0]) {
            stop.push((r[0].clone(), vec![], vec![]));
        }
        let (_, ps, ws) = stop.last_mut().unwrap();
        ps.push(int(&r[3]));
        ws.push(format!("({}, {}, {})", int(&r[4]), int(&r[5]), r[7]));
    }
    let stop: Vec<String> = stop
        .into_iter()
        .map(|(_, ps, ws)| format!("([{}], [{}])", ps.join(", "), ws.join(", ")))
        .collect();
    assert!(stop.len() >= 5, "the named stop paths are missing");
    assert_eq!(
        lean_rows(&lean, "stopRows"),
        stop,
        "Lean's stop table is not stop.csv's named paths; {how}"
    );

    // The constants Lean prices with are the rules file's.
    let spec = spec();
    for (def, key) in [
        ("cost", "cost_milli"),
        ("floor", "price_floor_milli"),
        ("cap", "price_cap_milli"),
        ("limit", "drawdown_limit_milli"),
    ] {
        assert!(
            lean.contains(&format!("def {def} : Int := {}\n", spec[key])),
            "lean/PaperTables.lean {def} is not paper-rules.json {key}"
        );
    }
    for t in ["price_table", "outcome_table", "side_table", "stop_table"] {
        assert!(lean.contains(&format!("#print axioms TypeshiPaper.{t}\n")), "{t}");
    }
    assert!(!lean.contains("sorry") && !lean.contains("native_decide"));
}
