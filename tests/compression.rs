//! compression/: the protocol two evolved populations use for Tickerz readings.
//!
//! The same dictionary lives in three places: `protocol.shi` for people, `Protocol.lean`
//! for the checker, and `results.json` for the numbers. These tests hold them together.

mod common;

use common::{root, scratch};
use std::process::Command;

fn read(path: &str) -> String {
    std::fs::read_to_string(root().join(path)).unwrap_or_else(|e| panic!("{path}: {e}"))
}

/// The receiver's dictionary as Protocol.lean states it: (code, index, band, direction).
fn lean_words() -> Vec<[u64; 4]> {
    let lean = read("compression/Protocol.lean");
    let line = lean
        .lines()
        .find(|l| l.starts_with("def words "))
        .expect("def words in Protocol.lean");
    let body = &line[line.find('[').unwrap() + 1..line.rfind(']').unwrap()];
    body.split("), (")
        .map(|t| {
            let n: Vec<u64> = t
                .trim_matches(|c| c == '(' || c == ')')
                .split(", ")
                .map(|x| x.parse().unwrap())
                .collect();
            [n[0], n[1], n[2], n[3]]
        })
        .collect()
}

/// Compile the Rust that protocol.shi expands to and ask its `decode` about every code
/// that fits in the budget. It must give back exactly the Lean dictionary.
#[test]
fn typeshi_translation_decodes_every_code_like_the_lean_dictionary() {
    let words = lean_words();
    let results: serde_json::Value = serde_json::from_str(&read("compression/results.json")).unwrap();
    let bits = results["translation"]["bits"].as_u64().unwrap();
    assert_eq!(words.len() as u64, results["translation"]["words"].as_u64().unwrap());

    let out = typeshi::transpile(&read("compression/protocol.shi"), &typeshi::Options::default())
        .unwrap_or_else(|d| panic!("{d:?}"));
    assert!(out.diags.is_empty(), "{:?}", out.diags);
    // Only the decoder is under test; it uses nothing from Anchor. Drop the Anchor import
    // and the error enum every program gets, which needs Anchor's attributes.
    let rust = out.rust.replace("use anchor_lang::prelude::*;", "");
    let rust = &rust[..rust.find("/// Error codes.").expect("the Cope enum")];
    let expected: Vec<String> = words
        .iter()
        .map(|w| format!("({}, {}, {}, {})", w[0], w[1], w[2], w[3]))
        .collect();
    let harness = format!(
        "{rust}\nconst EXPECTED: &[(u16, u8, u8, u8)] = &[{}];\nfn main() {{\n    \
         for code in 0..(1u32 << {bits}) {{\n        let code = code as u16;\n        \
         let want = EXPECTED.iter().find(|w| w.0 == code).map(|w| (w.1, w.2, w.3));\n        \
         assert_eq!(decode(code), want, \"code {{code}}\");\n    }}\n    println!(\"ok\");\n}}\n",
        expected.join(", ")
    );
    let dir = scratch("compression");
    std::fs::write(dir.join("protocol.rs"), harness).unwrap();
    let rustc = std::env::var("RUSTC").unwrap_or_else(|_| "rustc".into());
    let build = Command::new(rustc)
        .args(["--edition", "2021", "-A", "dead_code", "-o"])
        .arg(dir.join("protocol"))
        .arg(dir.join("protocol.rs"))
        .output()
        .expect("run rustc");
    assert!(build.status.success(), "{}", String::from_utf8_lossy(&build.stderr));
    let run = Command::new(dir.join("protocol")).output().expect("run the decoder");
    assert!(run.status.success(), "{}", String::from_utf8_lossy(&run.stderr));
}

/// Rerun one experiment and fail if a committed output differs.
/// Skipped where node is not installed; CI installs Node 22 before cargo test.
fn rerun(script: &str) {
    let Ok(out) = Command::new("node")
        .arg(script)
        .arg("--check")
        .current_dir(root())
        .output()
    else {
        eprintln!("node not found: skipping the compression rerun");
        return;
    };
    assert!(
        out.status.success(),
        "{}{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
}

/// results.json, RESULTS.md, protocol.shi and Protocol.lean are what a fresh run.mjs writes.
#[test]
fn holistic_files_match_a_fresh_run() {
    rerun("compression/run.mjs");
}

/// compose.json, COMPOSE.md and Compose.lean are what a fresh compose.mjs writes.
#[test]
fn compose_files_match_a_fresh_run() {
    rerun("compression/compose.mjs");
}

/// noise.json, NOISE.md and Noise.lean are what a fresh noise.mjs writes.
#[test]
fn noise_files_match_a_fresh_run() {
    rerun("compression/noise.mjs");
}

/// A `def name : List Nat := [...]` table from a Lean file.
fn lean_list(lean: &str, name: &str) -> Vec<u64> {
    let head = format!("def {name} : List Nat := [");
    let line = lean
        .lines()
        .find(|l| l.starts_with(&head))
        .unwrap_or_else(|| panic!("{name}"));
    line[head.len()..line.len() - 1]
        .split(", ")
        .map(|x| x.parse().unwrap())
        .collect()
}

/// converge.shi, compiled, sends and reads with exactly the tables Converge.lean checks, and its
/// own encode and decode get the proved number of domain readings through.
#[test]
fn converged_typeshi_protocol_matches_the_lean_tables() {
    let lean = read("compression/Converge.lean");
    let results: serde_json::Value = serde_json::from_str(&read("compression/converge.json")).unwrap();
    let proved = results["proved"]["domain_hits"].as_u64().unwrap();
    let out = typeshi::transpile(&read("compression/converge.shi"), &typeshi::Options::default())
        .unwrap_or_else(|d| panic!("{d:?}"));
    assert!(out.diags.is_empty(), "{:?}", out.diags);
    let rust = out.rust.replace("use anchor_lang::prelude::*;", "");
    let rust = &rust[..rust.find("/// Error codes.").expect("the Cope enum")];
    let names = [
        "sendIndex",
        "sendBand",
        "sendDirection",
        "readIndex",
        "readBand",
        "readDirection",
    ];
    let consts: Vec<String> = names
        .iter()
        .map(|n| {
            let t = lean_list(&lean, n);
            let list: Vec<String> = t.iter().map(|x| x.to_string()).collect();
            format!(
                "const LEAN_{}: [u8; {}] = [{}];",
                n.to_uppercase(),
                t.len(),
                list.join(", ")
            )
        })
        .collect();
    let seen: Vec<String> = lean_list(&lean, "seenIndexes").iter().map(|x| x.to_string()).collect();
    let harness = format!(
        "{rust}\n{}\nconst SEEN: &[u8] = &[{}];\nfn main() {{\n    \
         for i in 0..LEAN_SENDINDEX.len() {{ for b in 0..LEAN_SENDBAND.len() {{ for d in 0..LEAN_SENDDIRECTION.len() {{\n        \
         assert_eq!(encode(i as u8, b as u8, d as u8), (LEAN_SENDINDEX[i], LEAN_SENDBAND[b], LEAN_SENDDIRECTION[d]));\n    }} }} }}\n    \
         for i in 0..LEAN_READINDEX.len() {{ for b in 0..LEAN_READBAND.len() {{ for d in 0..LEAN_READDIRECTION.len() {{\n        \
         assert_eq!(decode(i as u8, b as u8, d as u8), (LEAN_READINDEX[i], LEAN_READBAND[b], LEAN_READDIRECTION[d]));\n    }} }} }}\n    \
         let mut hits = 0u64;\n    for &i in SEEN {{ for b in 0..LEAN_SENDBAND.len() as u8 {{ for d in 0..LEAN_SENDDIRECTION.len() as u8 {{\n        \
         let (x, y, z) = encode(i, b, d);\n        if decode(x, y, z) == (i, b, d) {{ hits += 1; }}\n    }} }} }}\n    \
         assert_eq!(hits, {proved});\n}}\n",
        consts.join("\n"),
        seen.join(", ")
    );
    let dir = scratch("converge");
    std::fs::write(dir.join("converge.rs"), harness).unwrap();
    let rustc = std::env::var("RUSTC").unwrap_or_else(|_| "rustc".into());
    let build = Command::new(rustc)
        .args(["--edition", "2021", "-A", "dead_code", "-o"])
        .arg(dir.join("converge"))
        .arg(dir.join("converge.rs"))
        .output()
        .expect("run rustc");
    assert!(build.status.success(), "{}", String::from_utf8_lossy(&build.stderr));
    let run = Command::new(dir.join("converge")).output().expect("run the protocol");
    assert!(run.status.success(), "{}", String::from_utf8_lossy(&run.stderr));
}

/// converge.json, CONVERGE.md, Converge.lean and converge.shi are what a fresh converge.mjs writes.
#[test]
fn converge_files_match_a_fresh_run() {
    rerun("compression/converge.mjs");
}
