//! `typeshi intent`: a program, a stated intent, a proof that one meets the other, and a receipt.
//!
//! An agent writes a counting rule (`rules/hours70.shi`) and, apart from it, what the rule is meant to do
//! (`rules/hours70.intent`). The compiler reads the rule's meaning (its filter, bar and window), writes each claim
//! of the intent as a Lean theorem about that meaning, and the proof agent searches for a proof of each one. Lean's
//! kernel is the judge: a claim is proved only when Lean checks it, and refuted only when Lean checks a
//! counterexample. The receipt binds the hashes of the rule, the intent and the Lean file to the verdict of each
//! claim, so anyone can rerun `lean` on the file and get the same answer.
//!
//! An intent file:
//!
//! ```text
//! intent HOURS70 for "rules/hours70.shi" {
//!     counts rows where "unusual trading score" >= 70 over 7 days;
//!     at most 168 with at most 24 rows a day;
//!     a higher bar never counts more;
//!     a longer window never counts less;
//!     replays "tests/fixtures/rules/asset-btc-2026-12-24.json" on "2026-12-24";
//! }
//! ```
//!
//! The Lean model is `lean/WindowCount.lean`; the receipt's Lean file carries its definitions and lemmas, so it
//! checks on its own with Lean core.

use crate::rule::{self, civil_from_days, days_from_civil, exact, hex, json_string, sha256, Cmp, Rule};
use std::path::{Path, PathBuf};
use std::process::Command;

/// One claim of an intent, in the words it was written with.
#[derive(Debug, Clone)]
pub enum Claim {
    /// `counts rows where "label" OP c over n days;`
    Counts {
        label: String,
        op: Cmp,
        constant: String,
        at: i128,
        window: u32,
    },
    /// `at most K with at most R rows a day;`
    AtMost { bound: u64, per_day: u64 },
    /// `a higher bar never counts more;`
    HigherBar,
    /// `a longer window never counts less;`
    LongerWindow,
    /// `replays "data" on "date";`
    Replays { data: String, today: String },
}

impl Claim {
    pub fn name(&self) -> &'static str {
        match self {
            Claim::Counts { .. } => "intent_counts",
            Claim::AtMost { .. } => "intent_at_most",
            Claim::HigherBar => "intent_higher_bar",
            Claim::LongerWindow => "intent_longer_window",
            Claim::Replays { .. } => "intent_replays",
        }
    }
}

#[derive(Debug, Clone)]
pub struct Intent {
    pub ticker: String,
    pub program: String,
    pub claims: Vec<(String, Claim)>,
}

/// Words of a statement: quoted strings stay whole, `>=` is one word.
fn words(s: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '"' {
            let mut q = String::from('"');
            for d in chars.by_ref() {
                q.push(d);
                if d == '"' {
                    break;
                }
            }
            out.push(q);
        } else if c.is_whitespace() {
            if !cur.is_empty() {
                out.push(std::mem::take(&mut cur));
            }
        } else {
            cur.push(c);
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

pub(crate) fn unquote(w: &str) -> Option<String> {
    w.strip_prefix('"')?.strip_suffix('"').map(str::to_string)
}

/// The statements inside `HEAD NAME ... { ...; ...; }`, with `//` comments dropped: (head words, statements).
pub(crate) fn block(src: &str) -> Result<(Vec<String>, Vec<String>), String> {
    let text: String = src
        .lines()
        .map(|l| match l.find("//") {
            Some(i) if !l[..i].contains('"') || l[..i].matches('"').count() % 2 == 0 => &l[..i],
            _ => l,
        })
        .collect::<Vec<_>>()
        .join("\n");
    let open = text.find('{').ok_or("expected `{`")?;
    let close = text.rfind('}').ok_or("expected `}`")?;
    let head = words(&text[..open]);
    let body = &text[open + 1..close];
    let stmts = body
        .split(';')
        .map(|s| s.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|s| !s.is_empty())
        .collect();
    Ok((head, stmts))
}

pub fn parse(src: &str) -> Result<Intent, String> {
    let (head, stmts) = block(src)?;
    let (ticker, program) = match head.as_slice() {
        [i, t, f, p] if i == "intent" && f == "for" => (t.clone(), unquote(p).ok_or("the program is a quoted path")?),
        _ => return Err("an intent starts `intent TICKER for \"rules/name.shi\" {`".into()),
    };
    let mut claims = Vec::new();
    for s in stmts {
        let w = words(&s);
        let ws: Vec<&str> = w.iter().map(String::as_str).collect();
        let claim = match ws.as_slice() {
            ["counts", "rows", "where", label, op, c, "over", n, unit] if unit.starts_with("day") => {
                let op = Cmp::parse(op).ok_or_else(|| format!("`{op}` is not one of >= > <= < =="))?;
                let at = exact(c).ok_or_else(|| format!("`{c}` is not a plain number"))?;
                let window: u32 = n.parse().map_err(|_| format!("`{n}` is not a number of days"))?;
                Claim::Counts {
                    label: unquote(label).ok_or("the label is quoted")?,
                    op,
                    constant: c.to_string(),
                    at,
                    window,
                }
            }
            ["at", "most", k, "with", "at", "most", r, "rows", "a", "day"] => Claim::AtMost {
                bound: k.parse().map_err(|_| format!("`{k}` is not a whole number"))?,
                per_day: r.parse().map_err(|_| format!("`{r}` is not a whole number"))?,
            },
            ["a", "higher", "bar", "never", "counts", "more"] => Claim::HigherBar,
            ["a", "longer", "window", "never", "counts", "less"] => Claim::LongerWindow,
            ["replays", data, "on", today] => Claim::Replays {
                data: unquote(data).ok_or("the data is a quoted path")?,
                today: unquote(today).ok_or("the date is quoted")?,
            },
            _ => {
                return Err(format!(
                    "`{s};` is not a claim typeshi can state yet (see docs/intent.md)"
                ))
            }
        };
        claims.push((s, claim));
    }
    if claims.is_empty() {
        return Err("an intent states at least one claim".into());
    }
    // Every replay claim is checked against the one file read for it, so a second would be judged on the wrong rows.
    if claims
        .iter()
        .filter(|(_, c)| matches!(c, Claim::Replays { .. }))
        .count()
        > 1
    {
        return Err("an intent replays one file: put a second `replays` in its own intent".into());
    }
    Ok(Intent {
        ticker,
        program,
        claims,
    })
}

/// What the compiler read the rule to mean: the part of it the Lean model covers.
#[derive(Debug, Clone)]
pub struct Meaning {
    pub label: String,
    pub op: Cmp,
    pub at: i128,
    pub window: u32,
}

pub fn meaning(r: &Rule) -> Result<Meaning, String> {
    let f = r
        .filter
        .as_ref()
        .ok_or("an intent covers a daily `count rows where ...` rule for now: this rule has no filter")?;
    if !r.count_rows || !matches!(r.cadence, rule::Cadence::Day) || r.vintage.is_some() || r.still_filling != 0 {
        return Err(
            "an intent covers a daily `count rows where ...` rule with no vintage and `still_filling 0` for now".into(),
        );
    }
    Ok(Meaning {
        label: f.label.clone(),
        op: f.op,
        at: f.at,
        window: r.window.unwrap_or(1),
    })
}

fn lean_cmp(op: Cmp) -> &'static str {
    match op {
        Cmp::AtLeast => ".atLeast",
        Cmp::MoreThan => ".moreThan",
        Cmp::AtMost => ".atMost",
        Cmp::LessThan => ".lessThan",
        Cmp::Exactly => ".exactly",
    }
}

/// The largest power of ten (at most 10^18) that divides every value, so Lean sees `70` and not `70 * 10^18`.
fn scale(values: &[i128]) -> i128 {
    let mut s = 10i128.pow(18);
    while s > 1 && values.iter().any(|v| v % s != 0) {
        s /= 10;
    }
    s
}

fn int(v: i128) -> String {
    if v < 0 {
        format!("({v})")
    } else {
        v.to_string()
    }
}

/// The verdict on one claim.
#[derive(Debug, Clone)]
pub struct Verdict {
    pub claim: String,
    pub theorem: String,
    /// `proved`, `refuted` or `not proved`.
    pub status: String,
    /// The proof Lean accepted, or the counterexample it checked.
    pub by: String,
}

/// One claim's theorem statement, and the proofs the agent tries in order.
struct Goal {
    theorem: String,
    statement: String,
    tries: Vec<String>,
    /// A Lean theorem that a concrete case breaks the claim, found by search, for when no proof checks.
    refute: Option<(String, String)>,
}

/// The model's count, in Rust, for the counterexample search: rows of (day, figure), the window ending on `d`.
fn count_at(op: Cmp, c: i128, n: u32, d: i64, rows: &[(i64, i128)]) -> usize {
    rows.iter()
        .filter(|r| d - i64::from(n) < r.0 && r.0 <= d && op.holds(r.1, c))
        .count()
}

/// Bars and days near the program's and the intent's, where two different filters or windows part.
fn probes(m: &Meaning, c: i128, n: u32, unit: i128) -> Vec<Vec<(i64, i128)>> {
    let mut vs = vec![];
    for base in [m.at, c] {
        for k in -1..=1 {
            vs.push(base + k * unit);
        }
    }
    let mut out = vec![];
    for back in 0..=i64::from(m.window.max(n)) {
        for v in &vs {
            out.push(vec![(-back, *v)]);
        }
    }
    out
}

fn goals(m: &Meaning, claims: &[(String, Claim)], unit: i128, replay: &Option<Replay>) -> Vec<(String, Goal)> {
    let s = |v: i128| int(v / unit);
    let mut out = vec![];
    let mut used: Vec<String> = vec![];
    for (text, claim) in claims {
        let mut theorem = claim.name().to_string();
        let same = used.iter().filter(|u| **u == theorem).count();
        used.push(theorem.clone());
        if same > 0 {
            theorem = format!("{theorem}_{}", same + 1);
        }
        let goal = match claim {
            Claim::Counts { op, at, window, .. } => {
                let spec = format!("countAt {} {} {} d rows", lean_cmp(*op), s(*at), window);
                let refute = probes(m, *at, *window, unit).into_iter().find_map(|rows| {
                    let (p, q) = (
                        count_at(m.op, m.at, m.window, 0, &rows),
                        count_at(*op, *at, *window, 0, &rows),
                    );
                    (p != q).then(|| {
                        let lr = format!("[({}, {})]", int(i128::from(rows[0].0)), s(rows[0].1));
                        (
                            format!("program 0 {lr} = {p} ∧ countAt {} {} {} 0 {lr} = {q}", lean_cmp(*op), s(*at), window),
                            format!("on the row (day {}, figure {}) the program counts {p} and the intent {q}", rows[0].0, shown(rows[0].1)),
                        )
                    })
                });
                Goal {
                    statement: format!("∀ (d : Int) (rows : List (Int × Int)), program d rows = {spec}"),
                    tries: vec!["by intro d rows; rfl".into(), "by intro d rows; simp [program, programOp, programBar, programWindow]".into()],
                    refute,
                    theorem,
                }
            }
            Claim::AtMost { bound, per_day } => {
                let most = per_day * u64::from(m.window);
                // R passing rows on each of the window's days.
                let pass = match m.op {
                    Cmp::AtLeast | Cmp::AtMost | Cmp::Exactly => m.at,
                    Cmp::MoreThan => m.at + unit,
                    Cmp::LessThan => m.at - unit,
                };
                let refute = (most > *bound && most <= 400).then(|| {
                    let rows: Vec<String> = (0..m.window)
                        .flat_map(|b| (0..*per_day).map(move |_| format!("({}, {})", int(-i128::from(b)), s(pass))))
                        .collect();
                    (
                        format!("program 0 [{}] = {most}", rows.join(", ")),
                        format!("{per_day} passing rows on each of {} days count {most}, more than {bound}", m.window),
                    )
                });
                Goal {
                    statement: format!(
                        "∀ (d : Int) (rows : List (Int × Int)), (∀ p, (atPeriod p rows).length ≤ {per_day}) → program d rows ≤ {bound}"
                    ),
                    tries: vec![format!(
                        "by intro d rows h; exact Nat.le_trans (count_le_per_period programOp programBar {per_day} programWindow d rows h) (by decide)"
                    )],
                    refute,
                    theorem,
                }
            }
            Claim::HigherBar => {
                let refute = (!matches!(m.op, Cmp::AtLeast | Cmp::MoreThan)).then(|| {
                    // Raising the bar one step lets in a figure the lower bar left out: the bar itself for `<`, the
                    // step above it for `<=` and `==`.
                    let hi = m.at + unit;
                    let v = if m.op == Cmp::LessThan { m.at } else { hi };
                    (
                        format!(
                            "countAt programOp {} programWindow 0 [(0, {})] = 0 ∧ countAt programOp {} programWindow 0 [(0, {})] = 1",
                            s(m.at), s(v), s(hi), s(v)
                        ),
                        format!("raising the bar from {} to {} raises the count from 0 to 1", shown(m.at), shown(hi)),
                    )
                });
                Goal {
                    statement: "∀ (c c' : Int) (d : Int) (rows : List (Int × Int)), c ≤ c' → countAt programOp c' programWindow d rows ≤ countAt programOp c programWindow d rows".into(),
                    tries: vec![
                        "by intro c c' d rows h; exact atLeast_antitone c c' h programWindow d rows".into(),
                        "by intro c c' d rows h; exact moreThan_antitone c c' h programWindow d rows".into(),
                    ],
                    refute,
                    theorem,
                }
            }
            Claim::LongerWindow => Goal {
                statement: "∀ (n n' : Nat) (d : Int) (rows : List (Int × Int)), n ≤ n' → countAt programOp programBar n d rows ≤ countAt programOp programBar n' d rows".into(),
                tries: vec!["by intro n n' d rows h; exact window_monotone programOp programBar n n' h d rows".into()],
                refute: None,
                theorem,
            },
            Claim::Replays { .. } => {
                let r = replay.as_ref().expect("replay is read before goals");
                let rows: Vec<String> = r.rows.iter().map(|(d, v)| format!("({}, {})", d, s(*v))).collect();
                let want: Vec<String> = r.counts.iter().map(|(d, n)| format!("({d}, {n})")).collect();
                Goal {
                    statement: format!(
                        "counter programOp programBar programWindow (-2305843009213693952) {} [{}] = [{}]",
                        r.today,
                        rows.join(", "),
                        want.join(", ")
                    ),
                    tries: vec!["by decide".into()],
                    refute: None,
                    theorem,
                }
            }
        };
        out.push((text.clone(), goal));
    }
    out
}

/// A figure at 10^-18, as written: `70`, `-2.5`.
pub fn shown(v: i128) -> String {
    let neg = v < 0;
    let a = v.unsigned_abs();
    let (i, f) = (a / 10u128.pow(18), a % 10u128.pow(18));
    let mut s = i.to_string();
    if f != 0 {
        let frac = format!("{f:018}");
        s.push('.');
        s.push_str(frac.trim_end_matches('0'));
    }
    if neg {
        format!("-{s}")
    } else {
        s
    }
}

/// The rows the program reads from a data file, and what the Rust counter prints on them.
pub struct Replay {
    pub rows: Vec<(i64, i128)>,
    pub counts: Vec<(i64, i64)>,
    pub today: i64,
    pub data_sha256: String,
}

fn replay(r: &Rule, root: &Path, data: &str, today: &str) -> Result<Replay, String> {
    let text = std::fs::read_to_string(root.join(data)).map_err(|e| format!("{data}: {e}"))?;
    let rows = rule::figure_rows(r, &text)?;
    let counts = rule::count(r, &text, "", today)?
        .into_iter()
        .filter_map(|(p, n)| Some((days_from_civil(&p)?, n)))
        .collect();
    Ok(Replay {
        rows,
        counts,
        today: days_from_civil(today).ok_or("the replay date is YYYY-MM-DD")?,
        data_sha256: hex(&sha256(text.as_bytes())),
    })
}

/// Lean's definitions and lemmas from lean/WindowCount.lean, without the cases tests/window.rs writes.
fn model(root: &Path) -> Result<String, String> {
    let t = std::fs::read_to_string(root.join("lean/WindowCount.lean"))
        .map_err(|e| format!("lean/WindowCount.lean: {e}"))?;
    let end = t
        .find("end TypeshiWindow")
        .ok_or("lean/WindowCount.lean has no `end TypeshiWindow`")?;
    Ok(format!("{}end TypeshiWindow\n", &t[..end]))
}

/// Run Lean on a file; Ok(()) when it exits 0 with no warning or error, otherwise its output.
pub fn lean_check(lean: &str, file: &Path) -> Result<(), String> {
    let out = Command::new(lean)
        .arg(file)
        .output()
        .map_err(|e| format!("could not run `{lean}`: {e}. Install Lean 4 (lean-toolchain) or pass --lean"))?;
    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
    let bad = text.lines().any(|l| l.contains(": warning") || l.contains(": error"));
    if out.status.success() && !bad {
        Ok(())
    } else {
        Err(text)
    }
}

pub fn lean_version(lean: &str) -> String {
    Command::new(lean)
        .arg("--version")
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_default()
}

/// What `typeshi intent` produces: the Lean file, the receipt, and whether every claim was proved.
pub struct Outcome {
    pub lean: String,
    pub receipt: String,
    pub verdicts: Vec<Verdict>,
}

impl Outcome {
    pub fn meets(&self) -> bool {
        self.verdicts.iter().all(|v| v.status == "proved")
    }
}

fn file(header: &str, model: &str, m: &Meaning, unit: i128, theorems: &[(String, String, String)]) -> String {
    let mut o = String::new();
    o.push_str(header);
    o.push_str(model);
    o.push_str("\nnamespace TypeshiIntent\nopen TypeshiWindow\n\n");
    o.push_str("/-- The program as the compiler read it: its filter, its bar and its window. -/\n");
    o.push_str(&format!("def programOp : Cmp := {}\n", lean_cmp(m.op)));
    o.push_str(&format!("def programBar : Int := {}\n", int(m.at / unit)));
    o.push_str(&format!("def programWindow : Nat := {}\n", m.window));
    o.push_str(
        "def program (d : Int) (rows : List (Int × Int)) : Nat := countAt programOp programBar programWindow d rows\n",
    );
    for (name, statement, proof) in theorems {
        o.push_str(&format!(
            "\nset_option maxRecDepth 200000 in\nset_option maxHeartbeats 40000000 in\ntheorem {name} : {statement} :=\n  {proof}\n"
        ));
    }
    o.push_str("\nend TypeshiIntent\n");
    o
}

/// Read the intent, write each claim as a theorem, search for proofs with Lean, and write the receipt.
/// `root` is the folder paths in the intent are relative to; `intent_path` is the intent file's path from it.
pub fn run(root: &Path, intent_path: &str, lean: &str) -> Result<Outcome, String> {
    let src = std::fs::read_to_string(root.join(intent_path)).map_err(|e| format!("{intent_path}: {e}"))?;
    let intent = parse(&src)?;
    let program_src =
        std::fs::read_to_string(root.join(&intent.program)).map_err(|e| format!("{}: {e}", intent.program))?;
    let r = rule::from_source(&program_src)
        .map_err(|d| {
            format!(
                "{} does not compile: {} problem(s); run `typeshi rule {}`",
                intent.program,
                d.len(),
                intent.program
            )
        })?
        .into_iter()
        .find(|r| r.ticker == intent.ticker)
        .ok_or_else(|| format!("{} has no rule {}", intent.program, intent.ticker))?;
    let m = meaning(&r)?;

    let mut verdicts = vec![];
    // A claim on a label the program never reads is refused before Lean: the model has no labels.
    let mut claims = vec![];
    for (text, c) in &intent.claims {
        if let Claim::Counts { label, .. } = c {
            if *label != m.label {
                verdicts.push(Verdict {
                    claim: text.clone(),
                    theorem: c.name().into(),
                    status: "refuted".into(),
                    by: format!("the program compares \"{}\", the intent \"{label}\"", m.label),
                });
                continue;
            }
        }
        claims.push((text.clone(), c.clone()));
    }
    let replay = match claims.iter().find_map(|(_, c)| match c {
        Claim::Replays { data, today } => Some((data.clone(), today.clone())),
        _ => None,
    }) {
        Some((data, today)) => Some(replay(&r, root, &data, &today)?),
        None => None,
    };
    let mut values = vec![m.at];
    for (_, c) in &claims {
        if let Claim::Counts { at, .. } = c {
            values.push(*at);
        }
    }
    if let Some(rp) = &replay {
        values.extend(rp.rows.iter().map(|x| x.1));
    }
    let unit = scale(&values);
    // Probes step one unit around each bar: keep a unit no coarser than 10^-0 so they are distinct values.
    let goals = goals(&m, &claims, unit, &replay);

    let model = model(root)?;
    let header = format!(
        "/-\nWritten by `typeshi intent {intent_path}`: do not edit. Each claim of the intent is a theorem about the\nprogram as the compiler read it from {}. Figures are at 10^-{}.\nThe definitions and lemmas below are lean/WindowCount.lean's, without its cases.\n-/\n",
        intent.program,
        18 - unit.ilog10()
    );
    let tmp = std::env::temp_dir().join(format!("typeshi-intent-{}", std::process::id()));
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let check = |thms: &[(String, String, String)]| -> Result<(), String> {
        let f = tmp.join("Intent.lean");
        std::fs::write(&f, file(&header, &model, &m, unit, thms)).map_err(|e| e.to_string())?;
        lean_check(lean, &f)
    };
    // The proof agent: for each claim, the first proof Lean accepts; failing all, a counterexample Lean accepts.
    let mut kept: Vec<(String, String, String)> = vec![];
    for (text, g) in goals {
        let mut done = None;
        for t in &g.tries {
            let one = vec![(g.theorem.clone(), g.statement.clone(), t.clone())];
            if check(&one).is_ok() {
                done = Some(t.clone());
                break;
            }
        }
        if let Some(t) = done {
            kept.push((g.theorem.clone(), g.statement.clone(), t.clone()));
            verdicts.push(Verdict {
                claim: text,
                theorem: g.theorem,
                status: "proved".into(),
                by: t,
            });
            continue;
        }
        let refuted = g.refute.and_then(|(stmt, words)| {
            let name = format!("{}_refuted", g.theorem);
            let one = vec![(name.clone(), stmt.clone(), "by decide".to_string())];
            check(&one).is_ok().then_some((name, stmt, words))
        });
        match refuted {
            Some((name, stmt, words)) => {
                kept.push((name.clone(), stmt, "by decide".into()));
                verdicts.push(Verdict {
                    claim: text,
                    theorem: name,
                    status: "refuted".into(),
                    by: words,
                });
            }
            None => verdicts.push(Verdict {
                claim: text,
                theorem: g.theorem,
                status: "not proved".into(),
                by: "no proof the agent tried checked, and it found no counterexample".into(),
            }),
        }
    }
    let lean_text = file(&header, &model, &m, unit, &kept);
    // The whole file, every kept theorem together, must still check.
    {
        let f = tmp.join("Intent.lean");
        std::fs::write(&f, &lean_text).map_err(|e| e.to_string())?;
        lean_check(lean, &f).map_err(|e| format!("the kept theorems do not check together:\n{e}"))?;
    }
    let _ = std::fs::remove_dir_all(&tmp);
    let receipt = receipt(
        &intent,
        intent_path,
        &src,
        &program_src,
        &r,
        &lean_text,
        lean,
        &verdicts,
        &replay,
    );
    Ok(Outcome {
        lean: lean_text,
        receipt,
        verdicts,
    })
}

#[allow(clippy::too_many_arguments)]
fn receipt(
    intent: &Intent,
    intent_path: &str,
    intent_src: &str,
    program_src: &str,
    r: &Rule,
    lean_text: &str,
    lean: &str,
    verdicts: &[Verdict],
    replay: &Option<Replay>,
) -> String {
    let meets = verdicts.iter().all(|v| v.status == "proved");
    let claims: Vec<String> = verdicts
        .iter()
        .map(|v| {
            format!(
                "    {{\"claim\": {}, \"theorem\": {}, \"status\": {}, \"by\": {}}}",
                json_string(&v.claim),
                json_string(&v.theorem),
                json_string(&v.status),
                json_string(&v.by)
            )
        })
        .collect();
    let version = lean_version(lean);
    let replay = match replay {
        Some(rp) => format!(
            "  \"replay\": {{\"data_sha256\": {}, \"rows\": {}, \"days\": {}, \"through\": {}}},\n",
            json_string(&rp.data_sha256),
            rp.rows.len(),
            rp.counts.len(),
            json_string(&civil_from_days(rp.today))
        ),
        None => String::new(),
    };
    format!(
        "{{\n  \"receipt\": \"typeshi-intent/1\",\n  \"ticker\": {},\n  \"verdict\": {},\n  \"program\": {{\"path\": {}, \"sha256\": {}, \"rule_hash\": {}, \"code_hash\": {}}},\n  \"intent\": {{\"path\": {}, \"sha256\": {}}},\n  \"proof\": {{\"lean\": {}, \"sha256\": {}, \"kernel\": \"Lean 4, core only; rerun `lean` on the file to check every theorem below\"}},\n{replay}  \"compiler\": {},\n  \"claims\": [\n{}\n  ]\n}}\n",
        json_string(&intent.ticker),
        json_string(if meets { "meets its intent" } else { "does not meet its intent" }),
        json_string(&intent.program),
        json_string(&hex(&sha256(program_src.as_bytes()))),
        json_string(&r.hash()),
        json_string(&r.code_hash()),
        json_string(intent_path),
        json_string(&hex(&sha256(intent_src.as_bytes()))),
        json_string(&version),
        json_string(&hex(&sha256(lean_text.as_bytes()))),
        json_string(&format!("typeshi {}", env!("CARGO_PKG_VERSION"))),
        claims.join(",\n")
    )
}

/// Where `typeshi intent rules/x.intent --write` puts its files: `rules/x/Intent.lean` and `rules/x/receipt.json`.
pub fn out_dir(intent_path: &str) -> PathBuf {
    let p = Path::new(intent_path);
    p.with_extension("")
}
