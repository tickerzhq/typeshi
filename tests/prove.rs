//! `typeshi prove`. Lean and the compiler in `lean/proven` are not needed here: `lean/proven/check.sh`
//! runs them. These tests pin the untrusted steps around them and the records they left.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::process::Command;
use typeshi::{prove, rule};

fn root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).to_path_buf()
}

fn read(path: &str) -> String {
    std::fs::read_to_string(root().join(path)).unwrap()
}

fn rules(source: &str) -> Vec<rule::Rule> {
    rule::from_source(source).unwrap()
}

#[test]
fn a_day_of_a_rule_becomes_one_sentence() {
    let shi = read("site/fixtures/lean/perm.shi");
    let r = &rules(&shi)[0];
    assert_eq!(
        prove::sentence(r, "2026-12-07", None).unwrap(),
        "count rows where \"filingdate\" begins 2026-12-07"
    );
    assert_eq!(
        prove::sentence(r, "2026-12-07", Some(20)).unwrap(),
        "at least 20 rows where \"filingdate\" begins 2026-12-07"
    );
    let limited = shi.replace("period day", "row_limit 50000;\n        period day");
    assert_eq!(
        prove::sentence(&rules(&limited)[0], "2026-12-07", None).unwrap(),
        "count rows where \"filingdate\" begins 2026-12-07 refuse 50000 rows"
    );
    assert!(prove::sentence(r, "2026-12-32", None).is_err());
}

#[test]
fn a_rule_the_theorem_does_not_cover_is_refused() {
    for path in ["rules/layoffs.shi", "rules/jobs.shi"] {
        let r = &rules(&read(path))[0];
        assert!(prove::sentence(r, "2026-12-07", None).is_err(), "{path}");
    }
}

/// `count` leaves out a day that is not over and the newest days that are still filling in. A day
/// that it leaves out is not proved either, and every day that it reports can be.
/// The program reads one file and cannot tell which dated copy it is, so it must not answer for a rule that names one.
#[test]
fn a_rule_that_names_a_version_is_refused() {
    let mut r = rules(&read("site/fixtures/lean/perm.shi")).remove(0);
    assert!(prove::sentence(&r, "2026-12-07", None).is_ok());
    for v in [
        rule::Vintage::FirstPublished,
        rule::Vintage::AsOf("2026-12-13".into()),
        rule::Vintage::Latest,
    ] {
        r.vintage = Some(v);
        let refused = prove::sentence(&r, "2026-12-07", None).unwrap_err();
        assert!(refused.contains("vintage"), "{refused}");
    }
}

#[test]
fn a_day_that_count_leaves_out_is_refused() {
    let shi = read("site/fixtures/lean/perm.shi");
    let file = read("lean/proven/files/october.csv");
    let all: Vec<String> = rule::count(&rules(&shi)[0], &file, "", "2099-01-01")
        .unwrap()
        .into_keys()
        .collect();
    assert!(all.len() == 31);
    for still in [0, 1, 2, 30, 31, 32] {
        let r = &rules(&shi.replace("still_filling 0", &format!("still_filling {still}")))[0];
        for today in [all[0].as_str(), all.last().unwrap(), "2099-01-01"] {
            let counted = rule::count(r, &file, "", today).unwrap();
            for day in &all {
                assert_eq!(
                    prove::reported(r, day, &file, today).is_ok(),
                    counted.contains_key(day),
                    "{day} on {today}, {still} still filling"
                );
            }
        }
        assert!(prove::reported(r, "2098-12-31", &file, "2099-01-01").is_ok() == (still == 0));
    }
    let r = &rules(&shi)[0];
    assert!(prove::reported(r, "2026-10-31", &file, "2026-10-31")
        .unwrap_err()
        .contains("not over"));
}

#[test]
fn prove_refuses_an_open_day_and_a_folder() {
    for (data, day, says) in [
        ("site/fixtures/lean/perm.csv", "2026-12-08", "not over"),
        ("site/fixtures/lean", "2026-12-07", "can't read"),
    ] {
        let o = Command::new(env!("CARGO_BIN_EXE_typeshi"))
            .args([
                "prove",
                "site/fixtures/lean/perm.shi",
                data,
                "--day",
                day,
                "--today",
                "2026-12-08",
            ])
            .env("TYPESHI_PROVEN", "/nowhere")
            .current_dir(root())
            .output()
            .unwrap();
        let said = String::from_utf8_lossy(&o.stderr);
        assert!(!o.status.success() && said.contains(says), "{said}");
        assert!(o.stdout.is_empty());
    }
}

#[test]
fn the_printed_number_is_a_count_or_a_reason() {
    assert_eq!(prove::meaning("23\n"), Ok(23));
    assert_eq!(prove::meaning("0\n"), Ok(0));
    assert!(prove::meaning("-1\n").unwrap_err().contains("no such column"));
    assert!(prove::meaning("-2\n").unwrap_err().contains("cut short"));
    assert!(prove::meaning("-3\n").is_err());
    assert!(prove::meaning("").is_err());
}

#[test]
fn a_certificate_gives_back_its_program() {
    assert_eq!(
        prove::certified("x\n  0x7f45,\n  0x4c]\n"),
        Some(vec![0x7f, 0x45, 0x4c])
    );
    assert_eq!(prove::certified("  0x7f4,\n"), None);
    assert_eq!(prove::certified("no program"), None);
}

/// `lean/proven/cases.json` holds what the proven programs printed on made-up files. typeshi's own
/// counter gives the same for each, so the two can not drift apart unseen.
#[test]
fn the_programs_and_the_compiler_count_the_same() {
    let cases: serde_json::Value = serde_json::from_str(&read("lean/proven/cases.json")).unwrap();
    let cases = cases.as_array().unwrap();
    assert!(cases.len() >= 300);
    let shi = read("site/fixtures/lean/perm.shi");
    let mut seen = BTreeMap::new();
    for case in cases {
        let limit = case["limit"].as_u64();
        let shi = match limit {
            Some(n) => shi.replace("period day", &format!("row_limit {n};\n        period day")),
            None => shi.clone(),
        };
        let (day, file) = (case["day"].as_str().unwrap(), case["file"].as_str().unwrap());
        let printed = case["printed"].as_i64().unwrap();
        let ours = match rule::count(&rules(&shi)[0], file, "", "2026-12-20") {
            Ok(readings) => readings.get(day).copied().unwrap_or(0),
            Err(e) if e.contains("source_row_limit_reached") => -2,
            Err(_) => -1,
        };
        assert_eq!(ours, printed, "{day} {limit:?} {file:?}");
        *seen.entry(printed.signum()).or_insert(0) += 1;
    }
    assert!(seen[&1] > 50 && seen[&-1] > 10, "{seen:?}");
}

/// Every day of October 2026: the number its program printed is the one Tickerz published.
#[test]
fn the_programs_print_the_published_counts() {
    let published: serde_json::Value = serde_json::from_str(&read("site/public/recount/perm.json")).unwrap();
    let published = published["reported"].as_array().unwrap();
    assert_eq!(published.len(), 31);
    let table = read("lean/proven/counts.tsv");
    let lines: BTreeMap<&str, Vec<&str>> = table
        .lines()
        .map(|l| (l.split('\t').next().unwrap(), l.split('\t').collect()))
        .collect();
    for day in published {
        let period = day["period"].as_str().unwrap();
        let line = &lines[period];
        assert_eq!(line[6], day["value"].to_string(), "{period}");
        assert_eq!(line[2], format!("count rows where \"filingdate\" begins {period}"));
    }
    for line in lines.values() {
        assert_eq!(line.len(), 7);
        let bytes = std::fs::read(root().join("lean/proven").join(line[1])).unwrap();
        assert_eq!(line[3], rule::hex(&rule::sha256(&bytes)), "{}", line[1]);
    }
    // The October file is the archived rows and nothing else.
    let rows: serde_json::Value = serde_json::from_str(&read("site/public/recount/perm.rows.json")).unwrap();
    let mut csv = String::from("filingdate\n");
    for row in rows.as_array().unwrap() {
        csv.push_str(row["filingdate"].as_str().unwrap());
        csv.push('\n');
    }
    assert_eq!(csv, read("lean/proven/files/october.csv"));
}

/// `lean/proven/checks.json` names every file of the proof as `check.sh` last built it.
#[test]
fn the_proof_is_the_one_that_was_checked() {
    let record: serde_json::Value = serde_json::from_str(&read("lean/proven/checks.json")).unwrap();
    let files = record["files"].as_object().unwrap();
    let mut here: Vec<String> = std::fs::read_dir(root().join("lean/proven/Proven"))
        .unwrap()
        .map(|e| format!("Proven/{}", e.unwrap().file_name().to_str().unwrap()))
        .collect();
    for name in [
        "Main.lean",
        "lakefile.toml",
        "lake-manifest.json",
        "lean-toolchain",
        "upstream.sh",
    ] {
        here.push(name.into());
    }
    here.sort();
    assert_eq!(files.keys().cloned().collect::<Vec<_>>(), here);
    for (name, hash) in files {
        let bytes = std::fs::read(root().join("lean/proven").join(name)).unwrap();
        assert_eq!(
            hash.as_str().unwrap(),
            rule::hex(&rule::sha256(&bytes)),
            "{name} changed after its check: run `sh lean/proven/check.sh all`, then refresh checks.json"
        );
    }
}

#[test]
fn prove_without_its_compiler_says_how_to_build_it() {
    let o = Command::new(env!("CARGO_BIN_EXE_typeshi"))
        .args([
            "prove",
            "site/fixtures/lean/perm.shi",
            "site/fixtures/lean/perm.csv",
            "--day",
            "2026-12-07",
        ])
        .env("TYPESHI_PROVEN", "/nowhere")
        .current_dir(root())
        .output()
        .unwrap();
    assert!(!o.status.success());
    assert!(String::from_utf8_lossy(&o.stderr).contains("lean/proven/build.sh"));
}
