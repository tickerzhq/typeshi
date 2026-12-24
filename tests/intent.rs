//! The intent loop: $HOURS70's receipt, a wrong intent refuted, the proposals ledger, and the Blood target.
//!
//! Lean runs only where `TYPESHI_LEAN` names it (CI's lean job); everywhere else the receipt and ledger are
//! checked against the files they hash, and Lean's verdicts are taken from CI.

mod common;

use common::root;
use typeshi::{evolve, intent, rule};

fn read(p: &str) -> String {
    std::fs::read_to_string(root().join(p)).unwrap_or_else(|e| panic!("{p}: {e}"))
}

fn sha(p: &str) -> String {
    rule::hex(&rule::sha256(read(p).as_bytes()))
}

fn hours70() -> rule::Rule {
    rule::from_source(&read("rules/hours70.shi")).unwrap().remove(0)
}

#[test]
fn the_receipt_names_the_files_it_proves() {
    let receipt = read("rules/hours70/receipt.json");
    let r = hours70();
    let stale = "rules/hours70/receipt.json is stale: run `typeshi intent rules/hours70.intent --write`";
    for want in [
        sha("rules/hours70.shi"),
        sha("rules/hours70.intent"),
        sha("rules/hours70/Intent.lean"),
        r.hash(),
        r.code_hash(),
    ] {
        assert!(receipt.contains(&want), "{stale}: it does not name {want}");
    }
    assert!(receipt.contains("\"verdict\": \"meets its intent\""), "{receipt}");
    assert_eq!(receipt.matches("\"status\": \"proved\"").count(), 5, "{receipt}");
    // The Lean file carries no `sorry`, and every claim is a theorem in it.
    let lean = read("rules/hours70/Intent.lean");
    assert!(!lean.contains("sorry"));
    for t in [
        "intent_counts",
        "intent_at_most",
        "intent_higher_bar",
        "intent_longer_window",
        "intent_replays",
    ] {
        assert!(
            lean.contains(&format!("theorem {t} :")),
            "{t} is missing from Intent.lean"
        );
    }
}

#[test]
fn an_intent_names_only_claims_typeshi_can_state() {
    let e = intent::parse("intent X for \"a.shi\" { counts every row; }").unwrap_err();
    assert!(e.contains("is not a claim"), "{e}");
    let i = intent::parse(&read("tests/fixtures/intent/hours70-wrong.intent")).unwrap();
    assert_eq!(i.claims.len(), 4);
    let two = "intent X for \"a.shi\" { replays \"a\" on \"2026-12-24\"; replays \"b\" on \"2026-12-24\"; }";
    assert!(intent::parse(two).unwrap_err().contains("one file"));
}

#[test]
fn a_wrong_intent_is_refuted_by_cases_lean_checks() {
    let Ok(lean) = std::env::var("TYPESHI_LEAN") else {
        eprintln!("skipped: set TYPESHI_LEAN to a Lean 4.36.0 binary (CI's lean job does)");
        return;
    };
    let out = intent::run(root(), "tests/fixtures/intent/hours70-wrong.intent", &lean).unwrap();
    let got: Vec<(&str, &str)> = out
        .verdicts
        .iter()
        .map(|v| (v.theorem.as_str(), v.status.as_str()))
        .collect();
    assert_eq!(
        got,
        [
            ("intent_counts_refuted", "refuted"),
            ("intent_at_most_refuted", "refuted"),
            ("intent_counts_2_refuted", "refuted"),
            ("intent_higher_bar", "proved"),
        ]
    );
    assert!(!out.meets());
    assert!(out.verdicts[0].by.contains("figure 70"), "{}", out.verdicts[0].by);
}

#[test]
fn the_ledger_holds_every_proposal_on_its_current_inputs() {
    let ledger = read("proposals/ledger.json");
    let verdicts = evolve::verdicts(&ledger);
    let mut ids = vec![];
    for entry in std::fs::read_dir(root().join("proposals")).unwrap() {
        let dir = entry.unwrap().path();
        let Ok(src) = std::fs::read_to_string(dir.join("proposal")) else {
            continue;
        };
        let p = evolve::parse(&src).unwrap();
        let v = verdicts
            .get(&p.id)
            .unwrap_or_else(|| panic!("proposal {} is not in the ledger", p.id));
        assert!(
            v.ends_with(&evolve::inputs_hash(root(), &src, &p)),
            "proposal {} changed after its verdict: run `typeshi evolve proposals --write`",
            p.id
        );
        ids.push(p.id);
    }
    assert_eq!(ids.len(), verdicts.len());
    // A rejected proposal stays, with its reason.
    assert!(verdicts["0001"].starts_with("accepted"), "{verdicts:?}");
    assert!(verdicts["0002"].starts_with("rejected"));
    assert!(ledger.contains("proof gate: Lean refused"));
}

#[test]
fn the_blood_program_is_current_and_counts_as_the_rust_counter_does() {
    let r = hours70();
    assert_eq!(
        read("rules/hours70/hours70.blood"),
        rule::blood(&r, "rules/hours70.shi").unwrap(),
        "rules/hours70/hours70.blood is stale: run `typeshi rule rules/hours70.shi --emit blood`"
    );
    // The Blood program's algorithm, run in Rust on the rows it would read, against `typeshi count`.
    let doc = read("tests/fixtures/rules/asset-btc-2026-12-24.json");
    let rows: Vec<(i64, i64)> = rule::blood_rows(&r, &doc)
        .unwrap()
        .lines()
        .map(|l| {
            let (d, v) = l.split_once(' ').unwrap();
            (d.parse().unwrap(), v.parse().unwrap())
        })
        .collect();
    let f = r.filter.as_ref().unwrap();
    let today = rule::days_from_civil("2026-12-24").unwrap();
    let got = rule::rows_counter(
        Some(f.op),
        (f.at / 1_000_000_000_000) as i64,
        r.window.unwrap(),
        today,
        &rows,
    );
    let want: Vec<(i64, i64)> = rule::count(&r, &doc, "", "2026-12-24")
        .unwrap()
        .into_iter()
        .map(|(p, n)| (rule::days_from_civil(&p).unwrap(), n))
        .collect();
    assert_eq!(got, want);
    assert_eq!(want.len(), 24);
}
