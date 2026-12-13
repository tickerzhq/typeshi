//! A monthly BLS release recounted by both the Rust implementation and the generated TypeScript.

use super::{fixture, root, rule, ts_count, ts_run, Rule};
use std::collections::BTreeMap;

fn read(name: &str) -> String {
    std::fs::read_to_string(root().join(name)).unwrap()
}

fn compile(name: &str) -> Rule {
    let input = read(&format!("rules/{name}.shi"));
    let mut parsed = rule::from_source(&input).unwrap();
    assert_eq!(parsed.len(), 1);
    parsed.remove(0)
}

#[test]
fn compiler_preserves_the_signed_bls_hashes_and_every_generated_file() {
    // Tickerz's signer document, v1 for these four indexes, checked 2026-12-13.
    for (name, hash) in [
        (
            "jobs",
            "fa58c024b1fe9b6d85f9784ebbed8c4574c203a4940306369de01a56e54038b3",
        ),
        (
            "unemp",
            "4b17d1f22013f9b44f044929eed136f4e108854a087e6b34620edbdf915ad556",
        ),
        (
            "cpi",
            "ae4f1facc1c55ad77e63ed5de980c7e9750ba102540610755a1a0886db6469e6",
        ),
        (
            "corecpi",
            "0a4181a3cc2f94ebafcc3ee9892aa0705161dca2f5be0f97b60b70aa52e5b81f",
        ),
    ] {
        let r = compile(name);
        let src = format!("rules/{name}.shi");
        assert_eq!(r.hash(), hash, "{name}");
        assert_eq!(r.cadence, rule::Cadence::Month);
        assert_eq!(read(&format!("rules/{name}/count.ts")), rule::typescript(&r, &src));
        assert_eq!(read(&format!("rules/{name}/rule.json")), format!("{}\n", r.json()));
        assert_eq!(read(&format!("rules/{name}/RULE.md")), rule::text(&r, &src));
        let anchor = rule::anchor(&r, &src).unwrap();
        assert!(anchor.contains(hash) && anchor.contains("day_of_month(period_start / 86_400) == 1"));
    }
}

#[test]
fn the_bls_read_is_unambiguous_and_checked_against_its_source() {
    let src = read("rules/jobs.shi");
    for (from, to) in [
        ("release empsit;", "release cpi;"),
        ("release empsit;", "release empsit; release empsit;"),
        ("transform change_x1000;", "transform level;"),
        ("transform change_x1000;", ""),
        ("decimals 0;", "decimals 1;"),
        ("timeseries/CES0000000001", "timeseries/LNS14000000"),
        ("read bls \"CES0000000001\"", "read bls \"LNS14000000\""),
        ("grade reference;", "grade reference; count rows;"),
        ("grade reference;", "grade reference; still_filling 0;"),
        ("grade reference;", "grade display;"),
        ("rights clean", "rights consent_needed"),
        ("seasonally adjusted", "not seasonally adjusted"),
        ("\"job\" \"jobs\"", "\"job\" \"percent\""),
    ] {
        assert!(src.contains(from));
        assert!(rule::from_source(&src.replace(from, to)).is_err(), "{from} became {to}");
    }
}

#[test]
fn both_counters_agree_on_every_month_in_the_bureau_response() {
    let text = fixture("rules/bls-2026-12-13.json");
    for (name, len, november) in [
        ("jobs", 34, -6000),
        ("unemp", 34, 40),
        ("cpi", 32, -1),
        ("corecpi", 32, 2),
    ] {
        let r = compile(name);
        let (since, today) = ("2024-01-01", "2026-12-13");
        let months = rule::count(&r, &text, since, today).unwrap();
        assert_eq!(months.len(), len, "{name}");
        assert_eq!(months["2026-11-01"], november);
        // October 2025 was missing for these three series. A change also needs the month before.
        assert_eq!(months.contains_key("2025-10-01"), name == "jobs");
        assert_eq!(months.contains_key("2025-11-01"), matches!(name, "jobs" | "unemp"));
        let scale = 10_f64.powi(i32::from(r.decimals));
        let expected: Vec<_> = months.into_iter().map(|(k, v)| (k, v as f64 / scale)).collect();
        assert_eq!(ts_count(&r, &text, since, today), expected, "{name}");
    }
}

#[test]
fn price_changes_round_both_ways_and_never_bridge_a_gap() {
    let r = compile("cpi");
    let doc = r#"{"status":"REQUEST_SUCCEEDED","Results":{"series":[{"seriesID":"CUSR0000SA0","data":[
      {"year":"2024","period":"M12","value":"320.000"},
      {"year":"2024","period":"M13","value":"990.000"},
      {"year":"2025","period":"M01","value":"320.800"},
      {"year":"2025","period":"M01","value":"-"},
      {"year":"2025","period":"M03","value":"320.000"},
      {"year":"2025","period":"M04","value":"319.200"},
      {"year":"2025","period":"M04","value":"319.2"},
      {"year":"2025","period":"M05","value":"320.000"}
    ]}]}}"#;
    let (since, today) = ("2025-01-01", "2025-05-02");
    let expected = [("2025-01-01".into(), 3), ("2025-04-01".into(), -3)];
    assert_eq!(rule::count(&r, doc, since, today).unwrap(), BTreeMap::from(expected));
    assert_eq!(
        ts_count(&r, doc, since, today),
        [("2025-01-01".into(), 0.3), ("2025-04-01".into(), -0.3)]
    );
    for invalid in [
        doc.replace("319.200", "319.300"),
        doc.replace("REQUEST_SUCCEEDED", "REQUEST_FAILED"),
        doc.replace("CUSR0000SA0", "CUSR0000SA0L1E"),
        doc.replace(
            "[{\"seriesID\":",
            "[{\"seriesID\":\"CUSR0000SA0\",\"data\":[]},{\"seriesID\":",
        ),
    ] {
        assert!(rule::count(&r, &invalid, since, today).is_err());
        assert!(ts_run(&r, &invalid, since, today).is_err());
    }
}
