//! skills/typeshi/SKILL.md is what an agent reads before it writes typeshi, so what it teaches has to be true: each
//! `shi` block compiles, each `shi,fail=CODE` block is refused with that code, and each command that reads files in
//! this repository runs.

use std::process::Command;
use typeshi::{transpile, Level, Options};

const SKILL: &str = include_str!("../skills/typeshi/SKILL.md");

/// The fenced blocks as (info string, body).
fn blocks() -> Vec<(&'static str, &'static str)> {
    SKILL
        .split("```")
        .skip(1)
        .step_by(2)
        .map(|b| b.split_once('\n').expect("a fence has an info line"))
        .collect()
}

#[test]
fn every_program_does_what_the_skill_says() {
    let (mut passed, mut refused) = (0, 0);
    for (info, src) in blocks() {
        if info == "shi" {
            assert!(transpile(src, &Options::default()).is_ok(), "{src}");
            passed += 1;
        } else if let Some(code) = info.strip_prefix("shi,fail=") {
            let Err(diags) = transpile(src, &Options::default()) else {
                panic!("expected {code}, got a pass:\n{src}");
            };
            let codes: Vec<_> = diags
                .iter()
                .filter(|d| d.level == Level::Error)
                .map(|d| d.code)
                .collect();
            assert_eq!(codes, [Some(code)], "{src}");
            refused += 1;
        }
    }
    assert!(passed > 0 && refused > 0);
}

#[test]
fn every_command_on_a_file_in_this_repository_runs() {
    let mut ran = 0;
    for (_, body) in blocks().into_iter().filter(|(info, _)| *info == "sh") {
        for line in body.lines().filter(|l| l.starts_with("typeshi ")) {
            let out = Command::new(env!("CARGO_BIN_EXE_typeshi"))
                .args(line.split_whitespace().skip(1))
                .current_dir(env!("CARGO_MANIFEST_DIR"))
                .output()
                .expect("run typeshi");
            assert!(out.status.success(), "{line}: {}", String::from_utf8_lossy(&out.stderr));
            assert!(!out.stdout.is_empty(), "{line}");
            ran += 1;
        }
    }
    assert!(ran >= 4);
}

#[test]
fn the_readme_points_an_agent_at_the_skill() {
    let readme = include_str!("../README.md");
    assert!(readme.contains("Set up typeshi from https://github.com/tickerzhq/typeshi and read its skill."));
    assert!(readme.contains("](skills/typeshi/SKILL.md)"));
}
