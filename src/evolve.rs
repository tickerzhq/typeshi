//! `typeshi evolve`: the language proposes an addition, and keeps it only when the proof and a benchmark pass.
//!
//! A proposal (`proposals/NNNN-name/proposal`) names what it adds (a keyword, a rule or a library function), who
//! proposed it, the Lean file and theorems that prove its meaning, a program that uses it, and a plain baseline: a
//! program that does the same thing without it. Three gates run in order, and the first that fails rejects it:
//!
//! 1. **proof**: Lean checks the file with no warning, and every named theorem depends only on Lean's standard
//!    axioms (`propext`, `Classical.choice`, `Quot.sound`), so no `sorry` gets through.
//! 2. **differential**: the program, counted by typeshi, prints exactly what the baseline prints on the real data.
//! 3. **benchmark**: on a generated file of `bench` rows, both print the same again, and typeshi takes at most
//!    `within` times the baseline's time.
//!
//! Every verdict goes in `proposals/ledger.json`, rejected ones with their reason, and stays there.

use crate::intent::{block, lean_check, unquote};
use crate::rule::{self, civil_from_days, hex, json_string, sha256};
use std::collections::BTreeMap;
use std::path::Path;
use std::process::Command;
use std::time::Instant;

#[derive(Debug, Clone, Default)]
pub struct Proposal {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub adds: String,
    pub by: String,
    pub proof: String,
    pub theorems: Vec<String>,
    pub program: Option<(String, String, String)>,
    pub baseline: Option<String>,
    pub bench_rows: u64,
    pub within: f64,
    /// sha256 over the proposal and every file it names, so a changed input reopens its verdict.
    pub inputs: String,
}

fn words(s: &str) -> Vec<String> {
    s.split_whitespace().map(str::to_string).collect()
}

pub fn parse(src: &str) -> Result<Proposal, String> {
    let (head, stmts) = block(src)?;
    let mut p = Proposal {
        within: 2.0,
        ..Default::default()
    };
    match head.as_slice() {
        [k, id, name] if k == "proposal" => {
            p.id = id.clone();
            p.name = name.clone();
        }
        _ => return Err("a proposal starts `proposal 0001 name {`".into()),
    }
    let q = |w: &str| unquote(w).ok_or_else(|| format!("`{w}` should be quoted"));
    for s in stmts {
        let w = words(&s);
        let ws: Vec<&str> = w.iter().map(String::as_str).collect();
        match ws.as_slice() {
            ["adds", kind, rest @ ..] if matches!(*kind, "keyword" | "rule" | "library") => {
                p.kind = kind.to_string();
                p.adds = q(&rest.join(" "))?;
            }
            ["by", rest @ ..] => p.by = q(&rest.join(" "))?,
            ["proof", file, "proves", names @ ..] if !names.is_empty() => {
                p.proof = q(file)?;
                p.theorems = names.iter().map(|n| n.to_string()).collect();
            }
            ["program", file, "on", data, "through", day] => p.program = Some((q(file)?, q(data)?, q(day)?)),
            ["baseline", file] => p.baseline = Some(q(file)?),
            ["bench", n, "rows", "within", f] => {
                p.bench_rows = n
                    .replace('_', "")
                    .parse()
                    .map_err(|_| format!("`{n}` is not a row count"))?;
                p.within = f.parse().map_err(|_| format!("`{f}` is not a factor"))?;
            }
            _ => return Err(format!("`{s};` is not a proposal statement (see docs/intent.md)")),
        }
    }
    if p.proof.is_empty() || p.adds.is_empty() {
        return Err(format!("proposal {} needs `adds` and `proof`", p.id));
    }
    Ok(p)
}

#[derive(Debug, Clone)]
pub struct Gate {
    pub gate: &'static str,
    pub passed: bool,
    pub detail: String,
    /// Failed on time alone, with the same output: the one failure that depends on the machine.
    pub speed_only: bool,
}

#[derive(Debug, Clone)]
pub struct Entry {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub adds: String,
    pub by: String,
    pub status: String,
    pub reason: String,
    pub inputs: String,
    pub gates: Vec<Gate>,
}

impl Entry {
    /// The verdict as the ledger's `verdicts` lines record it: `accepted`, `rejected`, or `too-slow` for a proposal
    /// whose only failure is its time.
    pub fn mark(&self) -> &'static str {
        match self.gates.iter().find(|g| !g.passed) {
            None => "accepted",
            Some(g) if g.speed_only => "too-slow",
            Some(_) => "rejected",
        }
    }
}

pub struct Ledger {
    pub entries: Vec<Entry>,
}

const AXIOMS: [&str; 3] = ["propext", "Classical.choice", "Quot.sound"];

/// Gate 1: Lean checks the file, and each theorem rests only on the standard axioms.
fn proof_gate(root: &Path, p: &Proposal, lean: &str, tmp: &Path) -> Gate {
    let text = match std::fs::read_to_string(root.join(&p.proof)) {
        Ok(t) => t,
        Err(e) => {
            return Gate {
                gate: "proof",
                passed: false,
                detail: format!("{}: {e}", p.proof),
                speed_only: false,
            }
        }
    };
    let mut f = text.clone();
    f.push('\n');
    for t in &p.theorems {
        f.push_str(&format!("#print axioms {t}\n"));
    }
    let file = tmp.join(format!("Proposal{}.lean", p.id));
    if let Err(e) = std::fs::write(&file, &f) {
        return Gate {
            gate: "proof",
            passed: false,
            detail: e.to_string(),
            speed_only: false,
        };
    }
    if let Err(out) = lean_check(lean, &file) {
        let first = out
            .lines()
            .find(|l| l.contains(": error") || l.contains(": warning"))
            .unwrap_or("Lean did not exit cleanly")
            .split_once(": ")
            .map(|x| x.1)
            .unwrap_or("")
            .to_string();
        return Gate {
            gate: "proof",
            passed: false,
            detail: format!("Lean refused {}: {first}", p.proof),
            speed_only: false,
        };
    }
    let out = Command::new(lean)
        .arg(&file)
        .output()
        .map(|o| String::from_utf8_lossy(&o.stdout).to_string());
    let out = out.unwrap_or_default();
    for t in &p.theorems {
        let line = out.lines().find(|l| l.starts_with(&format!("'{t}'")));
        let ok = match line {
            Some(l) if l.contains("does not depend on any axioms") => true,
            Some(l) => l
                .split_once('[')
                .and_then(|x| x.1.split_once(']'))
                .is_some_and(|(list, _)| list.split(',').all(|a| AXIOMS.contains(&a.trim()))),
            None => false,
        };
        if !ok {
            return Gate {
                gate: "proof",
                passed: false,
                detail: format!(
                    "{t} rests on more than Lean's standard axioms: {}",
                    line.unwrap_or("not found")
                ),
                speed_only: false,
            };
        }
    }
    Gate {
        gate: "proof",
        passed: true,
        detail: format!(
            "Lean checks {} with {} theorems on the standard axioms",
            p.proof,
            p.theorems.len()
        ),
        speed_only: false,
    }
}

fn typeshi_counts(r: &rule::Rule, text: &str, through: &str) -> Result<String, String> {
    Ok(rule::count(r, text, "", through)?
        .into_iter()
        .map(|(d, n)| format!("{d} {n}\n"))
        .collect())
}

/// A file shaped like tickerz.com/api/asset: `rows` hourly scores from 2020-01-01, a seeded walk from 0 to 100.
pub fn synthetic(rows: u64) -> (String, String) {
    let mut s = String::with_capacity(rows as usize * 48);
    s.push_str("{\"symbol\":\"SYN\",\"scores_30d\":[");
    let mut x: u64 = 0x9E37_79B9_7F4A_7C15;
    let start = rule::days_from_civil("2020-01-01").unwrap_or(0);
    for i in 0..rows {
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        let day = start + (i / 24) as i64;
        let score = if x % 17 == 0 {
            "null".to_string()
        } else {
            (x % 101).to_string()
        };
        if i > 0 {
            s.push(',');
        }
        s.push_str(&format!(
            "{{\"ts\":\"{}T{:02}:00:00+00:00\",\"score\":{score}}}",
            civil_from_days(day),
            i % 24
        ));
    }
    s.push_str("]}");
    let through = civil_from_days(start + (rows / 24) as i64 + 1);
    (s, through)
}

/// Runs of each side in the benchmark. They alternate, so a slow moment on the machine falls on both, and the best
/// of each is compared.
const RUNS: usize = 9;

fn timed(f: &mut dyn FnMut() -> Result<String, String>, best: &mut f64) -> Result<String, String> {
    let t = Instant::now();
    let out = f()?;
    *best = best.min(t.elapsed().as_secs_f64() * 1000.0);
    Ok(out)
}

/// Both sides' output and best time in milliseconds.
#[allow(clippy::type_complexity)]
fn race(
    mut ours: impl FnMut() -> Result<String, String>,
    mut theirs: impl FnMut() -> Result<String, String>,
) -> Result<((String, f64), (String, f64)), String> {
    let (mut a, mut b) = ((String::new(), f64::MAX), (String::new(), f64::MAX));
    for _ in 0..RUNS {
        a.0 = timed(&mut ours, &mut a.1)?;
        b.0 = timed(&mut theirs, &mut b.1)?;
    }
    Ok((a, b))
}

fn run_baseline(bin: &Path, data: &Path, through: &str) -> Result<String, String> {
    let o = Command::new(bin)
        .arg(data)
        .arg(through)
        .output()
        .map_err(|e| e.to_string())?;
    if !o.status.success() {
        return Err(format!("the baseline failed: {}", String::from_utf8_lossy(&o.stderr)));
    }
    Ok(String::from_utf8_lossy(&o.stdout).to_string())
}

fn first_difference(a: &str, b: &str) -> String {
    for (x, y) in a.lines().zip(b.lines()) {
        if x != y {
            return format!("typeshi `{x}`, baseline `{y}`");
        }
    }
    format!(
        "typeshi prints {} lines, the baseline {}",
        a.lines().count(),
        b.lines().count()
    )
}

/// Gates 2 and 3. A gate with nothing to run fails: a proposal that leaves out its program, its baseline or its
/// benchmark has not passed them.
fn program_gates(root: &Path, p: &Proposal, tmp: &Path) -> Vec<Gate> {
    let mut gates = vec![];
    let fail = |gate, detail: String| Gate {
        gate,
        passed: false,
        detail,
        speed_only: false,
    };
    let (Some((prog, data, through)), Some(base)) = (&p.program, &p.baseline) else {
        return vec![fail(
            "differential",
            "the proposal needs a `program` and a `baseline` to compare".into(),
        )];
    };
    let r = match std::fs::read_to_string(root.join(prog))
        .map_err(|e| e.to_string())
        .and_then(|s| {
            rule::from_source(&s)
                .map_err(|d| format!("{} problem(s)", d.len()))
                .map(|mut v| v.remove(0))
        }) {
        Ok(r) => r,
        Err(e) => return vec![fail("differential", format!("{prog} does not compile: {e}"))],
    };
    let bin = tmp.join(format!("baseline{}", p.id));
    let built = Command::new("rustc")
        .args(["-O", "--edition", "2021", "-o"])
        .arg(&bin)
        .arg(root.join(base))
        .output();
    match built {
        Ok(o) if o.status.success() => {}
        Ok(o) => {
            return vec![fail(
                "differential",
                format!("rustc refused {base}: {}", String::from_utf8_lossy(&o.stderr)),
            )]
        }
        Err(e) => return vec![fail("differential", format!("could not run rustc: {e}"))],
    }
    let text = std::fs::read_to_string(root.join(data)).unwrap_or_default();
    let ours = typeshi_counts(&r, &text, through);
    let theirs = run_baseline(&bin, &root.join(data), through);
    match (ours, theirs) {
        (Ok(a), Ok(b)) if a.is_empty() && b.is_empty() => {
            gates.push(fail(
                "differential",
                format!("on {data} both print nothing, so nothing was compared"),
            ));
            return gates;
        }
        (Ok(a), Ok(b)) if a == b => gates.push(Gate {
            gate: "differential",
            passed: true,
            detail: format!("typeshi and {base} print the same {} days on {data}", a.lines().count()),
            speed_only: false,
        }),
        (Ok(a), Ok(b)) => {
            gates.push(fail("differential", format!("on {data}: {}", first_difference(&a, &b))));
            return gates;
        }
        (Err(e), _) | (_, Err(e)) => {
            gates.push(fail("differential", e));
            return gates;
        }
    }
    if p.bench_rows == 0 {
        gates.push(fail(
            "benchmark",
            "the proposal needs a `bench` line with at least one row".into(),
        ));
        return gates;
    }
    let (big, big_through) = synthetic(p.bench_rows);
    let big_path = tmp.join(format!("bench{}.json", p.id));
    if let Err(e) = std::fs::write(&big_path, &big) {
        gates.push(fail("benchmark", e.to_string()));
        return gates;
    }
    let raced = race(
        || {
            let t = std::fs::read_to_string(&big_path).map_err(|e| e.to_string())?;
            typeshi_counts(&r, &t, &big_through)
        },
        || run_baseline(&bin, &big_path, &big_through),
    );
    match raced {
        Ok(((a, ta), (b, tb))) => {
            let same = a == b;
            let ratio = ta / tb.max(0.001);
            let passed = same && ratio <= p.within;
            gates.push(Gate {
                gate: "benchmark",
                passed,
                detail: format!(
                    "{} generated rows: typeshi {ta:.0} ms, baseline {tb:.0} ms ({ratio:.2}x, allowed {:.2}x){}",
                    p.bench_rows,
                    p.within,
                    if same {
                        ", same output".to_string()
                    } else {
                        format!(", outputs differ: {}", first_difference(&a, &b))
                    }
                ),
                speed_only: same && !passed,
            });
        }
        Err(e) => gates.push(fail("benchmark", e)),
    }
    gates
}

pub fn inputs_hash(root: &Path, src: &str, p: &Proposal) -> String {
    let mut all = src.as_bytes().to_vec();
    let mut files = vec![p.proof.clone()];
    if let Some((a, b, _)) = &p.program {
        files.push(a.clone());
        files.push(b.clone());
    }
    files.extend(p.baseline.clone());
    for f in files {
        all.extend(std::fs::read(root.join(&f)).unwrap_or_default());
    }
    hex(&sha256(&all))
}

/// Every proposal in `dir` (one folder each, holding `proposal`), through its gates, in folder order.
pub fn run(root: &Path, dir: &str, lean: &str) -> Result<Ledger, String> {
    let mut folders: Vec<_> = std::fs::read_dir(root.join(dir))
        .map_err(|e| format!("{dir}: {e}"))?
        .filter_map(|e| e.ok())
        .map(|e| e.path())
        .filter(|p| p.join("proposal").is_file())
        .collect();
    folders.sort();
    let tmp = std::env::temp_dir().join(format!("typeshi-evolve-{}", std::process::id()));
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let mut entries = vec![];
    for f in folders {
        let src = std::fs::read_to_string(f.join("proposal")).map_err(|e| e.to_string())?;
        let mut p = parse(&src).map_err(|e| format!("{}: {e}", f.display()))?;
        p.inputs = inputs_hash(root, &src, &p);
        let mut gates = vec![proof_gate(root, &p, lean, &tmp)];
        if gates[0].passed {
            gates.extend(program_gates(root, &p, &tmp));
        }
        let failed = gates.iter().find(|g| !g.passed);
        let (status, reason) = match failed {
            Some(g) => ("rejected", format!("{} gate: {}", g.gate, g.detail)),
            None => (
                "accepted",
                format!("passed {}", gates.iter().map(|g| g.gate).collect::<Vec<_>>().join(", ")),
            ),
        };
        entries.push(Entry {
            id: p.id,
            name: p.name,
            kind: p.kind,
            adds: p.adds,
            by: p.by,
            status: status.into(),
            reason,
            inputs: p.inputs,
            gates,
        });
    }
    let _ = std::fs::remove_dir_all(&tmp);
    Ok(Ledger { entries })
}

impl Ledger {
    pub fn json(&self) -> String {
        let mut o = String::from("{\n  \"ledger\": \"typeshi-evolve/1\",\n  \"note\": \"Written by `typeshi evolve proposals --write`. A proposal is added only when every gate passes; a rejected one stays here with its reason. `too-slow` is a rejection on time alone, the one verdict that can differ by machine.\",\n  \"verdicts\": [\n");
        let v: Vec<String> = self
            .entries
            .iter()
            .map(|e| format!("    {}", json_string(&format!("{} {} {}", e.id, e.mark(), e.inputs))))
            .collect();
        o.push_str(&v.join(",\n"));
        o.push_str("\n  ],\n  \"proposals\": [\n");
        let es: Vec<String> = self
            .entries
            .iter()
            .map(|e| {
                let gates: Vec<String> = e
                    .gates
                    .iter()
                    .map(|g| {
                        format!(
                            "        {{\"gate\": {}, \"passed\": {}, \"detail\": {}}}",
                            json_string(g.gate),
                            g.passed,
                            json_string(&g.detail)
                        )
                    })
                    .collect();
                format!(
                    "    {{\n      \"id\": {},\n      \"name\": {},\n      \"kind\": {},\n      \"adds\": {},\n      \"by\": {},\n      \"status\": {},\n      \"reason\": {},\n      \"gates\": [\n{}\n      ]\n    }}",
                    json_string(&e.id),
                    json_string(&e.name),
                    json_string(&e.kind),
                    json_string(&e.adds),
                    json_string(&e.by),
                    json_string(&e.status),
                    json_string(&e.reason),
                    gates.join(",\n")
                )
            })
            .collect();
        o.push_str(&es.join(",\n"));
        o.push_str("\n  ]\n}\n");
        o
    }
}

/// The `verdicts` lines of a ledger: `0001 accepted <inputs sha256>`.
pub fn verdicts(ledger_json: &str) -> BTreeMap<String, String> {
    ledger_json
        .lines()
        .map(str::trim)
        .filter_map(|l| {
            let l = l.trim_end_matches(',').strip_prefix('"')?.strip_suffix('"')?;
            let (id, rest) = l.split_once(' ')?;
            ["accepted ", "rejected ", "too-slow "]
                .iter()
                .any(|m| rest.starts_with(m))
                .then(|| (id.to_string(), rest.to_string()))
        })
        .collect()
}

/// Whether a committed ledger still holds: every proposal on the same inputs, with the same proof and differential
/// gates and the same output in the benchmark. A time ratio depends on the machine, so a verdict that differs only
/// there is returned as a note and does not fail.
pub fn same_verdicts(old: &str, new: &Ledger) -> Result<Vec<String>, String> {
    let recorded = verdicts(old);
    if recorded.len() != new.entries.len() {
        return Err("the ledger does not hold the same proposals".into());
    }
    let mut notes = vec![];
    for e in &new.entries {
        let was = recorded
            .get(&e.id)
            .ok_or_else(|| format!("proposal {} is not in the ledger", e.id))?;
        let (status, inputs) = was.split_once(' ').unwrap_or((was, ""));
        if inputs != e.inputs {
            return Err(format!(
                "proposal {} or a file it names changed after its verdict",
                e.id
            ));
        }
        let now = e.mark();
        if status == now {
            continue;
        }
        if status == "rejected" || now == "rejected" {
            return Err(format!(
                "proposal {} was {status}, and is now {now}: {}",
                e.id, e.reason
            ));
        }
        notes.push(format!(
            "proposal {} was {status}, and is {now} on this machine: {}",
            e.id, e.reason
        ));
    }
    Ok(notes)
}

#[cfg(test)]
mod tests {
    use super::*;

    const HEAD: &str = "proposal 0009 x {\n adds keyword \"x\";\n proof \"p.lean\" proves T.t;\n";

    fn gates(body: &str) -> Vec<Gate> {
        let p = parse(&format!("{HEAD}{body}\n}}")).unwrap();
        program_gates(Path::new(env!("CARGO_MANIFEST_DIR")), &p, &std::env::temp_dir())
    }

    #[test]
    fn a_gate_with_nothing_to_run_fails() {
        let program = "program \"rules/hours70.shi\" on \"tests/fixtures/rules/asset-btc-2026-12-24.json\" through \"2026-12-24\";";
        let baseline = "baseline \"proposals/0001-where-window/baseline.rs\";";
        for (body, gate) in [
            (String::new(), "differential"),
            (program.to_string(), "differential"),
            (baseline.to_string(), "differential"),
            (format!("{program}\n{baseline}"), "benchmark"),
            (format!("{program}\n{baseline}\nbench 0 rows within 3.0;"), "benchmark"),
            // Before the first reading both sides print nothing, which proves nothing.
            (
                format!("{}\n{baseline}", program.replace("through \"2026", "through \"2020")),
                "differential",
            ),
        ] {
            let failed = gates(&body).into_iter().find(|g| !g.passed);
            assert_eq!(failed.map(|g| g.gate), Some(gate), "{body}");
        }
    }
}
