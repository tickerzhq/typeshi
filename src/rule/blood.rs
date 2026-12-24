//! `--emit blood`: a daily `count rows where ...` rule as a Blood program (blood-lang.org, v0.0.22).
//!
//! Blood gets the counting itself: the filter, the window and the days the Rust counter prints. Reading the
//! source stays in typeshi: `typeshi count rule.shi data --emit rows` writes the rows as `day figure` lines, day
//! numbers since 1970-01-01 and figures as integers at 10^-6, sorted by day, the same rows lean/WindowCount.lean
//! starts from. The program carries a refinement type for its window, a postcondition on every count, a property
//! test for each monotonicity theorem of lean/WindowCount.lean, and a test on rows whose answer the Rust counter
//! gave, so `blood test` checks the same claims Lean proves.

use super::{figure_rows, Cmp, Rule};

/// Figures go to Blood at 10^-6, in an i64.
const SCALE: i128 = 1_000_000_000_000;

fn at6(v: i128) -> Result<i64, String> {
    if v % SCALE != 0 {
        return Err(format!(
            "the figure {} has more than 6 decimal places: Blood reads figures at 10^-6",
            crate::intent::shown(v)
        ));
    }
    i64::try_from(v / SCALE).map_err(|_| format!("the figure {} is too large for Blood's i64", crate::intent::shown(v)))
}

fn supported(r: &Rule) -> Result<(), String> {
    if !r.count_rows || !matches!(r.cadence, super::Cadence::Day) || r.vintage.is_some() || r.still_filling != 0 {
        return Err(
            "--emit blood writes a daily `count rows` rule with no vintage and `still_filling 0` for now".into(),
        );
    }
    Ok(())
}

/// `day figure` lines for the Blood program: what `typeshi count ... --emit rows` prints.
pub fn rows(r: &Rule, text: &str) -> Result<String, String> {
    supported(r)?;
    let mut out = String::new();
    for (day, v) in figure_rows(r, text)? {
        out.push_str(&format!("{day} {}\n", at6(v)?));
    }
    Ok(out)
}

fn holds(op: Option<Cmp>, v: i64, at: i64) -> bool {
    match op {
        None => true,
        Some(op) => op.holds(i128::from(v), i128::from(at)),
    }
}

/// The rows-level counter, as lean/WindowCount.lean's `counter` defines it and the Blood program computes it:
/// rows before `today`, each day read, and its count over the window unless the window starts before the first
/// day read. Rows sorted by day.
pub fn counter(op: Option<Cmp>, at: i64, n: u32, today: i64, rows: &[(i64, i64)]) -> Vec<(i64, i64)> {
    let mut days: Vec<(i64, i64)> = vec![];
    for &(d, v) in rows.iter().filter(|r| r.0 < today) {
        let hit = i64::from(holds(op, v, at));
        match days.last_mut() {
            Some(last) if last.0 == d => last.1 += hit,
            _ => days.push((d, hit)),
        }
    }
    let Some(&(first, _)) = days.first() else { return vec![] };
    days.iter()
        .filter(|(d, _)| first <= d - i64::from(n) + 1)
        .map(|&(d, _)| {
            (
                d,
                days.iter()
                    .filter(|x| d - i64::from(n) < x.0 && x.0 <= d)
                    .map(|x| x.1)
                    .sum(),
            )
        })
        .collect()
}

fn cmp_blood(op: Option<Cmp>) -> &'static str {
    match op {
        None => "true",
        Some(Cmp::AtLeast) => "figure >= bar",
        Some(Cmp::MoreThan) => "figure > bar",
        Some(Cmp::AtMost) => "figure <= bar",
        Some(Cmp::LessThan) => "figure < bar",
        Some(Cmp::Exactly) => "figure == bar",
    }
}

/// The Blood program for a rule. `from_file` is the .shi path it was written from.
pub fn blood(r: &Rule, from_file: &str) -> Result<String, String> {
    supported(r)?;
    let op = r.filter.as_ref().map(|f| f.op);
    let bar = match &r.filter {
        Some(f) => at6(f.at)?,
        None => 0,
    };
    let n = r.window.unwrap_or(1);
    let ns = r.ticker.to_lowercase();
    // A small case whose answer comes from the Rust counter: two weeks of rows around the bar, with a gap.
    let step = 1_000_000i64;
    let case: Vec<(i64, i64)> = (0..14i64)
        .filter(|d| *d != 9)
        .flat_map(|d| (0..3).map(move |k| (20800 + d, bar + (k - 1) * step * ((d % 3) + 1))))
        .collect();
    let want = counter(op, bar, n, 20814, &case);
    let case_rows: Vec<String> = case
        .iter()
        .map(|(d, v)| format!("Row {{ day: {d}, figure: {v} }}"))
        .collect();
    let want_text: String = want.iter().map(|(d, c)| format!("{d} {c}\\n")).collect();
    let higher = match op {
        Some(Cmp::AtLeast | Cmp::MoreThan) => {
            "\ntest \"a higher bar never counts more\" (seed: u64, mut random: std.Tape) {\n    let rows = random_rows(mut random)\n    let d = random.pick(30).to_i64()\n    let lift = random.pick(5000000).to_i64()\n    assert count_at(rows, bar() + lift, window(), d) <= count_at(rows, bar(), window(), d)\n}\n"
        }
        Some(Cmp::AtMost | Cmp::LessThan) => {
            "\ntest \"a higher bar never counts less\" (seed: u64, mut random: std.Tape) {\n    let rows = random_rows(mut random)\n    let d = random.pick(30).to_i64()\n    let lift = random.pick(5000000).to_i64()\n    assert count_at(rows, bar() + lift, window(), d) >= count_at(rows, bar(), window(), d)\n}\n"
        }
        _ => "",
    };
    Ok(format!(
        r#"// {ns}.blood: ${ticker} version {version}, written by typeshi from {from_file}. Do not edit:
// `typeshi rule {from_file} --emit blood` rewrites it. Rule hash {hash}.
// Input: `typeshi count {from_file} data.json --emit rows`, one `day figure` line per row, sorted by day.
// Run: `blood run {ns}.main rows.txt <today as a day number>`. Prints `day count` for each day the Rust
// counter prints. Written to Blood 0.0.22's documented syntax (skills/blood/SKILL.md).
namespace {ns}

/// A window holds 1 to 3660 days, as typeshi allows.
pub type Window = u64 where self >= 1 && self <= 3660

/// One row: its day since 1970-01-01 and its figure at 10^-6.
@derive(Copy, Eq, Show) pub struct Row {{ day: i64, figure: i64 }}

/// The bar, at 10^-6 ({constant}).
pub fn bar() -> i64 {{ {bar} }}

/// The window, in days.
pub fn window() -> Window {{ {n} }}

/// Whether a figure counts: {words}.
pub fn passes(figure: i64, bar: i64) -> bool {{ {cmp} }}

/// The rows that pass in the window of `n` days ending on day `d`: the half-open range (d - n, d].
pub fn count_at(rows: Vec<Row>, bar: i64, n: Window, d: i64) -> i64 ensures {{ r => r >= 0 && r <= rows.len().to_i64() }} {{
    let total: i64 = 0
    for r in rows {{
        if r.day > d - n.to_i64() && r.day <= d && passes(r.figure, bar) {{ total += 1 }}
    }}
    total
}}

/// What the counters print: each day read before `today`, with its count over the window, unless the window
/// starts before the first day read. `rows` are sorted by day.
pub fn counter(rows: Vec<Row>, bar: i64, n: Window, today: i64) -> str {{
    let days: Vec<i64> = []
    let hits: Vec<i64> = []
    let cur_day: i64 = 0
    let cur_hits: i64 = 0
    let open = false
    for r in rows {{
        if r.day < today {{
            if open && r.day != cur_day {{
                days.push(cur_day)
                hits.push(cur_hits)
                cur_hits = 0
            }}
            cur_day = r.day
            open = true
            if passes(r.figure, bar) {{ cur_hits += 1 }}
        }}
    }}
    if open {{
        days.push(cur_day)
        hits.push(cur_hits)
    }}
    let out = ""
    if days.is_empty() {{ return out }}
    let w = n.to_i64()
    for i in 0..days.len() {{
        let d = days[i]
        if days[0] <= d - w + 1 {{
            let total = loop (j: u64 = i + 1, acc: i64 = 0) {{
                if j == 0 {{ break acc }}
                if days[j - 1] <= d - w {{ break acc }}
                continue(j - 1, acc + hits[j - 1])
            }}
            out.push("$d $total\n")
        }}
    }}
    out
}}

/// `day figure` lines.
pub fn parse(text: str) -> Vec<Row> fails {{ std.Malformed, std.Overflow, std.NotFound }} {{
    let rows: Vec<Row> = []
    for line in text.lines() {{
        let l = line.trim()
        if !l.is_empty() {{
            let kv = l.split_once(" ")?
            rows.push(Row {{ day: std.num.parse_i64(kv.before.trim())?, figure: std.num.parse_i64(kv.after.trim())? }})
        }}
    }}
    rows
}}

pub fn main() fails {{ std.sys.IoError, std.Malformed, std.Overflow, std.NotFound }} {{
    provide {{ std.sys.Host }} {{
        let a = std.os.args()
        let text = std.sys.Fs.read_text(a[0])?
        let today = std.num.parse_i64(a[1].trim())?
        std.sys.Stdio.write_out(counter(parse(text)?, bar(), window(), today))?
    }}
}}

fn random_rows(mut random: std.Tape) -> Vec<Row> {{
    let rows: Vec<Row> = []
    for i in 0..40u64 {{
        rows.push(Row {{ day: random.pick(30).to_i64(), figure: bar() - 5000000 + random.pick(10000000).to_i64() }})
    }}
    rows
}}

test "agrees with the Rust counter on two weeks with a gap" {{
    let rows: Vec<Row> = [{case_rows}]
    assert counter(rows, bar(), window(), 20814) == "{want_text}"
}}

test "a longer window never counts less" (seed: u64, mut random: std.Tape) {{
    let rows = random_rows(mut random)
    let d = random.pick(30).to_i64()
    assert count_at(rows, bar(), window(), d) <= count_at(rows, bar(), 3660, d)
}}
{higher}"#,
        ticker = r.ticker,
        version = r.version,
        hash = r.hash(),
        constant = r
            .filter
            .as_ref()
            .map(|f| f.constant.clone())
            .unwrap_or_else(|| "every row counts".into()),
        words = r
            .filter
            .as_ref()
            .map(|f| f.words())
            .unwrap_or_else(|| "every row".into()),
        cmp = cmp_blood(op),
        case_rows = case_rows.join(", "),
    ))
}
