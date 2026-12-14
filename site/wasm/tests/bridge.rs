//! The page trusts this JSON, so check it parses and says the right thing.

use serde_json::Value;

const GOOD: &str = r#"
gm!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
stealth_launch gm_program {
    frame Counter { n: u64 }
    cap_table Bump {
        #[account(mut)]
        counter: Account<Counter>,
    }
    lock_in fn bump(ctx) -> W {
        number_go_up!(counter.n);
        were_so_back!()
    }
}
"#;

fn parse(s: &str) -> Value {
    serde_json::from_str(s).unwrap_or_else(|e| panic!("bad json: {e}\n{s}"))
}

#[test]
fn a_good_program_returns_rust() {
    let v = parse(&typeshi_wasm::transpile(GOOD, false));
    assert_eq!(v["ok"], true);
    assert_eq!(v["program"], "gm_program");
    assert!(v["rust"]
        .as_str()
        .unwrap()
        .contains("pub fn bump(ctx: Context<Bump>) -> Result<()>"));
    assert_eq!(v["fns"][0][0], "bump");
}

#[test]
fn a_rug_is_an_error_with_a_location() {
    let src = GOOD.replace("number_go_up!(counter.n);", "rug!(counter);");
    let v = parse(&typeshi_wasm::transpile(&src, false));
    assert_eq!(v["ok"], false);
    let d = &v["diags"][0];
    assert_eq!(d["severity"], "error");
    assert!(d["line"].as_u64().unwrap() > 0);
    assert!(d["rendered"].as_str().unwrap().contains("not on our watch, anon"));
    assert!(d["code"].is_null(), "a banned move has no check code");
}

#[test]
fn a_check_error_carries_its_code() {
    let src = include_str!("../../../docs/exploits/qubit.shi");
    let v = parse(&typeshi_wasm::transpile(src, false));
    assert_eq!(v["ok"], false);
    let d = &v["diags"][0];
    assert_eq!(d["code"], "SHI006");
    assert!(d["rendered"].as_str().unwrap().starts_with("error[SHI006]"));
}

#[test]
fn garbage_does_not_panic() {
    let v = parse(&typeshi_wasm::transpile("fn ( { \"unterminated", false));
    assert_eq!(v["ok"], false);
}

#[test]
fn the_lists_are_valid_json() {
    assert_eq!(
        parse(&typeshi_wasm::banned()).as_array().unwrap().len(),
        typeshi::BANNED.len()
    );
    assert_eq!(parse(&typeshi_wasm::fixed_errors()).as_array().unwrap().len(), 6);
    assert_eq!(typeshi_wasm::wen_moon(), "soon\u{2122}");
}

const LAYOFFS: &str = include_str!("../../../rules/layoffs.shi");

#[test]
fn the_layoffs_rule_holds_and_has_the_published_hash() {
    let v = parse(&typeshi_wasm::rule(LAYOFFS, "rules/layoffs.shi"));
    assert_eq!(v["ok"], true);
    assert_eq!(v["ticker"], "LAYOFFS");
    let record = include_str!("../../../rules/layoffs/RULE.md");
    assert!(record.contains(v["hash"].as_str().unwrap()), "the hash is RULE.md's");
    assert!(
        record.contains(v["code_hash"].as_str().unwrap()),
        "the code hash is RULE.md's"
    );
}

#[test]
fn words_that_disagree_with_the_code_are_shi009() {
    let drifted = LAYOFFS.replace("The week ends Saturday.", "The week ends Friday.");
    let v = parse(&typeshi_wasm::rule(&drifted, "layoffs.shi"));
    assert_eq!(v["ok"], false);
    assert_eq!(v["diags"][0]["code"], "SHI009");
    assert!(v["diags"][0]["message"].as_str().unwrap().contains("ends Friday"));
}

const DAILY_FILINGS: &str = r#"
no_cap FILES {
    version 1 from "2026-01-01";
    rulebook "Daily filings fixture";
    counts "Records filed each day, one per row.";
    unit "filing" "filings";
    decimals 0;
    grade display;
    source "Sample date-only file" {
        page "https://example.com/filings";
        terms "Test fixture.";
    }
    rights clean {
        terms_page "https://example.com/terms";
        clause "Test fixture.";
        read_on "2026-01-01";
    }
    read csv "https://example.com/filings.csv" {
        period day = filing_date;
    }
    count rows;
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {
        lands about 1 day after "the test file";
        open until the day is over;
        never lands => void;
        corrections append;
    }
}
"#;

#[test]
fn lean_replay_exports_the_native_proof_and_closed_counts() {
    let csv = "filing_date\n2026-12-08\n2026-12-06\n2026-12-07\n2026-12-07\n2026-12-09\n";
    let from = "2026-12-07";
    let today = "2026-12-09";
    let result = parse(&typeshi_wasm::lean_replay(DAILY_FILINGS, csv, from, today));
    assert_eq!(result["ok"], true);
    assert_eq!(result["ticker"], "FILES");
    assert_eq!(
        result["readings"],
        serde_json::json!([{"period":"2026-12-07", "value":"2"}, {"period":"2026-12-08", "value":"1"}])
    );
    let rule = typeshi::rule::from_source(DAILY_FILINGS).unwrap().remove(0);
    let native = typeshi::proof::daily_rows(&rule, csv.as_bytes(), from, today).unwrap();
    assert_eq!(result["proof"], native.proof);
    assert_eq!(result["rule_hash"], native.rule_hash);
    assert_eq!(result["code_hash"], native.code_hash);
    assert_eq!(result["source_hash"], native.source_hash);
}

#[test]
fn lean_replay_reports_unsupported_rules_and_oversize_inputs() {
    let cases = [
        (LAYOFFS, "", "daily CSV"),
        (DAILY_FILINGS, "wrong_header\n2026-12-07\n", "column is missing"),
        (DAILY_FILINGS, &"x".repeat(1024 * 1024 + 1), "exceeds 1 MiB"),
    ];
    for (rule, csv, error) in cases {
        let result = parse(&typeshi_wasm::lean_replay(rule, csv, "2026-12-07", "2026-12-09"));
        assert_eq!(result["ok"], false);
        assert!(result["error"].as_str().unwrap().contains(error), "{result}");
        assert!(result.get("proof").is_none());
    }
}

#[test]
fn a_dialect_table_rewrites_checks_and_compiles() {
    let table = r#"{"words": [["inc", "number_go_up", "Macro"]], "rust": ["Result<()>"]}"#;
    assert_eq!(parse(&typeshi_wasm::table_check(table, ""))["ok"], true);
    assert_eq!(parse(&typeshi_wasm::table_check(table, GOOD))["ok"], true);
    let written = parse(&typeshi_wasm::rewrite_with(GOOD, table));
    assert_eq!(written["ok"], true);
    let source = written["source"].as_str().unwrap();
    assert!(
        source.contains("inc!(counter.n);") && source.contains("-> Result<()>"),
        "{source}"
    );
    let a = parse(&typeshi_wasm::transpile_with(source, table, false));
    let b = parse(&typeshi_wasm::transpile(GOOD, false));
    assert_eq!(a["ok"], true);
    assert_eq!(a["rust"], b["rust"]);
    // a word that is already a name in the program, a keyword, and a table that does not parse
    let taken = parse(&typeshi_wasm::table_check(table, &GOOD.replace("Counter", "inc")));
    assert_eq!(taken["ok"], false);
    let kw = parse(&typeshi_wasm::table_check(
        r#"{"words": [["fn", "lock_in", "Fn"]], "rust": []}"#,
        "",
    ));
    assert!(kw["error"].as_str().unwrap().contains("Rust keyword"));
    assert_eq!(parse(&typeshi_wasm::transpile_with(GOOD, "[", false))["ok"], false);
    assert_eq!(parse(&typeshi_wasm::rewrite_with(GOOD, "{}"))["ok"], true);
    let committed = parse(&typeshi_wasm::neuralese());
    assert!(!committed["words"].as_array().unwrap().is_empty());
}
