//! The `typeshi` binary: new, check, and build with errors mapped to the `.shi`.

mod common;

use common::{find, fixture, resync, scratch};
use std::path::Path;
use std::process::{Command, Output};

fn typeshi(cwd: &Path, args: &[&str]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_typeshi"))
        .args(args)
        .current_dir(cwd)
        .env("NO_COLOR", "1")
        .output()
        .expect("run typeshi")
}

fn text(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

fn transpile(src: &str) -> typeshi::Output {
    typeshi::transpile(src, &typeshi::Options::default()).unwrap_or_else(|d| panic!("{d:?}"))
}

#[test]
fn demo_recounts_embedded_records_without_touching_the_working_directory() {
    let dir = scratch("demo");
    let demo = typeshi(&dir, &["demo"]);
    assert!(demo.status.success(), "{}", text(&demo.stderr));
    assert!(demo.stderr.is_empty());
    let output = text(&demo.stdout);
    for line in [
        "$PERM · New Orleans permit filings · archived sample",
        "period day = filingdate;",
        "2026-12-05    9 filings",
        "2026-12-07   23 filings",
        "2026-12-07   23 -> 22 filings",
        "typeshi demo --emit lean > Replay.lean",
        "lean Replay.lean",
        "https://typeshi.tickerz.com/play/lean",
    ] {
        assert!(output.contains(line), "missing {line} in {output}");
    }
    let rule = typeshi(
        common::root(),
        &["rule", "site/fixtures/lean/perm.shi", "--emit", "hash"],
    );
    assert!(rule.status.success());
    assert!(output.contains(text(&rule.stdout).trim()));
    assert!(std::fs::read_dir(dir).unwrap().next().is_none());
}

#[test]
fn demo_exports_only_the_original_count_proof() {
    let dir = scratch("demo-proof");
    let proof = typeshi(&dir, &["demo", "--emit", "lean"]);
    assert!(proof.status.success(), "{}", text(&proof.stderr));
    assert!(proof.stderr.is_empty());
    let count = typeshi(
        common::root(),
        &[
            "count",
            "site/fixtures/lean/perm.shi",
            "site/fixtures/lean/perm.csv",
            "--since",
            "2026-12-05",
            "--today",
            "2026-12-08",
            "--emit",
            "lean",
        ],
    );
    assert!(count.status.success(), "{}", text(&count.stderr));
    assert!(text(&proof.stdout).contains("theorem readingsAgree"));
    assert_eq!(text(&proof.stdout), text(&count.stdout));
    assert!(std::fs::read_dir(dir).unwrap().next().is_none());
}

#[test]
fn demo_rejects_unrelated_flags_and_extra_inputs() {
    let dir = scratch("demo-flags");
    for args in [
        &["demo", "other.csv"][..],
        &["demo", "--json"],
        &["demo", "--since", "2026-12-05"],
        &["demo", "--emit", "ts"],
        &["demo", "--emit", "lean", "--json"],
        &["demo", "--emit", "lean", "--emit", "lean"],
        &["demo", "--fud"],
        &["rule", "rule.shi", "--emit", "lean"],
    ] {
        let out = typeshi(&dir, args);
        assert_eq!(out.status.code(), Some(1), "{args:?}");
        assert!(out.stdout.is_empty(), "{args:?}");
        assert!(text(&out.stderr).contains("error:"), "{args:?}");
    }
}

#[test]
fn cargo_package_ships_the_demo_inputs() {
    let package = Command::new(env!("CARGO"))
        .args(["package", "--list", "--offline", "--locked", "--allow-dirty"])
        .current_dir(common::root())
        .output()
        .unwrap();
    assert!(package.status.success(), "{}", text(&package.stderr));
    let files = text(&package.stdout);
    for path in ["site/fixtures/lean/perm.shi", "site/fixtures/lean/perm.csv"] {
        assert!(files.lines().any(|file| file == path), "missing {path}");
    }
}

#[test]
fn a_candidate_rule_is_countable_but_cannot_settle() {
    let tmp = scratch("candidate-rule");
    let candidate = include_str!("../rules/layoffs.shi").replace("grade reference;", "grade candidate;");
    std::fs::write(tmp.join("rule.shi"), &candidate).unwrap();
    let o = typeshi(&tmp, &["rule", "rule.shi", "--emit", "json"]);
    assert!(!o.status.success());
    assert!(text(&o.stderr).contains("error[SHI009]"), "{}", text(&o.stderr));

    let count_only = candidate
        .lines()
        .filter(|line| !line.trim_start().starts_with("settle on "))
        .collect::<Vec<_>>()
        .join("\n");
    std::fs::write(tmp.join("rule.shi"), count_only).unwrap();
    let o = typeshi(&tmp, &["rule", "rule.shi", "--emit", "json"]);
    assert!(o.status.success(), "{}", text(&o.stderr));
    let json: serde_json::Value = serde_json::from_slice(&o.stdout).unwrap();
    assert_eq!(json["grade"], "candidate");
    assert_eq!(json["settleable"], false);
    std::fs::write(tmp.join("claims.csv"), fixture("rules/ar539-from-2026-08-01.csv")).unwrap();
    let o = typeshi(&tmp, &["count", "rule.shi", "claims.csv", "--today", "2026-12-07"]);
    assert!(o.status.success(), "{}", text(&o.stderr));
    assert!(text(&o.stdout).lines().any(|line| line == "2026-08-01 172053"));
    for emit in ["anchor", "manifest"] {
        let o = typeshi(&tmp, &["rule", "rule.shi", "--emit", emit]);
        assert!(!o.status.success());
        assert!(o.stdout.is_empty());
        assert!(text(&o.stderr).contains("`grade reference`"), "{}", text(&o.stderr));
    }
}

#[test]
fn new_scaffolds_a_project_that_checks_out() {
    let tmp = scratch("new");
    let o = typeshi(&tmp, &["new", "gm-app"]);
    assert!(o.status.success(), "{}{}", text(&o.stdout), text(&o.stderr));
    assert!(text(&o.stdout).contains("stealth launched gm-app/"));

    let p = tmp.join("gm-app");
    for f in [
        "Anchor.toml",
        "Cargo.toml",
        ".gitignore",
        "programs/gm_app/Cargo.toml",
        "programs/gm_app/src/lib.shi",
        "programs/gm_app/src/lib.rs",
        "programs/gm_app/tests/gm_app.rs",
    ] {
        assert!(p.join(f).is_file(), "missing {f}");
    }
    let shi = std::fs::read_to_string(p.join("programs/gm_app/src/lib.shi")).unwrap();
    let rs = std::fs::read_to_string(p.join("programs/gm_app/src/lib.rs")).unwrap();
    let out = transpile(&shi);
    assert_eq!(out.rust, rs, "lib.rs is what lib.shi compiles to");
    assert!(out.diags.is_empty(), "{:?}", out.diags);
    assert_eq!(out.program.as_deref(), Some("gm_app"));

    // one program id, in both places
    let id = shi.split("gm!(\"").nth(1).unwrap().split('"').next().unwrap();
    let anchor = std::fs::read_to_string(p.join("Anchor.toml")).unwrap();
    assert!(anchor.contains(&format!("gm_app = \"{id}\"")), "{anchor}");
    let test = std::fs::read_to_string(p.join("programs/gm_app/tests/gm_app.rs")).unwrap();
    assert!(test.contains("gm_app::instruction::Gm"), "{test}");

    let c = typeshi(&p, &["check", "--locked"]);
    assert!(c.status.success(), "{}{}", text(&c.stdout), text(&c.stderr));
    assert!(text(&c.stdout).contains("checked 1 file. 0 errors, 0 warnings."));

    // no rugging an existing project, no names Rust can't use
    assert!(!typeshi(&tmp, &["new", "gm-app"]).status.success());
    for bad in ["GmApp", "fn", "9lives"] {
        let o = typeshi(&tmp, &["new", bad]);
        assert!(!o.status.success(), "{bad}");
        assert!(text(&o.stderr).contains("error:"), "{bad}");
    }
}

#[test]
fn check_fails_on_a_banned_move() {
    let tmp = scratch("check-rug");
    std::fs::write(tmp.join("lib.shi"), fixture("rug.shi")).unwrap();
    let o = typeshi(&tmp, &["check"]);
    assert_eq!(o.status.code(), Some(1));
    let err = text(&o.stderr);
    assert!(err.contains("error: not on our watch, anon"), "{err}");
    assert!(err.contains(" --> lib.shi:13:9"), "{err}");
    assert!(err.contains("warning: no tests found."), "{err}");
    assert!(text(&o.stdout).contains("checked 1 file. 1 error, 1 warning."));
    assert!(text(&o.stdout).contains("ngmi"));
    assert!(!tmp.join("lib.rs").exists(), "check writes nothing");
}

#[test]
fn check_takes_a_single_file() {
    let tmp = scratch("check-one");
    std::fs::write(tmp.join("rug.shi"), fixture("rug.shi")).unwrap();
    std::fs::write(tmp.join("other.shi"), "this is not typeshi").unwrap();
    let o = typeshi(&tmp, &["check", "rug.shi"]);
    assert_eq!(o.status.code(), Some(1));
    let err = text(&o.stderr);
    assert!(err.contains(" --> rug.shi:13:9"), "{err}");
    assert!(!err.contains("no tests found"), "one file is not a project: {err}");
    assert!(
        text(&o.stdout).contains("checked 1 file. 1 error, 0 warnings."),
        "{}",
        text(&o.stdout)
    );
}

#[test]
fn check_json_is_one_object_per_line() {
    let tmp = scratch("check-json");
    std::fs::write(tmp.join("lib.shi"), fixture("rug.shi")).unwrap();
    std::fs::write(tmp.join("warnings.shi"), fixture("warnings.shi")).unwrap();
    let o = typeshi(&tmp, &["check", "--json"]);
    assert_eq!(o.status.code(), Some(1));
    assert_eq!(text(&o.stderr), "", "--json keeps stderr quiet");
    let rows: Vec<serde_json::Value> = text(&o.stdout)
        .lines()
        .map(|l| serde_json::from_str(l).unwrap_or_else(|e| panic!("{e}: {l}")))
        .collect();
    let rug = &rows[0];
    assert_eq!(rug["severity"], "error");
    assert_eq!(rug["message"], "not on our watch, anon");
    assert_eq!(rug["label"], "`rug!` is a banned move");
    assert_eq!(rug["file"], "lib.shi");
    assert_eq!((rug["line"].as_u64(), rug["column"].as_u64()), (Some(13), Some(9)));
    assert_eq!(rug["end_column"].as_u64(), Some(13));
    assert!(rows
        .iter()
        .any(|r| r["message"] == "you trusted the dev. classic." && r["severity"] == "warning"));
    let none = rows.iter().find(|r| r["file"].is_null()).expect("the no-tests warning");
    assert!(none["line"].is_null());
}

#[test]
fn check_locked_catches_a_stale_rs() {
    let tmp = scratch("check-locked");
    assert!(typeshi(&tmp, &["new", "desk"]).status.success());
    let p = tmp.join("desk");
    let rs = p.join("programs/desk/src/lib.rs");
    let good = std::fs::read_to_string(&rs).unwrap();
    std::fs::write(&rs, good.replace("Ok(())", "Ok(()) // gm")).unwrap();

    let o = typeshi(&p, &["check", "--locked"]);
    assert_eq!(o.status.code(), Some(1));
    let err = text(&o.stderr);
    assert!(err.contains("`programs/desk/src/lib.rs` is stale."), "{err}");
    assert!(err.contains("nobody can edit it."), "{err}");
    assert!(
        typeshi(&p, &["check"]).status.success(),
        "without --locked, stale is fine"
    );

    std::fs::remove_file(&rs).unwrap();
    let o = typeshi(&p, &["check", "--locked"]);
    assert!(text(&o.stderr).contains("is missing"), "{}", text(&o.stderr));
}

/// `anchor build` fails with real rustc output (captured from a `cargo check` of
/// tests/fixtures/rustc/gm_counter.shi). typeshi passes it through and points
/// each error at the .shi. A stand-in `anchor` on PATH replays that output.
#[cfg(unix)]
#[test]
fn build_points_rustc_errors_at_the_shi() {
    use std::os::unix::fs::PermissionsExt;

    let tmp = scratch("build-maps");
    assert!(typeshi(&tmp, &["new", "gm_counter"]).status.success());
    let p = tmp.join("gm_counter");
    let src = fixture("rustc/gm_counter.shi");
    std::fs::write(p.join("programs/gm_counter/src/lib.shi"), &src).unwrap();
    let stderr = resync(&fixture("rustc/cargo_check.stderr"), &transpile(&src).rust);
    std::fs::write(tmp.join("rustc.stderr"), stderr).unwrap();

    let bin = tmp.join("bin");
    std::fs::create_dir_all(&bin).unwrap();
    let anchor = bin.join("anchor");
    std::fs::write(
        &anchor,
        "#!/bin/sh\ncat \"$(dirname \"$0\")/../rustc.stderr\" >&2\nexit 1\n",
    )
    .unwrap();
    std::fs::set_permissions(&anchor, std::fs::Permissions::from_mode(0o755)).unwrap();
    let path = format!("{}:{}", bin.display(), std::env::var("PATH").unwrap_or_default());

    let o = Command::new(env!("CARGO_BIN_EXE_typeshi"))
        .args(["build"])
        .current_dir(&p)
        .env("NO_COLOR", "1")
        .env("PATH", path)
        .output()
        .unwrap();
    assert_eq!(o.status.code(), Some(1));
    let err = text(&o.stderr);
    let (l, c) = find(&src, "\"lots\"");
    for want in [
        "error[E0308]: mismatched types\n  --> programs/gm_counter/src/lib.rs:".to_string(),
        format!(
            "error[E0308]: mismatched types\n  --> programs/gm_counter/src/lib.shi:{l}:{}",
            c + 1
        ),
        "^^^^^^ expected `u64`, found `&str`".to_string(),
        "error: could not compile `gm_counter` (lib) due to 3 previous errors".to_string(),
        "skill issue.".to_string(),
    ] {
        assert!(err.contains(&want), "missing `{want}` in:\n{err}");
    }
    assert_eq!(err.matches("lib.shi:").count(), 3, "{err}");
    assert!(text(&o.stdout).contains("ngmi"));
}

#[test]
fn allowance_prints_a_wallet_policy_and_refuses_a_blank_check() {
    let tmp = scratch("allowance");
    let good = "pocket_money bot {
        ticker USDC = 6;
        mint USDC = \"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v\";
        cap USDC = 250;
        pay USDC => [\"7h44au9S2DwyKgAbsepUv459K59cEHBqE9EjSCtC15bi\"];
    }";
    std::fs::write(tmp.join("bot.shi"), good).unwrap();
    let o = typeshi(&tmp, &["allowance", "bot.shi", "--to", "turnkey"]);
    assert_eq!(o.status.code(), Some(0), "{}", text(&o.stderr));
    let v: serde_json::Value = serde_json::from_str(&text(&o.stdout)).expect("JSON on stdout");
    assert_eq!(v["effect"], "EFFECT_ALLOW");
    let all = typeshi(&tmp, &["allowance", "bot.shi"]);
    let v: serde_json::Value = serde_json::from_str(&text(&all.stdout)).expect("JSON on stdout");
    assert!(
        v["cdp"].is_object() && v["turnkey"].is_object() && v["privy"].is_object(),
        "{v}"
    );
    assert!(
        text(&all.stderr).contains("note (cdp): CDP accepts any operation"),
        "{}",
        text(&all.stderr)
    );

    std::fs::write(tmp.join("bad.shi"), good.replace("cap USDC = 250;", "")).unwrap();
    let o = typeshi(&tmp, &["allowance", "bad.shi"]);
    assert_eq!(o.status.code(), Some(1));
    assert!(
        text(&o.stderr).contains("error[SHI008]: `USDC` has no cap: that is a blank check."),
        "{}",
        text(&o.stderr)
    );
    assert!(
        text(&o.stdout).is_empty(),
        "nothing a wallet could take: {}",
        text(&o.stdout)
    );
}

#[test]
fn plain_and_slang_rewrite_a_file_both_ways() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let lib = "examples/trenches/programs/degen_desk/src/lib.shi";
    let slang = std::fs::read_to_string(root.join(lib)).unwrap();
    let plain = typeshi(root, &["plain", lib]);
    assert!(plain.status.success(), "{}", text(&plain.stderr));
    let plain = text(&plain.stdout);
    assert!(plain.contains("program degen_desk"), "{plain}");
    let dir = scratch("dialects");
    std::fs::write(dir.join("plain.shi"), &plain).unwrap();
    let back = typeshi(&dir, &["slang", "plain.shi"]);
    assert!(back.status.success(), "{}", text(&back.stderr));
    let back = text(&back.stdout);
    assert!(back.contains("stealth_launch degen_desk"), "{back}");
    assert_eq!(transpile(&back).rust, transpile(&slang).rust);
    let none = typeshi(&dir, &["slang"]);
    assert!(!none.status.success());
    assert!(text(&none.stderr).contains("typeshi slang lib.shi"));
}
