//! `no_cap`: one counting rule, written once, compiled to everything that has to agree on it.
//!
//! A Tickerz index is a number counted under a public rule: where the data comes from, how it is
//! counted, when a period closes, what counts as final, and how a market settles on it. Today that
//! rule lives in four places that can drift apart: the words a reader sees, the code that counts,
//! the recount anyone can run, and the contract that settles. A `no_cap` block is the one source
//! for all four:
//!
//! - `--emit json`: the rule as canonical JSON (`tickerz-rule/1`), and `--emit hash` its sha256,
//!   the hash the Solana feed holds and a signed report names, itself or inside its own rule (`typeshi_rule_sha256`);
//! - `--emit text`: the rule in plain English, for an auditor or a venue's rulebook;
//! - `--emit ts`: the counter, a dependency-free TypeScript module, for the site and the recount;
//! - `--emit anchor`: an Anchor program that settles a market on the feed only while the feed's
//!   rule hash is this rule's hash, and only on a final print;
//! - `tock count`: the same rule run by this compiler, a second counter written apart from
//!   the TypeScript one, so the two can check each other on real data.
//!
//! Every sentence in the rule text is generated from what the counter does, so the words cannot
//! say one thing while the code does another. Where the author's own sentence (`counts`) states a
//! fact the code also decides (the weekday a week ends, seasonal adjustment), SHI009 refuses a
//! mismatch.
//!
//! ```text
//! no_cap LAYOFFS {
//!     version 1 from "2026-10-07";
//!     counts "People filing a first claim ... The week ends Saturday.";
//!     read csv "https://oui.doleta.gov/unemploy/csv/ar539.csv" {
//!         one_row_per "state" = st;
//!         period week ending saturday = rptdate;
//!         value "initial claims" = c3;
//!     }
//!     sum over 53 "jurisdictions";
//!     ...
//! }
//! ```
//!
//! The full grammar is in `docs/rules.md`.

pub mod blood;
mod bls;
mod vintage;
mod window;

pub(crate) use vintage::dated;
pub use vintage::{count_copies, Copy, Reading, Vintage, VINTAGE_REQUIRED_FROM};
pub use window::{Cmp, Filter, MAX_WINDOW};

use crate::diag::Diag;
use proc_macro2::{Delimiter, Span, TokenStream, TokenTree};
use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt::Write as _;

/// The Tickerz oracle program on Solana (mainnet, devnet and local), which holds one feed per ticker.
pub const TICKERZ_ORACLE: &str = "838cdWMpb2WeAT4stt7rgaBcwEcJh5ziS9P9RKLeTw7o";

/// The sentence every Tickerz rule ends its revision policy with.
const NEVER_EDITED: &str =
    "A print is never edited: a correction is a new signed report that names the one it corrects.";
const ROW_LIMIT_ERROR: &str = "source_row_limit_reached";
/// `count rows` by month or week over a file with rows on other days: the file is refused, see `keyed_day`.
const OTHER_DAY_ERROR: &str = "source_row_on_another_day";

const DAYS: [&str; 7] = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
];

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Cadence {
    /// A week keyed by the day it ends on, 0 Sunday to 6 Saturday.
    Week(u8),
    Day,
    Month,
}

#[derive(Debug, Clone)]
pub struct Column {
    /// What the column holds, in words: "state", "initial claims".
    pub label: String,
    /// The header name in the file, matched without regard to case.
    pub name: String,
}

#[derive(Debug, Clone)]
pub struct Rule {
    pub ticker: String,
    pub version: u32,
    pub from: String,
    pub rulebook: String,
    pub counts: String,
    pub unit: (String, String),
    pub decimals: u8,
    pub grade: String,
    pub source_name: String,
    pub source_page: String,
    pub source_terms: String,
    pub rights_status: String,
    pub rights_url: String,
    pub rights_clause: String,
    pub rights_checked: String,
    pub file: String,
    /// A single monthly series with a compiler-checked transform and release.
    bls: Option<bls::Series>,
    /// The file is a JSON document, not a CSV: the columns are object fields, found by exact name.
    pub json: bool,
    /// Where the array of row objects sits in a JSON document: one object key per step. Empty means the
    /// document is the array.
    pub rows_at: Vec<String>,
    /// Refuse a response containing this many rows or more because it may be capped.
    pub row_limit: Option<u32>,
    pub row: Column,
    pub period: Column,
    pub cadence: Cadence,
    pub value: Column,
    /// `sum over N "group"`: N members, all of which must be in before a period closes.
    pub members: u32,
    pub group: String,
    /// `count rows;`: the number is how many rows the period has, not a sum of one figure per member.
    pub count_rows: bool,
    /// `count rows where "label" >= N`: only rows whose figure passes count. None counts every row.
    pub filter: Option<Filter>,
    /// `count rows ... over N days`: each period's number is the count over the N periods ending with it.
    pub window: Option<u32>,
    pub seasonally_adjusted: bool,
    pub still_filling: u32,
    pub lands_days: u32,
    /// Preserve the declared word in the canonical revision text, including older `1 days` rules.
    pub lands_singular: bool,
    pub publisher: String,
    pub all_in: u32,
    /// The oracle program a market settles through, when the rule says how a market settles.
    pub settle_on: Option<String>,
    /// Which version of a number that can be revised the rule uses. None when the rule never says.
    pub vintage: Option<Vintage>,
}

fn err(span: Span, width: usize, msg: impl Into<String>, label: impl Into<String>) -> Diag {
    let s = span.start();
    Diag::error(msg, s.line, s.column, width, label)
}

fn drift(span: Span, width: usize, msg: impl Into<String>, label: impl Into<String>, help: &str) -> Diag {
    err(span, width, msg, label)
        .with_code("SHI009")
        .with_help(help.to_string())
}

fn string_of(t: Option<&TokenTree>) -> Option<String> {
    match t {
        Some(TokenTree::Literal(l)) => syn::parse_str::<syn::LitStr>(&l.to_string()).ok().map(|s| s.value()),
        _ => None,
    }
}

fn ident_of(t: Option<&TokenTree>) -> Option<String> {
    match t {
        Some(TokenTree::Ident(i)) => Some(i.to_string()),
        _ => None,
    }
}

fn int_of(t: Option<&TokenTree>) -> Option<u32> {
    match t {
        Some(TokenTree::Literal(l)) => l.to_string().replace('_', "").parse().ok(),
        _ => None,
    }
}

fn is_punct(t: Option<&TokenTree>, c: char) -> bool {
    matches!(t, Some(TokenTree::Punct(p)) if p.as_char() == c)
}

/// Statements in a brace body: each runs to a `;`, or ends with a `{ ... }` block.
fn statements(g: &proc_macro2::Group) -> Vec<Vec<TokenTree>> {
    let mut out = vec![];
    let mut cur: Vec<TokenTree> = vec![];
    for t in g.stream() {
        let ends_block = matches!(&t, TokenTree::Group(x) if x.delimiter() == Delimiter::Brace);
        if is_punct(Some(&t), ';') {
            if !cur.is_empty() {
                out.push(std::mem::take(&mut cur));
            }
            continue;
        }
        cur.push(t);
        if ends_block {
            out.push(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

fn words(s: &[TokenTree]) -> Vec<String> {
    s.iter().map(|t| t.to_string()).collect()
}

fn is_date(s: &str) -> bool {
    let b = s.as_bytes();
    s.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && s.chars()
            .enumerate()
            .all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit())
}

fn valid_ticker(t: &str) -> bool {
    (2..=20).contains(&t.len())
        && t.chars()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '.')
}

/// Parse and check one `no_cap TICKER { ... }` item (its tokens, starting at the keyword).
pub fn check_item(b: &[TokenTree]) -> (Option<Rule>, Vec<Diag>) {
    let mut diags = vec![];
    let kw = b.first().map(|t| t.span()).unwrap_or_else(Span::call_site);
    let (Some(ticker), Some(TokenTree::Group(body))) = (ident_of(b.get(1)), b.get(2)) else {
        diags.push(err(
            kw,
            6,
            "a no_cap rule needs a ticker and a body.",
            "write `no_cap LAYOFFS { ... }`",
        ));
        return (None, diags);
    };
    if !valid_ticker(&ticker) {
        diags.push(err(
            b[1].span(),
            ticker.len(),
            format!("`{ticker}` can't be a ticker."),
            "2 to 20 of A-Z, 0-9 and `.`, the way the Solana feed stores it",
        ));
    }
    let mut r = Rule {
        ticker,
        version: 0,
        from: String::new(),
        rulebook: String::new(),
        counts: String::new(),
        unit: (String::new(), String::new()),
        decimals: 0,
        grade: String::new(),
        source_name: String::new(),
        source_page: String::new(),
        source_terms: String::new(),
        rights_status: String::new(),
        rights_url: String::new(),
        rights_clause: String::new(),
        rights_checked: String::new(),
        file: String::new(),
        bls: None,
        json: false,
        rows_at: vec![],
        row_limit: None,
        row: Column {
            label: String::new(),
            name: String::new(),
        },
        period: Column {
            label: String::new(),
            name: String::new(),
        },
        cadence: Cadence::Day,
        value: Column {
            label: String::new(),
            name: String::new(),
        },
        members: 0,
        group: String::new(),
        count_rows: false,
        filter: None,
        window: None,
        seasonally_adjusted: true,
        still_filling: 0,
        lands_days: 0,
        lands_singular: false,
        publisher: String::new(),
        all_in: 0,
        settle_on: None,
        vintage: None,
    };
    let mut open_when_over: Option<String> = None;
    let mut window_unit: Option<String> = None;
    let mut seen: Vec<&'static str> = vec![];
    let mut spans: BTreeMap<&'static str, Span> = BTreeMap::new();
    let bad = |s: &[TokenTree], what: &str, diags: &mut Vec<Diag>| {
        let sp = s.first().map(|t| t.span()).unwrap_or(kw);
        diags.push(err(
            sp,
            s.first().map(|t| t.to_string().len()).unwrap_or(1),
            format!("this isn't a rule statement: `{}`.", words(s).join(" ")),
            what.to_string(),
        ));
    };
    for s in statements(body) {
        let head = ident_of(s.first()).unwrap_or_default();
        let w = words(&s);
        let ws: Vec<&str> = w.iter().map(|x| x.as_str()).collect();
        let key: &'static str = match head.as_str() {
            "version" => {
                match (int_of(s.get(1)), ws.get(2), string_of(s.get(3))) {
                    (Some(v), Some(&"from"), Some(d)) if v > 0 && is_date(&d) => {
                        r.version = v;
                        r.from = d;
                    }
                    _ => bad(&s, "write `version 1 from \"2026-10-07\";`", &mut diags),
                }
                "version"
            }
            "rulebook" => {
                match string_of(s.get(1)) {
                    Some(x) => r.rulebook = x,
                    None => bad(&s, "write `rulebook \"Rulebook v0.2, 2026-10-04\";`", &mut diags),
                }
                "rulebook"
            }
            "counts" => {
                match string_of(s.get(1)) {
                    Some(x) => r.counts = x,
                    None => bad(
                        &s,
                        "write `counts \"what the number counts, in one or two plain sentences\";`",
                        &mut diags,
                    ),
                }
                "counts"
            }
            "unit" => {
                match (string_of(s.get(1)), string_of(s.get(2))) {
                    (Some(a), Some(b)) => r.unit = (a, b),
                    _ => bad(
                        &s,
                        "write `unit \"claim\" \"claims\";`, singular then plural",
                        &mut diags,
                    ),
                }
                "unit"
            }
            "decimals" => {
                match int_of(s.get(1)) {
                    Some(d) if d <= 12 => r.decimals = d as u8,
                    _ => bad(
                        &s,
                        "write `decimals 0;` (at most 12, as the feed stores it)",
                        &mut diags,
                    ),
                }
                "decimals"
            }
            "grade" => {
                match ws.get(1) {
                    Some(g) if ["reference", "candidate", "display"].contains(g) => r.grade = g.to_string(),
                    _ => bad(
                        &s,
                        "write `grade reference;`, `grade candidate;` or `grade display;`",
                        &mut diags,
                    ),
                }
                "grade"
            }
            "source" => {
                match (string_of(s.get(1)), s.get(2)) {
                    (Some(name), Some(TokenTree::Group(g))) if g.delimiter() == Delimiter::Brace => {
                        r.source_name = name;
                        for i in statements(g) {
                            match (ident_of(i.first()).as_deref(), string_of(i.get(1))) {
                                (Some("page"), Some(x)) => r.source_page = x,
                                (Some("terms"), Some(x)) => r.source_terms = x,
                                _ => bad(&i, "a source holds `page \"...\";` and `terms \"...\";`", &mut diags),
                            }
                        }
                    }
                    _ => bad(
                        &s,
                        "write `source \"its name\" { page \"...\"; terms \"...\"; }`",
                        &mut diags,
                    ),
                }
                "source"
            }
            "rights" => {
                match (ws.get(1), s.get(2)) {
                    (Some(st), Some(TokenTree::Group(g)))
                        if ["clean", "consent_needed", "blocked"].contains(st) && g.delimiter() == Delimiter::Brace =>
                    {
                        r.rights_status = st.to_string();
                        for i in statements(g) {
                            match (ident_of(i.first()).as_deref(), string_of(i.get(1))) {
                                (Some("terms_page"), Some(x)) => r.rights_url = x,
                                (Some("clause"), Some(x)) => r.rights_clause = x,
                                (Some("read_on"), Some(x)) if is_date(&x) => r.rights_checked = x,
                                _ => bad(
                                    &i,
                                    "rights hold `terms_page \"...\";`, `clause \"...\";` and `read_on \"2026-10-07\";`",
                                    &mut diags,
                                ),
                            }
                        }
                    }
                    _ => bad(
                        &s,
                        "write `rights clean { ... }` (or consent_needed, blocked)",
                        &mut diags,
                    ),
                }
                "rights"
            }
            "read" => {
                match (ws.get(1), string_of(s.get(2)), s.get(3)) {
                    (Some(&"bls"), Some(id), Some(TokenTree::Group(g)))
                        if g.delimiter() == Delimiter::Brace && s.len() == 4 =>
                    {
                        match bls::Series::parse(&r.ticker, &id, g) {
                            Ok(spec) => {
                                r.bls = Some(spec);
                                r.file = bls::API.into();
                                r.json = true;
                                r.rows_at = vec!["Results".into(), "series".into()];
                                r.row.name = "seriesID".into();
                                r.value.name = "value".into();
                                r.period.name = "year,period".into();
                                r.cadence = Cadence::Month;
                                r.members = 1;
                                r.all_in = 1;
                                spans.insert("bls", s[0].span());
                            }
                            Err(why) => diags.push(drift(
                                s[0].span(),
                                4,
                                why,
                                "in this BLS read",
                                "see the monthly rules in docs/rules.md",
                            )),
                        }
                    }
                    (Some(&fmt), Some(url), Some(TokenTree::Group(g)))
                        if (fmt == "csv" || fmt == "json") && g.delimiter() == Delimiter::Brace =>
                    {
                        r.file = url;
                        r.json = fmt == "json";
                        // A column is named by a bare word or, for a field with a dash or a capital, a string.
                        let col = |t: Option<&TokenTree>| ident_of(t).or_else(|| string_of(t));
                        for i in statements(g) {
                            let iw = words(&i);
                            let iws: Vec<&str> = iw.iter().map(|x| x.as_str()).collect();
                            match iws.first().copied() {
                                Some("rows") if r.json => match (ident_of(i.get(1)).as_deref(), string_of(i.get(2)), i.len()) {
                                    (Some("at"), Some(path), 3) if !path.is_empty() && path.split('.').all(|k| !k.is_empty()) => {
                                        r.rows_at = path.split('.').map(str::to_string).collect();
                                    }
                                    _ => bad(&i, "write `rows at \"data.items\";`: object keys joined by dots, down to the array of rows. Leave the line out when the document is the array", &mut diags),
                                },
                                Some("row_limit") => match (int_of(i.get(1)), i.len(), r.row_limit) {
                                    (Some(limit), 2, None) if limit > 0 => r.row_limit = Some(limit),
                                    (_, _, Some(_)) => bad(&i, "write `row_limit` only once", &mut diags),
                                    _ => bad(&i, "write `row_limit 1000;` with a positive whole number", &mut diags),
                                },
                                Some("one_row_per") => match (string_of(i.get(1)), is_punct(i.get(2), '='), col(i.get(3))) {
                                    (Some(l), true, Some(c)) => r.row = Column { label: l, name: c },
                                    _ => bad(&i, "write `one_row_per \"state\" = st;`", &mut diags),
                                },
                                Some("value") => match (string_of(i.get(1)), is_punct(i.get(2), '='), col(i.get(3))) {
                                    (Some(l), true, Some(c)) => r.value = Column { label: l, name: c },
                                    _ => bad(&i, "write `value \"initial claims\" = c3;`", &mut diags),
                                },
                                Some("period") => match iws.as_slice() {
                                    ["period", "week", "ending", day, "=", c] if DAYS.contains(day) => {
                                        r.cadence = Cadence::Week(DAYS.iter().position(|d| d == day).unwrap_or(6) as u8);
                                        r.period = Column { label: "week".into(), name: col(i.get(5)).unwrap_or_else(|| c.to_string()) };
                                    }
                                    ["period", "day", "=", c] => {
                                        r.cadence = Cadence::Day;
                                        r.period = Column { label: "day".into(), name: col(i.get(3)).unwrap_or_else(|| c.to_string()) };
                                    }
                                    ["period", "month", "=", c] => {
                                        r.cadence = Cadence::Month;
                                        r.period = Column { label: "month".into(), name: col(i.get(3)).unwrap_or_else(|| c.to_string()) };
                                    }
                                    _ => bad(&i, "write `period week ending saturday = rptdate;` (or `period day = col;`, `period month = col;`)", &mut diags),
                                },
                                _ if r.json => bad(&i, "a json read holds `rows at`, `row_limit`, `one_row_per`, `period` and `value`", &mut diags),
                                _ => bad(&i, "a csv read holds `row_limit`, `one_row_per`, `period` and `value`", &mut diags),
                            }
                        }
                    }
                    _ => bad(
                        &s,
                        "write `read csv \"https://...\" { ... }` (or `read json`)",
                        &mut diags,
                    ),
                }
                "read"
            }
            "sum" => {
                match (ws.get(1), int_of(s.get(2)), string_of(s.get(3))) {
                    (Some(&"over"), Some(n), Some(g)) if n > 0 => {
                        r.members = n;
                        r.group = g;
                    }
                    _ => bad(&s, "write `sum over 53 \"jurisdictions\";`", &mut diags),
                }
                "sum"
            }
            "count" if ws.get(1) == Some(&"rows") => {
                match window::parse(&w[2..]) {
                    Ok((filter, win)) => {
                        r.count_rows = true;
                        if let Some((label, op, constant)) = filter {
                            let at = exact(&constant).unwrap_or_default();
                            r.filter = Some(Filter {
                                label,
                                op,
                                constant,
                                at,
                            });
                            spans.insert("filter", s[2].span());
                        }
                        if let Some((n, unit)) = win {
                            r.window = Some(n);
                            window_unit = Some(unit);
                            spans.insert("window", s[0].span());
                        }
                    }
                    Err(why) => bad(&s, &why, &mut diags),
                }
                "sum"
            }
            "count" => {
                bad(
                    &s,
                    "write `count rows;`: the number is how many rows the period has",
                    &mut diags,
                );
                "sum"
            }
            "not" if ws == ["not", "seasonally_adjusted"] => {
                r.seasonally_adjusted = false;
                "seasonal"
            }
            "seasonally_adjusted" if ws.len() == 1 => {
                r.seasonally_adjusted = true;
                "seasonal"
            }
            "no" if ws == ["no", "rounding"] => "rounding",
            "still_filling" => {
                match int_of(s.get(1)) {
                    Some(n) => r.still_filling = n,
                    None => bad(
                        &s,
                        "write `still_filling 0;`: how many of the newest periods are left out as still filling in",
                        &mut diags,
                    ),
                }
                "still_filling"
            }
            "close" => {
                match s.get(1) {
                    Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Brace => {
                        let mut parts = 0;
                        for i in statements(g) {
                            let iw = words(&i);
                            let iws: Vec<&str> = iw.iter().map(|x| x.as_str()).collect();
                            match iws.as_slice() {
                                ["lands", "about", n, unit @ ("day" | "days"), "after", _] => match (n.parse::<u32>(), string_of(i.get(5))) {
                                    (Ok(n), Some(p)) if *unit == "days" || n == 1 => {
                                        r.lands_days = n;
                                        r.lands_singular = *unit == "day";
                                        r.publisher = p;
                                        parts |= 1;
                                    }
                                    _ => bad(&i, "write `lands about 1 day after \"...\";` or `lands about 10 days after \"...\";`", &mut diags),
                                },
                                ["open", "until", "all", n, "in"] => match n.parse::<u32>() {
                                    Ok(n) => {
                                        r.all_in = n;
                                        spans.insert("all_in", i[3].span());
                                        parts |= 2;
                                    }
                                    _ => bad(&i, "write `open until all 53 in;`", &mut diags),
                                },
                                ["open", "until", "the", p, "is", "over"] if ["day", "week", "month"].contains(p) => {
                                    open_when_over = Some(p.to_string());
                                    spans.insert("all_in", i[3].span());
                                    parts |= 2;
                                }
                                ["never", "lands", "=", ">", "void"] => parts |= 4,
                                ["corrections", "append"] => parts |= 8,
                                _ => bad(&i, "a close block holds `lands about N days after \"...\"`, `open until all N in` (or `open until the day is over`), `never lands => void` and `corrections append`", &mut diags),
                            }
                        }
                        if parts != 15 {
                            diags.push(err(
                                s[0].span(),
                                5,
                                "a close block must say when the data lands, when a period is complete, what happens if it never lands, and how corrections work.",
                                "add the missing line",
                            ));
                        }
                    }
                    _ => bad(&s, "write `close { ... }`", &mut diags),
                }
                "close"
            }
            "settle" => {
                match (ws.get(1), ws.get(2), string_of(s.get(3)), ws.get(4), ws.get(5)) {
                    (Some(&"on"), Some(&"solana"), Some(addr), Some(&"when"), Some(&"final")) if s.len() == 6 => {
                        r.settle_on = Some(addr);
                        spans.insert("settle", s[0].span());
                    }
                    _ => bad(
                        &s,
                        "write `settle on solana \"<oracle program>\" when final;`",
                        &mut diags,
                    ),
                }
                "settle"
            }
            "vintage" => {
                match Vintage::parse(ws.get(1).copied(), string_of(s.get(2)), s.len()) {
                    Some(v) => {
                        r.vintage = Some(v);
                        spans.insert("vintage", s[0].span());
                    }
                    None => bad(
                        &s,
                        "write `vintage first_published;`, `vintage as_of \"2026-12-31\";` (a real day) or `vintage latest;`",
                        &mut diags,
                    ),
                }
                "vintage"
            }
            _ => {
                bad(&s, "see docs/rules.md for every statement a rule may hold", &mut diags);
                continue;
            }
        };
        if key == "counts" {
            spans.insert("counts", s.get(1).map(|t| t.span()).unwrap_or(kw));
        }
        if seen.contains(&key) {
            diags.push(err(
                s[0].span(),
                head.len(),
                format!("`{head}` twice."),
                "a rule says each thing once",
            ));
        }
        seen.push(key);
    }
    for (need, how) in [
        ("version", "version 1 from \"2026-10-07\";"),
        ("rulebook", "rulebook \"...\";"),
        ("counts", "counts \"...\";"),
        ("unit", "unit \"claim\" \"claims\";"),
        ("decimals", "decimals 0;"),
        ("grade", "grade reference;"),
        ("source", "source \"...\" { page \"...\"; terms \"...\"; }"),
        (
            "rights",
            "rights clean { terms_page \"...\"; clause \"...\"; read_on \"...\"; }",
        ),
        (
            "read",
            "read csv \"...\" { one_row_per ...; period ...; value ...; } (or read json)",
        ),
        ("sum", "sum over 53 \"jurisdictions\"; (or count rows;)"),
        ("seasonal", "not seasonally_adjusted; (or seasonally_adjusted;)"),
        ("rounding", "no rounding;"),
        ("still_filling", "still_filling 0;"),
        ("close", "close { ... }"),
    ] {
        if r.bls.is_some() && matches!(need, "sum" | "seasonal" | "rounding" | "still_filling" | "close") {
            if seen.contains(&need) {
                diags.push(err(
                    kw,
                    6,
                    format!("the BLS release already defines `{need}`."),
                    "remove the extra statement",
                ));
            }
            continue;
        }
        if !seen.contains(&need) {
            diags.push(err(
                kw,
                6,
                format!("this rule never says `{need}`."),
                format!("add `{how}`"),
            ));
        }
    }
    if seen.contains(&"source") && (r.source_page.is_empty() || r.source_terms.is_empty()) {
        diags.push(err(
            kw,
            6,
            "the source needs a page and terms.",
            "a reader must be able to check both",
        ));
    }
    if seen.contains(&"rights")
        && (r.rights_url.is_empty() || r.rights_clause.is_empty() || r.rights_checked.is_empty())
    {
        diags.push(err(
            kw,
            6,
            "rights need the terms page, the clause word for word, and the day it was read.",
            "rights are quoted, never assumed",
        ));
    }
    if seen.contains(&"read") && r.period.name.is_empty() {
        diags.push(err(
            kw,
            6,
            "a read needs a `period`.",
            "say which column holds the period",
        ));
    }
    if seen.contains(&"read") && !r.count_rows && (r.row.name.is_empty() || r.value.name.is_empty()) {
        diags.push(err(
            kw,
            6,
            "a read needs `one_row_per`, `period` and `value`.",
            "say which column is which, or write `count rows;` to count the rows themselves",
        ));
    }
    if r.count_rows {
        if !r.row.name.is_empty() {
            diags.push(err(
                kw,
                6,
                "`count rows;` reads no member and no figure.",
                "drop `one_row_per`: each row counts once",
            ));
        }
        match &r.filter {
            None if !r.value.name.is_empty() => diags.push(err(
                kw,
                6,
                "`count rows;` reads no member and no figure, unless it filters on the figure.",
                "drop `value`, or write `count rows where \"<its label>\" >= 70;`",
            )),
            Some(f) if r.value.name.is_empty() => diags.push(err(
                spans.get("filter").copied().unwrap_or(kw),
                5,
                format!("the filter compares \"{}\", but the read names no figure.", f.label),
                format!("add `value \"{}\" = <column>;` to the read", f.label),
            )),
            Some(f) if f.label != r.value.label => diags.push(err(
                spans.get("filter").copied().unwrap_or(kw),
                5,
                format!(
                    "the filter compares \"{}\", but the read's figure is \"{}\".",
                    f.label, r.value.label
                ),
                "name the read's `value` label, so the column it compares is the one the read binds",
            )),
            _ => {}
        }
        if let (Some(n), Some(unit)) = (r.window, &window_unit) {
            if !window::unit_ok(&r.cadence, n, unit) {
                diags.push(err(
                    spans.get("window").copied().unwrap_or(kw),
                    5,
                    format!(
                        "a window over {n} {unit}, but the rule's period is a {}.",
                        r.cadence_name()
                    ),
                    format!(
                        "write `over {}`: a window is counted in the rule's own periods",
                        window::window_words(&r, n)
                    ),
                ));
            }
        }
        if (r.filter.is_some() || r.window.is_some()) && r.vintage.is_some() {
            diags.push(err(
                spans.get("vintage").copied().unwrap_or(kw),
                7,
                "a filter or a window can't be combined with a `vintage` yet.",
                "count the rule over one copy of the source, or drop the filter and the window",
            ));
        }
        if seen.contains(&"decimals") && r.decimals != 0 {
            diags.push(err(kw, 6, "a count of rows is a whole number.", "write `decimals 0;`"));
        }
        if r.all_in != 0 {
            diags.push(err(
                spans.get("all_in").copied().unwrap_or(kw),
                1,
                "there is no member list to wait for when rows are counted.",
                "write `open until the day is over;` (or the week, or the month)",
            ));
        }
        match &open_when_over {
            Some(p) if p == r.cadence_name() => {}
            Some(p) => diags.push(err(
                spans.get("all_in").copied().unwrap_or(kw),
                1,
                format!(
                    "the rule closes when the {p} is over, but its period is a {}.",
                    r.cadence_name()
                ),
                "name the same period the read does",
            )),
            None => {}
        }
    } else if open_when_over.is_some() {
        diags.push(err(
            spans.get("all_in").copied().unwrap_or(kw),
            1,
            "`open until the day is over` is for a rule that counts rows.",
            "a sum waits for its members: write `open until all N in;`",
        ));
    }
    if diags.iter().any(|d| d.is_error()) {
        return (None, diags);
    }
    diags.extend(drift_checks(&r, &spans, kw));
    if diags.iter().any(|d| d.is_error()) {
        return (None, diags);
    }
    (Some(r), diags)
}

/// SHI009: the rule's own words and its code disagree.
fn drift_checks(r: &Rule, spans: &BTreeMap<&'static str, Span>, kw: Span) -> Vec<Diag> {
    let mut d = vec![];
    let counts_span = spans.get("counts").copied().unwrap_or(kw);
    let lower = r.counts.to_lowercase();
    if r.bls.is_some_and(|spec| !spec.valid_fields(r)) {
        d.push(drift(
            spans.get("bls").copied().unwrap_or(kw),
            4,
            "the series page, unit or decimal places disagree with this BLS read.",
            "check the series id and precision",
            "payroll changes use whole jobs, rates and price changes use one decimal in percent",
        ));
    }
    if let Cadence::Week(end) = r.cadence {
        for (i, day) in DAYS.iter().enumerate() {
            if i as u8 != end && lower.contains(day) {
                d.push(drift(
                    counts_span,
                    1,
                    format!(
                        "the rule says the week ends {}, the code ends it on {}.",
                        cap(day),
                        cap(DAYS[end as usize])
                    ),
                    "these words and the `period` line can't both be true",
                    "make the sentence and `period week ending ...` name the same day",
                ));
            }
        }
    }
    // A filter's bar and a window's length are facts the code decides: the sentence has to say them.
    if let Some(f) = &r.filter {
        if !says_number(&lower, &f.constant) {
            d.push(drift(
                counts_span,
                1,
                format!(
                    "the rule counts rows {}, but the sentence never says {}.",
                    f.words(),
                    f.constant
                ),
                "these words leave out the bar the code compares with",
                &format!("say `{} {}` in the sentence", f.op.words(), f.constant),
            ));
        }
    }
    if let Some(n) = r.window {
        let span = window::window_words(r, n);
        // `7 days` must be a number of its own: "17 days" names another window.
        if !says_number(&lower, &span) {
            d.push(drift(
                counts_span,
                1,
                format!("each number counts the {span} ending with its period, but the sentence never says {span}."),
                "these words leave out the window the code counts over",
                &format!("say `in the {span} ending that {}` in the sentence", r.cadence_name()),
            ));
        }
    }
    let says_not = lower.contains("not seasonally adjusted");
    let says_sa = lower
        .replace("not seasonally adjusted", "")
        .contains("seasonally adjusted");
    if !r.seasonally_adjusted && says_sa {
        d.push(drift(
            counts_span,
            1,
            "the rule says seasonally adjusted, the code reads the raw figure.",
            "says `seasonally adjusted`",
            "change the sentence, or the rule's `not seasonally_adjusted;`",
        ));
    }
    if r.seasonally_adjusted && says_not {
        d.push(drift(
            counts_span,
            1,
            "the rule says not seasonally adjusted, the code says it is.",
            "says `not seasonally adjusted`",
            "change the sentence, or the rule's `seasonally_adjusted;`",
        ));
    }
    if !r.count_rows && r.all_in != r.members {
        d.push(drift(
            spans.get("all_in").copied().unwrap_or(kw),
            r.all_in.to_string().len(),
            format!(
                "a period closes with all {} in, but the sum is over {}.",
                r.all_in, r.members
            ),
            "one of these numbers is wrong",
            "the count a period waits for is the count it sums over",
        ));
    }
    if r.settle_on.is_some() {
        d.extend(vintage_check(r, spans, kw));
    }
    if let Some((wrong, fix)) = r.vintage.as_ref().and_then(|v| v.disagrees(&lower)) {
        d.push(drift(
            counts_span,
            1,
            wrong,
            "these words and the `vintage` line don't name the same version",
            &fix,
        ));
    }
    if r.settle_on.is_some() && !eligible(r) {
        d.push(drift(
            spans.get("settle").copied().unwrap_or(kw),
            6,
            "a market can't settle on this rule: its own terms or grade say no.",
            format!("rights {}, grade {}", r.rights_status, r.grade),
            "settlement needs `rights clean` and `grade reference`. Drop the `settle` line to keep counting",
        ));
    }
    d
}

/// Whether `text` holds `number` as a number of its own: `70` is in "at 70 or more", not in "170".
fn says_number(text: &str, number: &str) -> bool {
    let b = text.as_bytes();
    text.match_indices(number).any(|(i, _)| {
        let end = i + number.len();
        let before_ok = i == 0 || !(b[i - 1].is_ascii_digit() || b[i - 1] == b'.' || b[i - 1] == b'-');
        // "70." ends a sentence; "70.5" is another number.
        let after_ok = match b.get(end) {
            None => true,
            Some(c) if c.is_ascii_digit() => false,
            Some(b'.') | Some(b',') => !b.get(end + 1).is_some_and(u8::is_ascii_digit),
            Some(_) => true,
        };
        before_ok && after_ok
    })
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

fn number_word(n: u32) -> String {
    const W: [&str; 21] = [
        "zero",
        "one",
        "two",
        "three",
        "four",
        "five",
        "six",
        "seven",
        "eight",
        "nine",
        "ten",
        "eleven",
        "twelve",
        "thirteen",
        "fourteen",
        "fifteen",
        "sixteen",
        "seventeen",
        "eighteen",
        "nineteen",
        "twenty",
    ];
    W.get(n as usize)
        .map(|s| s.to_string())
        .unwrap_or_else(|| n.to_string())
}

/// The source's terms and the rule's grade both let a market use the number.
fn eligible(r: &Rule) -> bool {
    r.rights_status == "clean" && r.grade == "reference"
}

/// Whether a market may settle on the rule. The latest version of a number is never final, and a
/// new rule that names no version leaves the answer open.
pub fn settleable(r: &Rule) -> bool {
    eligible(r) && r.vintage != Some(Vintage::Latest) && !vintage_missing(r)
}

/// Whether a rule new enough to need a vintage has none.
fn vintage_missing(r: &Rule) -> bool {
    r.vintage.is_none() && r.from.as_str() >= VINTAGE_REQUIRED_FROM
}

/// Whether a market could use the rule but for the version of the number, which nothing names.
pub fn vintage_unstated(r: &Rule) -> bool {
    r.vintage.is_none() && (r.settle_on.is_some() || (eligible(r) && vintage_missing(r)))
}

/// SHI010: a market that settles on a number that can still change.
fn vintage_check(r: &Rule, spans: &BTreeMap<&'static str, Span>, kw: Span) -> Option<Diag> {
    let at = |key| spans.get(key).copied().unwrap_or(kw);
    let refuse = |span, width, msg: &str, label: &str, help: &str| {
        Some(
            err(span, width, msg, label)
                .with_code("SHI010")
                .with_help(help.to_string()),
        )
    };
    if r.vintage == Some(Vintage::Latest) {
        return refuse(
            at("vintage"),
            7,
            "a market can't settle on the latest number: it never stops changing.",
            "the next copy of the source can change the answer",
            "write `vintage first_published;`, or `vintage as_of \"2026-12-31\";` with the last day a revision counts",
        );
    }
    if vintage_missing(r) {
        return refuse(
            at("settle"),
            6,
            "a market settles on this number, and the rule never says which version of it.",
            "the source can revise it after it is published, and the answer can change",
            "add `vintage first_published;`, or `vintage as_of \"2026-12-31\";` with the last day a revision counts",
        );
    }
    None
}

impl Rule {
    pub fn cadence_name(&self) -> &'static str {
        match self.cadence {
            Cadence::Week(_) => "week",
            Cadence::Day => "day",
            Cadence::Month => "month",
        }
    }

    fn ends(&self) -> String {
        match self.cadence {
            Cadence::Week(d) => cap(DAYS[d as usize]),
            _ => String::new(),
        }
    }

    /// How the file is read, in words. Each word comes from a column the counter reads.
    pub fn rows_text(&self) -> String {
        if let Some(spec) = self.bls {
            return format!("monthly series {} in the {} release", spec.id, spec.release);
        }
        let when = match self.cadence {
            Cadence::Week(_) => format!("week ending {}", self.ends()),
            Cadence::Day => "day".into(),
            Cadence::Month => "month".into(),
        };
        if self.json {
            let at = if self.rows_at.is_empty() {
                "the document".to_string()
            } else {
                format!("`{}`", self.rows_at.join("."))
            };
            if self.count_rows {
                return format!(
                    "{} rows, each counted once, {} ({}){}, JSON objects in the array at {}",
                    self.unit.0,
                    when,
                    self.period.name,
                    self.figure_text(),
                    at
                );
            }
            return format!(
                "{} rows, {} ({}), {}, JSON objects in the array at {}",
                self.row.label, self.value.label, self.value.name, when, at
            );
        }
        if self.count_rows {
            return format!(
                "{} rows, each counted once, {} ({}){}",
                self.unit.0,
                when,
                self.period.name,
                self.figure_text()
            );
        }
        format!(
            "{} rows, {} ({}), {}",
            self.row.label, self.value.label, self.value.name, when
        )
    }

    /// With a filter, the figure the rows are compared on: `, unusual trading score (score)`. Empty otherwise,
    /// so a rule without one keeps its text and its hash.
    fn figure_text(&self) -> String {
        match &self.filter {
            Some(_) => format!(", {} ({})", self.value.label, self.value.name),
            None => String::new(),
        }
    }

    /// ` whose unusual trading score is at least 70`, then `, over the 7 days ending with it`.
    fn filter_window_text(&self) -> String {
        let mut s = String::new();
        if let Some(f) = &self.filter {
            let _ = write!(s, " {}", f.words());
        }
        if let Some(n) = self.window {
            let _ = write!(s, ", over the {} ending with it", window::window_words(self, n));
        }
        s
    }

    pub fn aggregation_text(&self) -> String {
        if self.bls.is_some() {
            return "none: one series".into();
        }
        if self.count_rows {
            return format!(
                "count of the rows in the {}{}",
                self.cadence_name(),
                self.filter_window_text()
            );
        }
        format!("sum over the {} {}", self.members, self.group)
    }

    pub fn precision_text(&self) -> String {
        if let Some(spec) = self.bls {
            return spec.precision().into();
        }
        let whole = if self.decimals == 0 {
            "Whole".to_string()
        } else {
            format!("To {} decimals,", self.decimals)
        };
        let sa = if self.seasonally_adjusted {
            "seasonally adjusted"
        } else {
            "not seasonally adjusted"
        };
        let mut s = if self.count_rows {
            format!(
                "{whole} {}, {sa}, counted from every row in the {}{}.",
                self.unit.1,
                self.cadence_name(),
                self.filter
                    .as_ref()
                    .map(|f| format!(" {}", f.words()))
                    .unwrap_or_default()
            )
        } else {
            format!(
                "{whole} {}, {sa}, summed across {} {}.",
                self.unit.1, self.members, self.group
            )
        };
        if let Cadence::Week(_) = self.cadence {
            let _ = write!(s, " The week ends {}.", self.ends());
        }
        s.push_str(" No rounding.");
        s
    }

    pub fn revision_text(&self) -> String {
        let policy = self.policy_text();
        match &self.vintage {
            Some(v) => format!("{policy} {}", v.words(self.cadence_name(), self.still_filling)),
            None => policy,
        }
    }

    fn policy_text(&self) -> String {
        if self.bls.is_some() {
            return format!("A month that has not been published stays open. A month the Bureau never publishes is void. A revision is shown beside the number as first published. {NEVER_EDITED}");
        }
        let p = self.cadence_name();
        let unit = if self.lands_singular { "day" } else { "days" };
        if self.count_rows {
            return format!(
                "{} lands about {} {unit} after the {p} ends. The {p} stays open until it is over. A {p} that never lands is void. {NEVER_EDITED}",
                cap(&self.publisher),
                number_word(self.lands_days),
            );
        }
        format!(
            "{} lands about {} {unit} after the {p} ends. Until all {} {} are in it, the {p} stays open. A {p} that never lands is void. {NEVER_EDITED}",
            cap(&self.publisher),
            number_word(self.lands_days),
            self.all_in,
            self.group,
        )
    }

    /// The rule as `tickerz-rule/1` canonical JSON: keys sorted, no whitespace, integers only.
    pub fn json(&self) -> String {
        let s = |x: &str| Json::Str(x.to_string());
        let obj = |kv: Vec<(&str, Json)>| Json::Obj(kv.into_iter().map(|(k, v)| (k.to_string(), v)).collect());
        let mut query = if let Some(spec) = self.bls {
            vec![
                ("api", s(&self.file)),
                ("series", s(spec.id)),
                ("release", s(spec.release)),
            ]
        } else {
            vec![("file", s(&self.file)), ("rows", s(&self.rows_text()))]
        };
        if let Some(limit) = self.row_limit {
            query.push(("row_limit", Json::Int(i64::from(limit))));
        }
        let mut rule = vec![
            ("schema", s("tickerz-rule/1")),
            ("ticker", s(&self.ticker)),
            ("version", Json::Int(self.version as i64)),
            ("rulebook", s(&self.rulebook)),
            ("counts", s(&self.counts)),
            (
                "source",
                obj(vec![
                    ("name", s(&self.source_name)),
                    ("url", s(&self.source_page)),
                    ("terms", s(&self.source_terms)),
                ]),
            ),
            ("query", obj(query)),
            ("transform", s(self.bls.map_or("none", bls::Series::formula))),
            ("aggregation", s(&self.aggregation_text())),
            ("cadence", s(self.cadence_name())),
            ("trailing_partial", Json::Int(self.still_filling as i64)),
            ("unit", s(&self.unit.1)),
            ("decimals", Json::Int(self.decimals as i64)),
            ("precision", s(&self.precision_text())),
            ("revision_policy", s(&self.revision_text())),
            ("grade", s(&self.grade)),
            (
                "rights",
                obj(vec![
                    ("status", s(&self.rights_status)),
                    ("url", s(&self.rights_url)),
                    ("clause", s(&self.rights_clause)),
                    ("checked", s(&self.rights_checked)),
                ]),
            ),
            ("settleable", Json::Bool(settleable(self))),
        ];
        if let Some(v) = &self.vintage {
            rule.push(("vintage", v.json()));
        }
        obj(rule).canonical()
    }

    pub fn hash(&self) -> String {
        hex(&sha256(self.json().as_bytes()))
    }

    /// What the counters read, beyond the published words: the column each of row, period and
    /// value is bound to, and the numbers that decide when a period closes. Canonical JSON.
    pub fn bindings_json(&self) -> String {
        let s = |v: &str| Json::Str(v.to_string());
        // A CSV header is matched without regard to case; a JSON field is matched exactly.
        let name = |c: &Column| {
            if self.json {
                c.name.clone()
            } else {
                c.name.to_lowercase()
            }
        };
        let mut kv = vec![
            ("schema".to_string(), s("typeshi-bindings/1")),
            ("rule_hash".to_string(), s(&self.hash())),
            ("file".to_string(), s(&self.file)),
            ("row".to_string(), s(&name(&self.row))),
            ("period".to_string(), s(&name(&self.period))),
            ("value".to_string(), s(&name(&self.value))),
            ("all_in".to_string(), Json::Int(self.all_in as i64)),
            ("cadence".to_string(), s(self.cadence_name())),
            (
                "ends_on".to_string(),
                Json::Int(match self.cadence {
                    Cadence::Week(d) => d as i64,
                    _ => -1,
                }),
            ),
            ("decimals".to_string(), Json::Int(self.decimals as i64)),
            ("still_filling".to_string(), Json::Int(self.still_filling as i64)),
        ];
        if let Some(spec) = self.bls {
            kv.push(("series".to_string(), s(spec.id)));
            kv.push(("release".to_string(), s(spec.release)));
            kv.push(("transform".to_string(), s(spec.name())));
        }
        if self.count_rows {
            kv.push(("count".to_string(), s("rows")));
        }
        if let Some(f) = &self.filter {
            kv.push((
                "where".to_string(),
                s(&format!("{} {} {}", name(&self.value), f.op.symbol(), f.constant)),
            ));
        }
        if let Some(n) = self.window {
            kv.push(("window".to_string(), Json::Int(i64::from(n))));
        }
        if let Some(limit) = self.row_limit {
            kv.push(("row_limit".to_string(), Json::Int(i64::from(limit))));
        }
        if self.json {
            kv.push(("format".to_string(), s("json")));
            kv.push(("rows_at".to_string(), s(&self.rows_at.join("."))));
        }
        Json::Obj(kv).canonical()
    }

    /// sha256 of `bindings_json`, which itself names the rule hash: one hash that changes when the
    /// words change or when any column binding or closing number changes. The settlement program
    /// and both counters carry it; a feed's rule hash alone does not cover the bindings under
    /// tickerz-rule/1.
    pub fn code_hash(&self) -> String {
        hex(&sha256(self.bindings_json().as_bytes()))
    }
}

// ---------------------------------------------------------------------------------------------
// canonical JSON and sha256, written here so the compiler needs no new dependency and runs the
// same in the browser
// ---------------------------------------------------------------------------------------------

pub enum Json {
    Str(String),
    Int(i64),
    Bool(bool),
    Obj(Vec<(String, Json)>),
}

/// A string as JavaScript's JSON.stringify writes it.
pub fn json_string(s: &str) -> String {
    let mut o = String::with_capacity(s.len() + 2);
    o.push('"');
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            '\n' => o.push_str("\\n"),
            '\r' => o.push_str("\\r"),
            '\t' => o.push_str("\\t"),
            '\u{8}' => o.push_str("\\b"),
            '\u{c}' => o.push_str("\\f"),
            c if (c as u32) < 0x20 => {
                let _ = write!(o, "\\u{:04x}", c as u32);
            }
            c => o.push(c),
        }
    }
    o.push('"');
    o
}

impl Json {
    pub fn canonical(&self) -> String {
        match self {
            Json::Str(s) => json_string(s),
            Json::Int(n) => n.to_string(),
            Json::Bool(b) => b.to_string(),
            Json::Obj(kv) => {
                let mut kv: Vec<&(String, Json)> = kv.iter().collect();
                // JavaScript sorts by UTF-16 code units.
                kv.sort_by(|a, b| a.0.encode_utf16().cmp(b.0.encode_utf16()));
                let parts: Vec<String> = kv
                    .iter()
                    .map(|(k, v)| format!("{}:{}", json_string(k), v.canonical()))
                    .collect();
                format!("{{{}}}", parts.join(","))
            }
        }
    }
}

pub fn sha256(data: &[u8]) -> [u8; 32] {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
        0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
        0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
        0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
        0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
        0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
    ];
    let mut m = data.to_vec();
    let bits = (data.len() as u64).wrapping_mul(8);
    m.push(0x80);
    while m.len() % 64 != 56 {
        m.push(0);
    }
    m.extend_from_slice(&bits.to_be_bytes());
    for block in m.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([block[4 * i], block[4 * i + 1], block[4 * i + 2], block[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut hh] = h;
        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ (!e & g);
            let t1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let t2 = s0.wrapping_add(maj);
            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(t1);
            d = c;
            c = b;
            b = a;
            a = t1.wrapping_add(t2);
        }
        for (x, y) in h.iter_mut().zip([a, b, c, d, e, f, g, hh]) {
            *x = x.wrapping_add(y);
        }
    }
    let mut out = [0u8; 32];
    for (i, x) in h.iter().enumerate() {
        out[4 * i..4 * i + 4].copy_from_slice(&x.to_be_bytes());
    }
    out
}

pub fn hex(b: &[u8]) -> String {
    b.iter().map(|x| format!("{x:02x}")).collect()
}

fn base58(bytes: &[u8]) -> String {
    const A: &[u8] = b"123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    let mut digits: Vec<u8> = vec![];
    for &b in bytes {
        let mut carry = b as u32;
        for d in digits.iter_mut() {
            carry += (*d as u32) << 8;
            *d = (carry % 58) as u8;
            carry /= 58;
        }
        while carry > 0 {
            digits.push((carry % 58) as u8);
            carry /= 58;
        }
    }
    let zeros = bytes.iter().take_while(|b| **b == 0).count();
    let mut s: String = std::iter::repeat_n('1', zeros).collect();
    s.extend(digits.iter().rev().map(|d| A[*d as usize] as char));
    s
}

// ---------------------------------------------------------------------------------------------
// reading the source: the recount, run by the compiler itself
// ---------------------------------------------------------------------------------------------

/// One CSV line into fields: commas split, double quotes group, `""` is a quote. Fields are trimmed.
pub fn csv_fields(line: &str) -> Vec<String> {
    let mut out = vec![];
    let mut cur = String::new();
    let mut quoted = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' if quoted && chars.peek() == Some(&'"') => {
                cur.push('"');
                chars.next();
            }
            '"' => quoted = !quoted,
            ',' if !quoted => out.push(std::mem::take(&mut cur).trim().to_string()),
            c => cur.push(c),
        }
    }
    out.push(cur.trim().to_string());
    out
}

/// A plain decimal number: `123`, `-4.5`, `1e3`. Anything else (empty, `NaN`, `0x10`) is no number.
pub fn plain_number(s: &str) -> Option<f64> {
    let b = s.as_bytes();
    let mut i = 0;
    if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
        i += 1;
    }
    let int_start = i;
    while i < b.len() && b[i].is_ascii_digit() {
        i += 1;
    }
    let mut digits = i - int_start;
    if i < b.len() && b[i] == b'.' {
        i += 1;
        let f = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        digits += i - f;
    }
    if digits == 0 {
        return None;
    }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
            i += 1;
        }
        let e = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        if i == e {
            return None;
        }
    }
    if i != b.len() {
        return None;
    }
    s.parse::<f64>().ok().filter(|x| x.is_finite())
}

/// Fractional digits every value is held at while a period is summed.
pub const EXACT_DIGITS: u32 = 18;
/// One, held exactly at 10^-18: what a row that passes a filter adds.
const ONE: i128 = 1_000_000_000_000_000_000;

/// A plain decimal number as an exact integer at 10^-18, rounded half away from zero past the
/// 18th decimal. The same digits give the same integer whatever order the rows come in, so a sum
/// of them is exact and order free. None when it is no plain number or does not fit in an i128.
pub fn exact(s: &str) -> Option<i128> {
    // A short whole number, the most common figure, needs no scaling by digits: 15 digits at 10^18 fit an i128.
    if (1..=15).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_digit()) {
        return s.parse::<i128>().ok().map(|n| n * ONE);
    }
    plain_number(s)?;
    let (neg, rest) = match s.as_bytes().first() {
        Some(b'-') => (true, &s[1..]),
        Some(b'+') => (false, &s[1..]),
        _ => (false, s),
    };
    let (mant, exp) = match rest.find(['e', 'E']) {
        Some(i) => (&rest[..i], rest[i + 1..].parse::<i64>().ok()?),
        None => (rest, 0),
    };
    if exp.abs() > 40 {
        return None;
    }
    let (int, frac) = mant.split_once('.').unwrap_or((mant, ""));
    let digits: Vec<u8> = int.bytes().chain(frac.bytes()).map(|c| c - b'0').collect();
    // value = digits * 10^shift at the 10^-18 scale
    let shift = EXACT_DIGITS as i64 + int.len() as i64 + exp - digits.len() as i64;
    let (keep, round_up) = if shift >= 0 {
        (&digits[..], false)
    } else {
        let drop = (-shift) as usize;
        if drop > digits.len() {
            (&digits[..0], false)
        } else {
            let k = digits.len() - drop;
            (&digits[..k], digits[k] >= 5)
        }
    };
    let mut n: i128 = 0;
    for &d in keep {
        n = n.checked_mul(10)?.checked_add(d as i128)?;
    }
    if shift > 0 {
        n = n.checked_mul(10i128.checked_pow(shift as u32)?)?;
    }
    if round_up {
        n = n.checked_add(1)?;
    }
    Some(if neg { -n } else { n })
}

/// Days since 1970-01-01 for a `YYYY-MM-DD` date (proleptic Gregorian).
pub fn days_from_civil(date: &str) -> Option<i64> {
    if !is_date(date) {
        return None;
    }
    let y: i64 = date[0..4].parse().ok()?;
    let m: i64 = date[5..7].parse().ok()?;
    let d: i64 = date[8..10].parse().ok()?;
    if !(1..=12).contains(&m) || d < 1 || d > days_in_month(y, m) {
        return None;
    }
    let y2 = if m <= 2 { y - 1 } else { y };
    let era = y2.div_euclid(400);
    let yoe = y2 - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Some(era * 146097 + doe - 719468)
}

/// Days in a month of the proleptic Gregorian calendar: February has 29 in a leap year.
pub fn days_in_month(y: i64, m: i64) -> i64 {
    match m {
        2 if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// The `YYYY-MM-DD` of a day number (the inverse of `days_from_civil`).
pub fn civil_from_days(z: i64) -> String {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    format!("{y:04}-{m:02}-{d:02}")
}

/// Count the file under the rule: every closed, complete period from `since` up to (not including)
/// `today`, as the scaled integer a print carries (value times 10^decimals).
///
/// A rule with a vintage is counted over dated copies instead: one file does not say when it was recorded.
pub fn count(r: &Rule, text: &str, since: &str, today: &str) -> Result<BTreeMap<String, i64>, String> {
    if r.vintage.is_some() {
        return Err(
            "this rule names a vintage, and one file does not say when it was recorded: count a folder of dated copies"
                .into(),
        );
    }
    count_copy(r, text, since, today)
}

fn count_copy(r: &Rule, text: &str, since: &str, today: &str) -> Result<BTreeMap<String, i64>, String> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    if let Some(spec) = r.bls {
        return spec.count(r, text, since, today);
    }
    let rows = if r.json {
        json_rows(r, text)?
    } else {
        csv_rows(r, text)?
    };
    struct P {
        by: BTreeMap<String, i128>,
        conflict: bool,
        /// `count rows`: every row is its own member, so no two can conflict and the rows are summed here
        /// instead of kept by member. None when the sum overflowed.
        rows: Option<i128>,
    }
    // Each period once, in the order the file first has it. Files mostly come in date order, so a row is looked for in
    // the period of the row before it, and only then by name.
    let mut periods: Vec<(&str, P)> = vec![];
    let mut index: HashMap<&str, usize> = HashMap::new();
    let mut last = 0;
    for (period, key, value) in &rows {
        let period = match period.char_indices().nth(10) {
            Some((at, _)) => &period[..at],
            None => period,
        };
        // A period already kept passed these checks when its first row came in.
        let known = match periods.get(last) {
            Some((p, _)) if *p == period => Some(last),
            _ => index.get(period).copied(),
        };
        let mut another_day = false;
        if known.is_none() {
            let Some(day) = days_from_civil(period) else { continue };
            if period < since {
                continue;
            }
            another_day = !is_key(r, period, day);
            // A sum reads one figure per member per period, so a row keyed by any other day is not one of its rows.
            if another_day && !r.count_rows {
                continue;
            }
        }
        let Some(v) = exact(value) else {
            continue;
        };
        if key.is_empty() {
            continue;
        }
        // A count of rows says it counts every row of the period, and this one would be left out.
        if another_day {
            return Err(format!(
                "{OTHER_DAY_ERROR}: a row is dated {period}, and this rule reads a {p} only from rows dated on {}. Counting the rest would leave this row out, so nothing is counted. For a file of daily dates, count by day: `period day = ...;`",
                keyed_day(r),
                p = r.cadence_name()
            ));
        }
        // A filtered row is still a row of its period, worth one when it passes and nothing when it does not.
        let v = match &r.filter {
            Some(f) if f.op.holds(v, f.at) => ONE,
            Some(_) => 0,
            None => v,
        };
        last = known.unwrap_or_else(|| {
            let p = P {
                by: BTreeMap::new(),
                conflict: false,
                rows: Some(0),
            };
            periods.push((period, p));
            index.insert(period, periods.len() - 1);
            periods.len() - 1
        });
        let p = &mut periods[last].1;
        if r.count_rows {
            p.rows = p.rows.and_then(|t| t.checked_add(v));
            continue;
        }
        let key = key.to_uppercase();
        match p.by.get(&key) {
            None => {
                p.by.insert(key, v);
            }
            Some(prev) if *prev != v => p.conflict = true,
            Some(_) => {}
        }
    }
    let mut out = BTreeMap::new();
    // floor(total * 10^decimals + 0.5), done on exact integers: q is even, so q / 2 is exact.
    let q = 10i128.pow(EXACT_DIGITS - r.decimals as u32);
    for (period, p) in periods {
        // A sum waits for every member; a count of rows waits only for the period to be over.
        if p.conflict || (!r.count_rows && p.by.len() != r.all_in as usize) || !is_over(r, period, today) {
            continue;
        }
        let total = match r.count_rows {
            true => p.rows,
            false => p.by.values().try_fold(0i128, |a, v| a.checked_add(*v)),
        };
        let Some(total) = total else {
            continue;
        };
        let Ok(scaled) = i64::try_from((total + q / 2).div_euclid(q)) else {
            continue;
        };
        out.insert(period.to_string(), scaled);
    }
    if let Some(n) = r.window {
        out = window::trailing(r, &out, n, since);
    }
    // The newest periods the rule calls still filling in are left out.
    for _ in 0..r.still_filling {
        if let Some(k) = out.keys().next_back().cloned() {
            out.remove(&k);
        }
    }
    Ok(out)
}

/// For the Lean check of a filtered or windowed count: every row the counter can read, as (day number, figure as
/// an exact integer at 10^-18), sorted by day, before `since`, `today` and the filter apply. Reading the file stops
/// here; `lean/WindowCount.lean` takes the rows from this point on.
pub fn figure_rows(r: &Rule, text: &str) -> Result<Vec<(i64, i128)>, String> {
    if !r.count_rows || r.filter.is_none() || !matches!(r.cadence, Cadence::Day) {
        return Err("figure rows are for a daily `count rows where ...` rule".into());
    }
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let rows = if r.json {
        json_rows(r, text)?
    } else {
        csv_rows(r, text)?
    };
    let mut out: Vec<(i64, i128)> = rows
        .into_iter()
        .filter_map(|(period, _, value)| {
            let period: String = period.chars().take(10).collect();
            Some((days_from_civil(&period)?, exact(&value)?))
        })
        .collect();
    out.sort_by_key(|x| x.0);
    Ok(out)
}

/// The newest closed period a copy has a row for on `today`, counted or not, past those still filling in.
pub(crate) fn newest_closed(r: &Rule, text: &str, today: &str) -> Result<Option<String>, String> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let rows: Vec<String> = match r.bls {
        Some(spec) => spec.months(text)?.into_iter().map(|m| m.0).collect(),
        None if r.json => json_rows(r, text)?.into_iter().map(|x| x.0.into_owned()).collect(),
        None => csv_rows(r, text)?.into_iter().map(|x| x.0.into_owned()).collect(),
    };
    let closed: BTreeSet<String> = rows
        .into_iter()
        .map(|p| p.chars().take(10).collect::<String>())
        .filter(|p| {
            days_from_civil(p).is_some_and(|day| is_key(r, p, day)) && p.as_str() < today && is_over(r, p, today)
        })
        .collect();
    Ok(closed.into_iter().nth_back(r.still_filling as usize))
}

/// A monthly series: its Lean transform and its levels by `YYYY-MM-01`, in thousandths.
pub type MonthlyLevels = (u8, BTreeMap<String, i128>);

/// For a Lean replay of a BLS rule: its transform (0 figure, 1 change, 2 percent change) and every
/// monthly level in the release, in thousandths. None for a rule that reads no BLS series.
pub fn monthly_levels(r: &Rule, text: &str) -> Result<Option<MonthlyLevels>, String> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    match r.bls {
        Some(spec) => Ok(Some((spec.lean_transform(), spec.levels(text)?))),
        None => Ok(None),
    }
}

/// For a Lean replay of a sum rule: one (period, member, exact value) per member and period, after
/// the counter's own filters, with every period whose members disagree left out, as `count` does.
pub fn member_rows(r: &Rule, text: &str, since: &str) -> Result<Vec<(String, String, i128)>, String> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let rows = if r.json {
        json_rows(r, text)?
    } else {
        csv_rows(r, text)?
    };
    let mut periods: BTreeMap<String, (BTreeMap<String, i128>, bool)> = BTreeMap::new();
    for (period, key, value) in rows {
        let period: String = period.chars().take(10).collect();
        let Some(day) = days_from_civil(&period) else { continue };
        if period.as_str() < since {
            continue;
        }
        if !is_key(r, &period, day) {
            continue;
        }
        let key = key.to_uppercase();
        let Some(v) = exact(&value) else { continue };
        if key.is_empty() {
            continue;
        }
        let p = periods.entry(period).or_default();
        match p.0.get(&key) {
            None => {
                p.0.insert(key, v);
            }
            Some(prev) if *prev != v => p.1 = true,
            Some(_) => {}
        }
    }
    Ok(periods
        .into_iter()
        .filter(|(_, (_, conflict))| !conflict)
        .flat_map(|(period, (by, _))| by.into_iter().map(move |(k, v)| (period.clone(), k, v)))
        .collect())
}

/// One row's period, member and value as text, borrowed from the file where it can be. Every row of a `count rows`
/// rule is a member of its own, so its member is only ever `#`.
type TextRow<'a> = (Cow<'a, str>, Cow<'a, str>, Cow<'a, str>);

/// The rows of a CSV file as (period, member, value) text, columns found by header name.
fn csv_rows<'a>(r: &Rule, text: &'a str) -> Result<Vec<TextRow<'a>>, String> {
    let mut lines = text.lines();
    let header = lines.next().unwrap_or("");
    if let Some(limit) = r.row_limit.map(|limit| limit as usize) {
        if lines.clone().filter(|line| !line.is_empty()).take(limit).count() == limit {
            return Err(ROW_LIMIT_ERROR.to_string());
        }
    }
    let head: Vec<String> = csv_fields(header).into_iter().map(|h| h.to_lowercase()).collect();
    let col = |c: &Column| head.iter().position(|h| *h == c.name.to_lowercase());
    if r.count_rows {
        let Some(i_period) = col(&r.period) else {
            return Err(format!(
                "the file has no `{}` column: the source changed its shape, so nothing is counted",
                r.period.name
            ));
        };
        // A filter reads the figure each row is compared on.
        let i_value = match &r.filter {
            Some(_) => Some(col(&r.value).ok_or_else(|| {
                format!(
                    "the file has no `{}` column: the source changed its shape, so nothing is counted",
                    r.value.name
                )
            })?),
            None => None,
        };
        // Every row counts once: a member of its own and a figure of one.
        return Ok(lines
            .filter(|l| !l.is_empty())
            .map(|l| {
                let f = csv_fields(l);
                (
                    Cow::Owned(f.get(i_period).cloned().unwrap_or_default()),
                    Cow::Borrowed("#"),
                    match i_value {
                        Some(i) => Cow::Owned(f.get(i).cloned().unwrap_or_default()),
                        None => Cow::Borrowed("1"),
                    },
                )
            })
            .collect());
    }
    let (Some(i_row), Some(i_period), Some(i_value)) = (col(&r.row), col(&r.period), col(&r.value)) else {
        return Err(format!(
            "the file has no `{}`, `{}` or `{}` column: the source changed its shape, so nothing is counted",
            r.row.name, r.period.name, r.value.name
        ));
    };
    let mut out = vec![];
    for line in lines {
        if line.is_empty() {
            continue;
        }
        let f = csv_fields(line);
        let at = |i: usize| Cow::Owned(f.get(i).cloned().unwrap_or_default());
        out.push((at(i_period), at(i_row), at(i_value)));
    }
    Ok(out)
}

/// The rows of a JSON document as (period, member, value) text: the objects in the array at
/// `rows_at`, fields found by exact name. A period and a member are JSON strings (a member may also
/// be a whole number); a value is a JSON string holding a plain number, or a whole number a double
/// holds exactly. Anything else makes that row unreadable and it is skipped, as a CSV cell that is not
/// a number is. A document that is not JSON, has no array there, or whose rows never carry the three
/// fields is a source that changed shape: nothing is counted.
fn json_rows<'a>(r: &Rule, text: &'a str) -> Result<Vec<TextRow<'a>>, String> {
    let shape = |why: &str| format!("the document {why}: the source changed its shape, so nothing is counted");
    let doc = Doc::parse(text).map_err(|e| shape(&format!("is not JSON ({e})")))?;
    let mut node = &doc;
    for step in &r.rows_at {
        node = match node {
            Doc::Obj(kv) => match kv.iter().rev().find(|(k, _)| k == step) {
                Some((_, v)) => v,
                None => return Err(shape(&format!("has no `{step}` where the rows should be"))),
            },
            _ => return Err(shape(&format!("has no `{step}` where the rows should be"))),
        };
    }
    let Doc::Arr(rows) = node else {
        return Err(shape("has no array of rows there"));
    };
    if r.row_limit.is_some_and(|limit| rows.len() >= limit as usize) {
        return Err(ROW_LIMIT_ERROR.to_string());
    }
    let mut out = vec![];
    let mut carried = false;
    for row in rows {
        let Doc::Obj(kv) = row else { continue };
        let get = |name: &str| kv.iter().rev().find(|(k, _)| k == name).map(|(_, v)| v);
        if r.count_rows {
            let Some(p) = get(&r.period.name) else { continue };
            let figure = match &r.filter {
                Some(_) => match get(&r.value.name) {
                    Some(v) => v.as_figure().unwrap_or_default(),
                    None => continue,
                },
                None => Cow::Borrowed("1"),
            };
            carried = true;
            if let Doc::Str(p) = p {
                out.push((p.clone(), Cow::Borrowed("#"), figure));
            }
            continue;
        }
        let (p, k, v) = (get(&r.period.name), get(&r.row.name), get(&r.value.name));
        carried |= p.is_some() && k.is_some() && v.is_some();
        // A row with a period and no readable member or figure keeps its period: `newest_closed` needs it,
        // and the counters skip an empty member or figure.
        let Some(Doc::Str(p)) = p else { continue };
        let k = k.and_then(Doc::as_member).unwrap_or_default();
        out.push((p.clone(), k, v.and_then(Doc::as_figure).unwrap_or_default()));
    }
    if !rows.is_empty() && !carried {
        return Err(shape(&if r.count_rows && r.filter.is_some() {
            format!("has rows without `{}` and `{}`", r.period.name, r.value.name)
        } else if r.count_rows {
            format!("has rows without `{}`", r.period.name)
        } else {
            format!(
                "has rows without `{}`, `{}` and `{}`",
                r.row.name, r.period.name, r.value.name
            )
        }));
    }
    Ok(out)
}

/// The largest whole number a double holds exactly, 2^53 - 1: what `Number.isSafeInteger` accepts.
const SAFE_INT: f64 = 9_007_199_254_740_991.0;

/// A parsed JSON document. Numbers keep their text: the counters read them as text too.
#[derive(Debug)]
enum Doc<'a> {
    Null,
    Bool,
    Num(Cow<'a, str>),
    Str(Cow<'a, str>),
    Arr(Vec<Doc<'a>>),
    Obj(Vec<(Cow<'a, str>, Doc<'a>)>),
}

impl<'a> Doc<'a> {
    /// RFC 8259, strictly: what `JSON.parse` accepts, so the Rust counter and the TypeScript one
    /// read the same documents. A key repeated in an object keeps its last value, as `JSON.parse`
    /// does. Nesting deeper than 1000 is refused.
    fn parse(text: &'a str) -> Result<Doc<'a>, String> {
        let mut p = Parser {
            text,
            b: text.as_bytes(),
            i: 0,
        };
        p.ws();
        let d = p.value(0)?;
        p.ws();
        if p.i != p.b.len() {
            return Err(format!("stray text at byte {}", p.i));
        }
        Ok(d)
    }

    /// A member of a period: a string, or a whole number written out.
    fn as_member(&self) -> Option<Cow<'a, str>> {
        match self {
            Doc::Str(s) => Some(s.clone()),
            Doc::Num(_) => self.as_figure(),
            _ => None,
        }
    }

    /// A figure the counter can sum: a string (checked later, as a CSV cell is), or a number that
    /// is a whole number a double holds exactly, written without a fraction or exponent.
    fn as_figure(&self) -> Option<Cow<'a, str>> {
        match self {
            Doc::Str(s) => Some(s.clone()),
            // Up to 15 digits with no leading zero is a safe whole number already written out.
            Doc::Num(t)
                if t.len() <= 15 && t.bytes().all(|c| c.is_ascii_digit()) && (t.len() == 1 || !t.starts_with('0')) =>
            {
                Some(t.clone())
            }
            Doc::Num(t) => {
                let v: f64 = t.parse().ok()?;
                (v.is_finite() && v.fract() == 0.0 && v.abs() <= SAFE_INT).then(|| Cow::Owned((v as i64).to_string()))
            }
            _ => None,
        }
    }
}

struct Parser<'a> {
    text: &'a str,
    b: &'a [u8],
    i: usize,
}

impl<'a> Parser<'a> {
    fn ws(&mut self) {
        while matches!(self.b.get(self.i), Some(b' ' | b'\t' | b'\n' | b'\r')) {
            self.i += 1;
        }
    }

    fn eat(&mut self, lit: &str, d: Doc<'a>) -> Result<Doc<'a>, String> {
        if self.b[self.i..].starts_with(lit.as_bytes()) {
            self.i += lit.len();
            Ok(d)
        } else {
            Err(format!("unexpected text at byte {}", self.i))
        }
    }

    fn value(&mut self, depth: usize) -> Result<Doc<'a>, String> {
        if depth > 1000 {
            return Err("nested too deep".into());
        }
        match self.b.get(self.i) {
            Some(b'{') => {
                self.i += 1;
                let mut kv = vec![];
                self.ws();
                if self.b.get(self.i) == Some(&b'}') {
                    self.i += 1;
                    return Ok(Doc::Obj(kv));
                }
                loop {
                    self.ws();
                    if self.b.get(self.i) != Some(&b'"') {
                        return Err(format!("expected a key at byte {}", self.i));
                    }
                    let k = self.string()?;
                    self.ws();
                    if self.b.get(self.i) != Some(&b':') {
                        return Err(format!("expected `:` at byte {}", self.i));
                    }
                    self.i += 1;
                    self.ws();
                    kv.push((k, self.value(depth + 1)?));
                    self.ws();
                    match self.b.get(self.i) {
                        Some(b',') => self.i += 1,
                        Some(b'}') => {
                            self.i += 1;
                            return Ok(Doc::Obj(kv));
                        }
                        _ => return Err(format!("expected `,` or `}}` at byte {}", self.i)),
                    }
                }
            }
            Some(b'[') => {
                self.i += 1;
                let mut v = vec![];
                self.ws();
                if self.b.get(self.i) == Some(&b']') {
                    self.i += 1;
                    return Ok(Doc::Arr(v));
                }
                loop {
                    self.ws();
                    v.push(self.value(depth + 1)?);
                    self.ws();
                    match self.b.get(self.i) {
                        Some(b',') => self.i += 1,
                        Some(b']') => {
                            self.i += 1;
                            return Ok(Doc::Arr(v));
                        }
                        _ => return Err(format!("expected `,` or `]` at byte {}", self.i)),
                    }
                }
            }
            Some(b'"') => Ok(Doc::Str(self.string()?)),
            Some(b't') => self.eat("true", Doc::Bool),
            Some(b'f') => self.eat("false", Doc::Bool),
            Some(b'n') => self.eat("null", Doc::Null),
            Some(b'-' | b'0'..=b'9') => self.number(),
            _ => Err(format!("unexpected text at byte {}", self.i)),
        }
    }

    fn number(&mut self) -> Result<Doc<'a>, String> {
        let start = self.i;
        let digits = |p: &mut Self| {
            let s = p.i;
            while matches!(p.b.get(p.i), Some(b'0'..=b'9')) {
                p.i += 1;
            }
            p.i - s
        };
        if self.b.get(self.i) == Some(&b'-') {
            self.i += 1;
        }
        match self.b.get(self.i) {
            Some(b'0') => self.i += 1,
            Some(b'1'..=b'9') => {
                digits(self);
            }
            _ => return Err(format!("bad number at byte {start}")),
        }
        if self.b.get(self.i) == Some(&b'.') {
            self.i += 1;
            if digits(self) == 0 {
                return Err(format!("bad number at byte {start}"));
            }
        }
        if matches!(self.b.get(self.i), Some(b'e' | b'E')) {
            self.i += 1;
            if matches!(self.b.get(self.i), Some(b'+' | b'-')) {
                self.i += 1;
            }
            if digits(self) == 0 {
                return Err(format!("bad number at byte {start}"));
            }
        }
        Ok(Doc::Num(Cow::Borrowed(&self.text[start..self.i])))
    }

    fn hex4(&mut self) -> Result<u32, String> {
        let h = self
            .b
            .get(self.i..self.i + 4)
            .and_then(|h| std::str::from_utf8(h).ok())
            .filter(|h| h.bytes().all(|c| c.is_ascii_hexdigit()))
            .ok_or_else(|| format!("bad \\u escape at byte {}", self.i))?;
        self.i += 4;
        u32::from_str_radix(h, 16).map_err(|e| e.to_string())
    }

    fn string(&mut self) -> Result<Cow<'a, str>, String> {
        self.i += 1;
        let mut out = String::new();
        loop {
            let start = self.i;
            while let Some(&c) = self.b.get(self.i) {
                if c == b'"' || c == b'\\' || c < 0x20 {
                    break;
                }
                self.i += 1;
            }
            // The input is a &str, and the run stops only at ASCII bytes, so it is whole characters.
            let run: &'a str = &self.text[start..self.i];
            if out.is_empty() && self.b.get(self.i) == Some(&b'"') {
                self.i += 1;
                return Ok(Cow::Borrowed(run));
            }
            out.push_str(run);
            match self.b.get(self.i) {
                Some(b'"') => {
                    self.i += 1;
                    return Ok(Cow::Owned(out));
                }
                Some(b'\\') => {
                    self.i += 1;
                    let e = self.b.get(self.i).copied();
                    self.i += 1;
                    match e {
                        Some(b'"') => out.push('"'),
                        Some(b'\\') => out.push('\\'),
                        Some(b'/') => out.push('/'),
                        Some(b'b') => out.push('\u{8}'),
                        Some(b'f') => out.push('\u{c}'),
                        Some(b'n') => out.push('\n'),
                        Some(b'r') => out.push('\r'),
                        Some(b't') => out.push('\t'),
                        Some(b'u') => {
                            let hi = self.hex4()?;
                            if (0xD800..0xDC00).contains(&hi) && self.b[self.i..].starts_with(b"\\u") {
                                let save = self.i;
                                self.i += 2;
                                let lo = self.hex4()?;
                                if (0xDC00..0xE000).contains(&lo) {
                                    let c = 0x10000 + ((hi - 0xD800) << 10) + (lo - 0xDC00);
                                    out.push(char::from_u32(c).unwrap_or('\u{FFFD}'));
                                    continue;
                                }
                                self.i = save;
                            }
                            // A lone surrogate is not a character: keep it distinct, spelled out.
                            match char::from_u32(hi) {
                                Some(c) => out.push(c),
                                None => {
                                    let _ = write!(out, "\u{FFFD}{hi:04x}");
                                }
                            }
                        }
                        _ => return Err(format!("bad escape at byte {}", self.i - 1)),
                    }
                }
                _ => return Err(format!("unterminated or bad string at byte {}", self.i)),
            }
        }
    }
}

/// Whether a date (`day` is its day number) names a period of the rule: any day for a daily rule, the day a week ends
/// on, the first of a month.
fn is_key(r: &Rule, date: &str, day: i64) -> bool {
    match r.cadence {
        Cadence::Day => true,
        Cadence::Week(end) => (day + 4).rem_euclid(7) == end as i64,
        Cadence::Month => &date[8..10] == "01",
    }
}

/// The day a week or a month is keyed by, in words.
fn keyed_day(r: &Rule) -> String {
    match r.cadence {
        Cadence::Week(_) => format!("the {} it ends on", r.ends()),
        Cadence::Month => "its first day".into(),
        Cadence::Day => "the day itself".into(),
    }
}

/// Whether a period is over on `today`. A day or a week is keyed by its last day, so it is over
/// once today is past it; a month is keyed by its first day, so it is over once today is on or
/// after the first of the next month.
pub fn is_over(r: &Rule, period: &str, today: &str) -> bool {
    match r.cadence {
        Cadence::Month => {
            let (Ok(y), Ok(m)) = (period[0..4].parse::<i64>(), period[5..7].parse::<i64>()) else {
                return false;
            };
            let (ny, nm) = if m == 12 { (y + 1, 1) } else { (y, m + 1) };
            format!("{ny:04}-{nm:02}-01").as_str() <= today
        }
        _ => period < today,
    }
}

/// Every `no_cap` rule in a source file.
pub fn from_source(src: &str) -> Result<Vec<Rule>, Vec<Diag>> {
    let toks: Vec<TokenTree> = match src.parse::<TokenStream>() {
        Ok(t) => crate::dialect::read(t).0.into_iter().collect(),
        Err(e) => return Err(vec![Diag::error(format!("this doesn't tokenize: {e}"), 0, 0, 1, "")]),
    };
    let mut found = vec![];
    let mut diags = vec![];
    let mut i = 0;
    while i < toks.len() {
        if ident_of(toks.get(i)).as_deref() == Some("no_cap") {
            let (r, d) = check_item(&toks[i..(i + 3).min(toks.len())]);
            found.extend(r);
            diags.extend(d);
            i += 3;
            continue;
        }
        i += 1;
    }
    if diags.iter().any(|d| d.is_error()) {
        return Err(diags);
    }
    if found.is_empty() {
        return Err(vec![Diag::error(
            "no no_cap rule here.",
            0,
            0,
            1,
            "write `no_cap TICKER { ... }`",
        )]);
    }
    Ok(found)
}

// ---------------------------------------------------------------------------------------------
// the other targets
// ---------------------------------------------------------------------------------------------

/// The rule in plain English, every line from the same fields the counter and the hash use.
pub fn text(r: &Rule, from_file: &str) -> String {
    let mut s = String::new();
    let _ = writeln!(s, "# ${}: the rule, version {}", r.ticker, r.version);
    let _ = writeln!(s);
    let _ = writeln!(s, "Written in tock (`{from_file}`) and generated from it. Do not edit this file: change the rule and run `tock rule {from_file} --emit text`.");
    let _ = writeln!(s);
    let _ = writeln!(s, "- Rule hash (sha256 of the canonical JSON): `{}`", r.hash());
    let _ = writeln!(
        s,
        "- Code hash (sha256 of the rule hash with the column bindings and closing numbers the counters read): `{}`",
        r.code_hash()
    );
    let _ = writeln!(s, "- Applies from {}, under {}.", r.from, r.rulebook);
    let _ = writeln!(s);
    let _ = writeln!(s, "## What it counts");
    let _ = writeln!(s);
    let _ = writeln!(s, "{}", r.counts);
    let _ = writeln!(s);
    let _ = writeln!(s, "## Where the data comes from");
    let _ = writeln!(s);
    let _ = writeln!(s, "{} ({}). Terms: {}", r.source_name, r.source_page, r.source_terms);
    let _ = writeln!(s);
    let when = match r.cadence {
        Cadence::Week(_) => format!("the {} the week ends on is in column `{}`", r.ends(), r.period.name),
        Cadence::Day => format!("the day is in column `{}`", r.period.name),
        Cadence::Month => format!("the month is in column `{}`", r.period.name),
    };
    if let Some(spec) = r.bls {
        let _ = writeln!(s,"Read series `{}` in the Bureau's `{}` release from {}. The counter uses months M01 to M12 in `Results.series` and keys each closed month by its first day. It omits missing values and refuses conflicting readings for a month.",spec.id,spec.release,r.file);
    } else if r.count_rows {
        let place = if r.json {
            let at = if r.rows_at.is_empty() {
                "The document is the array of rows.".to_string()
            } else {
                format!("The rows are the array at `{}` in the document.", r.rows_at.join("."))
            };
            format!("the JSON document {}. {at} The field", r.file)
        } else {
            format!("the file {}. The column", r.file)
        };
        let _ = writeln!(
            s,
            "The counter reads {place} `{}` holds the {}. Every row with a real {} there counts once, so a row listed twice counts twice: the source's rows are the events.",
            r.period.name,
            r.cadence_name(),
            r.cadence_name()
        );
        if r.cadence != Cadence::Day {
            let _ = writeln!(
                s,
                "A row belongs to a {p} only when it is dated on {}. The counters refuse the whole file when a row they would count, from the start date asked for on, is dated on any other day: a file of daily dates is never counted by {p}.",
                keyed_day(r),
                p = r.cadence_name()
            );
        }
        if let Some(f) = &r.filter {
            let _ = writeln!(
                s,
                "A row counts only when its {} (`{}`) is {} {}. A row whose figure is not a plain number is not a row of this rule; a row that does not pass still marks its {} as read, with nothing added.",
                f.label,
                r.value.name,
                f.op.words(),
                f.constant,
                r.cadence_name()
            );
        }
        if let Some(n) = r.window {
            let span = window::window_words(r, n);
            let _ = writeln!(
                s,
                "Each {p}'s number is the count over the {span} ending with it: exactly {span}, that {p} and the {} before it. A {p} whose window starts before the first {p} read is left out, because part of its window was never read. A {p} in the window with no rows adds nothing.",
                n - 1,
                p = r.cadence_name()
            );
        }
    } else if r.json {
        let at = if r.rows_at.is_empty() {
            "The document is the array of rows.".to_string()
        } else {
            format!("The rows are the array at `{}` in the document.", r.rows_at.join("."))
        };
        let _ = writeln!(
            s,
            "The counter reads the JSON document {}. {at} Fields are found by their exact name, never by position: one row per {} in field `{}`, {} in field `{}`, and {} in field `{}`. A period and a {} are text (a {} may also be a whole number); a figure is text holding a plain number, or a whole number. Anything else makes that row unreadable, and it is not counted. A {} listed twice with two different figures makes the period unreadable, so it is not counted at all.",
            r.file, r.row.label, r.row.name, r.value.label, r.value.name, r.cadence_name(), r.period.name, r.row.label, r.row.label, r.row.label
        );
    } else {
        let _ = writeln!(
            s,
            "The counter reads the file {}. Columns are found by their header, never by position: one row per {} in column `{}`, {} in column `{}`, and {}. A figure that is not a plain number is not counted. A {} listed twice with two different figures makes the period unreadable, so it is not counted at all.",
            r.file, r.row.label, r.row.name, r.value.label, r.value.name, when, r.row.label
        );
    }
    if let Some(limit) = r.row_limit {
        let _ = writeln!(
            s,
            "Both counters refuse the response if it reaches the row limit of {limit}."
        );
    }
    let _ = writeln!(s);
    let _ = writeln!(s, "## How it is counted");
    let _ = writeln!(s);
    if let Some(spec) = r.bls {
        let _ = writeln!(s, "{}", spec.precision());
        if spec.name() != "level" {
            let _ = writeln!(
                s,
                "Compare adjacent months in the same release. A missing month leaves a gap in the changes."
            );
        }
    } else {
        let _ = writeln!(
            s,
            "The number for a {} is the {}. {}",
            r.cadence_name(),
            r.aggregation_text(),
            r.precision_text()
        );
    }
    let _ = writeln!(s);
    let _ = writeln!(s, "## When it closes, and what is final");
    let _ = writeln!(s);
    let _ = writeln!(s, "{}", r.revision_text());
    if r.still_filling > 0 {
        let _ = writeln!(
            s,
            "The newest {} periods are still filling in and are left out.",
            r.still_filling
        );
    }
    let _ = writeln!(s);
    let _ = writeln!(s, "## Settlement");
    let _ = writeln!(s);
    let _ = writeln!(s, "Grade: {}. Unit: {}, {} decimals.", r.grade, r.unit.1, r.decimals);
    let _ = writeln!(
        s,
        "Rights: {}. \"{}\" ({}, read {}).",
        r.rights_status, r.rights_clause, r.rights_url, r.rights_checked
    );
    if settleable(r) {
        let _ = writeln!(s, "A market may settle on it.");
    } else if eligible(r) && r.vintage.is_some() {
        let _ = writeln!(s, "No market may settle on it: the latest number is never final.");
    } else if eligible(r) {
        let _ = writeln!(
            s,
            "No market may settle on it: the rule never says which version of the number counts if the source revises it."
        );
    } else {
        let _ = writeln!(s, "Settlement requires reference grade and clean rights.");
    }
    if let Some(o) = &r.settle_on {
        let which = if r.vintage.is_some() {
            "only on the print that closes its {} (the final print, or a correction of a number that was still provisional), never on a later correction,"
                .replace("{}", r.cadence_name())
        } else {
            format!("only on a final or corrected print for its {},", r.cadence_name())
        };
        let _ = writeln!(
            s,
            "On Solana, a market settles on the {} feed of oracle program `{o}`: {which} and only while the feed's rule hash is the hash above. If the rule changes, the market does not settle on the new one.",
            r.ticker
        );
    }
    s
}

/// The TypeScript for reading a JSON document into rows, written next to the counter. Plain text,
/// not a format string: it is the second reader of the rule `json_rows` is the first of.
const JSON_READER: &str = r#"/** Whole numbers a double holds exactly (what Number.isSafeInteger accepts) are read as the digits they are. */
function whole(v: unknown): string | null {
  return typeof v === "number" && Number.isSafeInteger(v) ? String(v) : null;
}

/**
 * The rows of the JSON document: the objects in the array at ROWS_AT, fields found by exact name. A period is a
 * string; a member is a string or a whole number; a value is a string or a whole number. (A rule that counts rows
 * reads only the period.) A row that does not fit is
 * skipped. A document that is not JSON, has no array there, or whose rows never carry the three fields is a source
 * that changed shape.
 */
function jsonRows(text: string): { period: string; key: string; value: string }[] {
  let node: unknown;
  try { node = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw new Error("source_changed_shape"); }
  for (const step of ROWS_AT) {
    if (node === null || typeof node !== "object" || Array.isArray(node) || !Object.prototype.hasOwnProperty.call(node, step)) throw new Error("source_changed_shape");
    node = (node as Record<string, unknown>)[step];
  }
  if (!Array.isArray(node)) throw new Error("source_changed_shape");{row_limit_check}
  const out: { period: string; key: string; value: string }[] = [];
  let carried = false;
  for (const o of node) {
    if (o === null || typeof o !== "object" || Array.isArray(o)) continue;
    const has = (k: string) => Object.prototype.hasOwnProperty.call(o, k);
    if (!has(PERIOD) || (ROW !== "" && !has(ROW)) || (VALUE !== "" && !has(VALUE))) continue;
    carried = true;
    const rec = o as Record<string, unknown>;
    const p = rec[PERIOD];
    if (typeof p !== "string") continue;
    // A rule that counts rows has no member and no figure: each row is its own member, worth one.
    if (ROW === "") { out.push({ period: p, key: "row" + out.length, value: "1" }); continue; }
    const k = rec[ROW], v = rec[VALUE];
    const key = typeof k === "string" ? k : whole(k);
    const value = typeof v === "string" ? v : whole(v);
    if (key === null || value === null) continue;
    out.push({ period: p, key, value });
  }
  if (node.length > 0 && !carried) throw new Error("source_changed_shape");
  return out;
}

"#;

/// The counter as a TypeScript module with no imports.
pub fn typescript(r: &Rule, from_file: &str) -> String {
    let one_file = one_file_typescript(r, from_file);
    match &r.vintage {
        Some(v) => vintage::typescript(&one_file, r, v),
        None => one_file,
    }
}

fn one_file_typescript(r: &Rule, from_file: &str) -> String {
    if let Some(spec) = r.bls {
        return bls::typescript(r, spec, from_file);
    }
    let end = match r.cadence {
        Cadence::Week(d) => d as i64,
        _ => -1,
    };
    // A CSV header is matched without regard to case; a JSON field is matched exactly.
    let name = |c: &Column| if r.json { c.name.clone() } else { c.name.to_lowercase() };
    let rows_at_decl = if r.json {
        let steps: Vec<String> = r.rows_at.iter().map(|k| json_string(k)).collect();
        format!("\n/** Where the array of row objects sits: one object key per step; none means the document is the array. */\nconst ROWS_AT: string[] = [{}];", steps.join(", "))
    } else {
        String::new()
    };
    let row_limit_check = |count| {
        r.row_limit
            .map(|limit| format!("\n  if ({count} >= {limit}) throw new Error(\"{ROW_LIMIT_ERROR}\");"))
            .unwrap_or_default()
    };
    let (json_reader, csv_lines) = if r.json {
        let reader = JSON_READER.replace("{row_limit_check}", &row_limit_check("node.length"));
        let reader = if r.filter.is_some() {
            reader.replace(
                r#"if (ROW === "") { out.push({ period: p, key: "row" + out.length, value: "1" }); continue; }"#,
                r#"// A filter reads the figure each row is compared on.
    if (ROW === "") {
      const f = rec[VALUE];
      out.push({ period: p, key: "row" + out.length, value: (typeof f === "string" ? f : whole(f)) ?? "" });
      continue;
    }"#,
            )
        } else {
            reader
        };
        (reader, String::new())
    } else {
        let lines = r#"  const lines = text.replace(/^﻿/, "").split(/\r?\n/);"#;
        let limit = row_limit_check("lines.slice(1).filter(Boolean).length");
        (String::new(), format!("{lines}{limit}\n"))
    };
    let size_check = if r.count_rows { "" } else { "p.by.size !== ALL_IN || " };
    let (read_head, read_kv) = if r.json {
        (
            r#"  const periods = new Map<string, { by: Map<string, bigint>; conflict: boolean }>();
  for (const o of jsonRows(text)) {
    const period = o.period.slice(0, 10);"#,
            r#"    const key = o.key.toUpperCase();
    const raw = o.value;"#,
        )
    } else if r.count_rows {
        (
            r#"  const head = fields(lines[0] ?? "").map((h) => h.toLowerCase());
  const iPeriod = head.indexOf(PERIOD);
  if (iPeriod < 0) throw new Error("source_changed_shape");
  const periods = new Map<string, { by: Map<string, bigint>; conflict: boolean }>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const f = fields(line);
    const period = (f[iPeriod] ?? "").slice(0, 10);"#,
            r#"    const key = "row" + i;
    const raw = "1";"#,
        )
    } else {
        (
            r#"  const head = fields(lines[0] ?? "").map((h) => h.toLowerCase());
  const iRow = head.indexOf(ROW), iPeriod = head.indexOf(PERIOD), iValue = head.indexOf(VALUE);
  if (iRow < 0 || iPeriod < 0 || iValue < 0) throw new Error("source_changed_shape");
  const periods = new Map<string, { by: Map<string, bigint>; conflict: boolean }>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const f = fields(line);
    const period = (f[iPeriod] ?? "").slice(0, 10);"#,
            r#"    const key = (f[iRow] ?? "").toUpperCase();
    const raw = f[iValue] ?? "";"#,
        )
    };
    let ts = format!(
        r#"// Generated by tock from {from_file}. Do not edit: change the rule and run `tock rule {from_file} --emit ts`.
// ${ticker}, rule version {version}. One counter for the site and the public recount; `tock count` is a second,
// written apart from this one, and CI checks the two agree on the real file.

/** sha256 of RULE_JSON: the hash a signed report names, itself or inside its own rule as typeshi_rule_sha256. */
export const RULE_HASH = "{hash}";
/** sha256 of the rule hash with the column bindings and closing numbers below (typeshi-bindings/1). */
export const CODE_HASH = "{code_hash}";
/** What CODE_HASH is the hash of. */
export const BINDINGS_JSON = {bindings_lit};
/** The rule as canonical JSON (tickerz-rule/1). */
export const RULE_JSON = {json_lit};

export const FILE = {file};
const ROW = {row};
const PERIOD = {period};
const VALUE = {value};{rows_at_decl}
/** A period closes only with all of them in. */
const ALL_IN = {all_in};
/** The weekday a week ends on, 0 Sunday to 6 Saturday; -1 when the rule is not weekly. */
const ENDS_ON = {end};
const DECIMALS = {decimals};
const STILL_FILLING = {still};
/** A month is keyed by its first day and is over once today reaches the next month's first day. */
const MONTHLY = {monthly};
/** A print carries a signed 64-bit integer: a total past it is not counted. */
const I64_MIN = -(1n << 63n), I64_MAX = (1n << 63n) - 1n;
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
/** Values are summed as exact integers at 10^-18, so the total does not depend on row order. */
const EXACT_DIGITS = 18;
const I128_MAX = (1n << 127n) - 1n;

/** A plain number as an exact integer at 10^-18, rounded half away from zero past the 18th decimal. */
export function exact(raw: string): bigint | null {{
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
  if (!m || !PLAIN_NUMBER.test(raw)) return null;
  const exp = Number(m[4] ?? "0");
  if (Math.abs(exp) > 40) return null;
  const int = m[2] ?? "", digits = int + (m[3] ?? "");
  const shift = EXACT_DIGITS + int.length + exp - digits.length;
  let keep = digits, up = false;
  if (shift < 0) {{
    const drop = -shift;
    if (drop > digits.length) keep = "";
    else {{ keep = digits.slice(0, digits.length - drop); up = digits.charCodeAt(digits.length - drop) >= 53; }}
  }}
  let n = BigInt(keep || "0");
  if (shift > 0) n *= 10n ** BigInt(shift);
  if (up) n += 1n;
  if (n > I128_MAX) return null;
  return m[1] === "-" ? -n : n;
}}

/** Whether a period is over on `today`: a day or week once today is past it, a month once its next month has begun. */
function isOver(period: string, today: string): boolean {{
  if (!MONTHLY) return period < today;
  const y = Number(period.slice(0, 4)), m = Number(period.slice(5, 7));
  const next = m === 12 ? `${{String(y + 1).padStart(4, "0")}}-01-01` : `${{period.slice(0, 4)}}-${{String(m + 1).padStart(2, "0")}}-01`;
  return next <= today;
}}

/** A real calendar day: 2025-02-29 is not one. */
function isDay(period: string): boolean {{
  const t = Date.parse(period + "T00:00:00Z");
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === period;
}}

/** One CSV line into fields: commas split, double quotes group, "" is a quote. Fields are trimmed. */
export function fields(line: string): string[] {{
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {{
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') {{ cur += '"'; i++; }}
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) {{ out.push(cur.trim()); cur = ""; }}
    else cur += c;
  }}
  out.push(cur.trim());
  return out;
}}

{json_reader}/**
 * Count the file under the rule: every closed, complete period from `since` up to (not including) `today`, keyed by
 * the period, as the number a print carries.
 */
export function count(text: string, opts: {{ since?: string; today?: string }} = {{}}): Map<string, number> {{
  const since = opts.since ?? "0000-00-00";
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
{csv_lines}{read_head}
    if (!/^\d{{4}}-\d{{2}}-\d{{2}}$/.test(period) || period < since) continue;
    if (!isDay(period)) continue;
    const t = Date.parse(period + "T00:00:00Z");
    if (ENDS_ON >= 0 && new Date(t).getUTCDay() !== ENDS_ON) continue;
    if (MONTHLY && period.slice(8, 10) !== "01") continue;
{read_kv}
    if (!key || !PLAIN_NUMBER.test(raw)) continue;
    const v = exact(raw);
    if (v === null) continue;
    const p = periods.get(period) ?? {{ by: new Map<string, bigint>(), conflict: false }};
    const prev = p.by.get(key);
    if (prev === undefined) p.by.set(key, v);
    else if (prev !== v) p.conflict = true;
    periods.set(period, p);
  }}
  // floor(total * 10^DECIMALS + 0.5) on exact integers, as the Rust counter does.
  const q = 10n ** BigInt(EXACT_DIGITS - DECIMALS);
  const out = new Map<string, number>();
  for (const [period, p] of [...periods].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {{
    if (p.conflict || {size_check}!isOver(period, today)) continue;
    let total = 0n;
    for (const v of p.by.values()) total += v;
    if (total > I128_MAX || total < -I128_MAX) continue;
    const n = total + q / 2n;
    const scaled = n >= 0n ? n / q : -((-n + q - 1n) / q);
    if (scaled < I64_MIN || scaled > I64_MAX) continue;
    out.set(period, Number(scaled) / 10 ** DECIMALS);
  }}
  for (let i = 0; i < STILL_FILLING; i++) {{
    const last = [...out.keys()].pop();
    if (last !== undefined) out.delete(last);
  }}
  return out;
}}
"#,
        ticker = r.ticker,
        version = r.version,
        hash = r.hash(),
        code_hash = r.code_hash(),
        bindings_lit = json_string(&r.bindings_json()),
        json_lit = json_string(&r.json()),
        file = json_string(&r.file),
        row = json_string(&name(&r.row)),
        period = json_string(&name(&r.period)),
        value = json_string(&name(&r.value)),
        rows_at_decl = rows_at_decl,
        json_reader = json_reader,
        csv_lines = csv_lines,
        read_head = read_head,
        read_kv = read_kv,
        size_check = size_check,
        all_in = r.all_in,
        decimals = r.decimals,
        still = r.still_filling,
        monthly = matches!(r.cadence, Cadence::Month),
    );
    filter_window_typescript(r, ts)
}

/// A rule with a filter or a window, or a count of rows by week or month, gets its counter's extra lines here, so
/// every other rule keeps the exact counter it was published with.
fn filter_window_typescript(r: &Rule, mut ts: String) -> String {
    let patch = |ts: &mut String, old: &str, new: &str| {
        assert_eq!(ts.matches(old).count(), 1, "the counter template changed: {old}");
        *ts = ts.replace(old, new);
    };
    if r.count_rows && r.cadence != Cadence::Day {
        // Checked where a row is known to be one the rule counts, so a row with no readable figure refuses nothing.
        patch(
            &mut ts,
            "    if (ENDS_ON >= 0 && new Date(t).getUTCDay() !== ENDS_ON) continue;\n    if (MONTHLY && period.slice(8, 10) !== \"01\") continue;\n",
            "    const anotherDay = (ENDS_ON >= 0 && new Date(t).getUTCDay() !== ENDS_ON) || (MONTHLY && period.slice(8, 10) !== \"01\");\n",
        );
        patch(
            &mut ts,
            "    if (v === null) continue;\n",
            &format!(
                "    if (v === null) continue;\n    // The number says it counts every row of the period, and this one would be left out: refuse the file.\n    if (anotherDay) throw new Error(\"{OTHER_DAY_ERROR}\");\n"
            ),
        );
    }
    if let Some(f) = &r.filter {
        // Typed as a string, so `VALUE !== ""` in the shared reader compiles under a strict TypeScript.
        let value = format!(
            "const VALUE = {};",
            json_string(&if r.json {
                r.value.name.clone()
            } else {
                r.value.name.to_lowercase()
            })
        );
        patch(
            &mut ts,
            &value,
            &value.replacen("const VALUE =", "const VALUE: string =", 1),
        );
        let anchor = "const I128_MAX = (1n << 127n) - 1n;\n";
        patch(
            &mut ts,
            anchor,
            &format!(
                "{anchor}/** The filter: a row counts only when its {label} is {words} {constant}, compared exactly at 10^-18. */\nconst WHERE_AT = {at}n;\nconst passes = (v: bigint): boolean => v {op} WHERE_AT;\n",
                label = f.label,
                words = f.op.words(),
                constant = f.constant,
                at = f.at,
                op = if f.op == Cmp::Exactly { "===" } else { f.op.symbol() },
            ),
        );
        if !r.json {
            patch(
                &mut ts,
                "  const iPeriod = head.indexOf(PERIOD);\n  if (iPeriod < 0) throw new Error(\"source_changed_shape\");",
                "  const iPeriod = head.indexOf(PERIOD), iValue = head.indexOf(VALUE);\n  if (iPeriod < 0 || iValue < 0) throw new Error(\"source_changed_shape\");",
            );
            patch(&mut ts, "    const raw = \"1\";", "    const raw = f[iValue] ?? \"\";");
        }
        patch(
            &mut ts,
            "    const v = exact(raw);\n    if (v === null) continue;\n",
            "    const figure = exact(raw);\n    if (figure === null) continue;\n    // A row that does not pass still marks its period as read, with nothing added.\n    const v = passes(figure) ? 10n ** BigInt(EXACT_DIGITS) : 0n;\n",
        );
    }
    if let Some(n) = r.window {
        patch(
            &mut ts,
            "const MONTHLY = ",
            &format!(
                "/** Each period's number counts the {n} periods ending with it. */\nconst WINDOW = {n};\nconst MONTHLY = "
            ),
        );
        patch(
            &mut ts,
            "/** A real calendar day: 2025-02-29 is not one. */",
            r#"/** The period `back` periods before `period`: a day, a week of seven days, or a month keyed by its first day. */
function shiftBack(period: string, back: number): string {
  if (MONTHLY) {
    const k = Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7)) - 1 - back;
    return `${String(Math.floor(k / 12)).padStart(4, "0")}-${String((k % 12) + 1).padStart(2, "0")}-01`;
  }
  return new Date(Date.parse(period + "T00:00:00Z") - back * (ENDS_ON >= 0 ? 7 : 1) * 864e5).toISOString().slice(0, 10);
}

/** A real calendar day: 2025-02-29 is not one. */"#,
        );
        patch(
            &mut ts,
            "  for (let i = 0; i < STILL_FILLING; i++) {",
            r#"  // A period whose window starts before the first period read (and never before `since`) is left out: part of its
  // window was never read.
  // Periods are sorted, so the window slides: one pass, each period added once and dropped once.
  const counted = [...out];
  out.clear();
  const start = counted[0];
  const floor = start !== undefined && start[0] > since ? start[0] : since;
  let total = 0;
  let lo = 0;
  for (const [period, v] of counted) {
    total += v;
    const first = shiftBack(period, WINDOW - 1);
    for (let gone = counted[lo]; gone !== undefined && gone[0] < first; gone = counted[++lo]) total -= gone[1];
    if (first >= floor) out.set(period, total);
  }
  for (let i = 0; i < STILL_FILLING; i++) {"#,
        );
    }
    ts
}

fn byte_list(b: &[u8]) -> String {
    b.iter().map(|x| x.to_string()).collect::<Vec<_>>().join(", ")
}

fn hex_bytes(h: &str) -> Vec<u8> {
    (0..h.len() / 2)
        .filter_map(|i| u8::from_str_radix(&h[2 * i..2 * i + 2], 16).ok())
        .collect()
}

/// The crate name of a rule's settlement program: `layoffs_settle`.
pub fn program_name(r: &Rule) -> String {
    let ticker = r.ticker.to_lowercase().replace('.', "_");
    match &r.vintage {
        Some(v) => format!("{ticker}_{}_settle", v.slug()),
        None => format!("{ticker}_settle"),
    }
}

/// An Anchor 1.2 program for a settlement-eligible rule that names its Solana feed.
pub fn anchor(r: &Rule, from_file: &str) -> Option<String> {
    if !settleable(r) {
        return None;
    }
    let oracle = r.settle_on.as_ref()?;
    let name = program_name(r);
    let id = base58(&sha256(
        // The compiler was once named typeshi. The seed keeps that name, or every settlement program would change address.
        match &r.vintage {
            Some(v) => format!("typeshi:settle:{}:{}", r.ticker, v.slug()),
            None => format!("typeshi:settle:{}", r.ticker),
        }
        .as_bytes(),
    ));
    let mut ticker = [0u8; 20];
    ticker[..r.ticker.len()].copy_from_slice(r.ticker.as_bytes());
    let disc = &sha256(b"account:Feed")[..8];
    let cadence = match r.cadence {
        Cadence::Day => 1,
        Cadence::Week(_) => 2,
        Cadence::Month => 3,
    };
    let align = match r.cadence {
        // A week keyed by the day it ends on starts six days before it, at 00:00 UTC.
        Cadence::Week(end) => format!(
            "require!((period_start / 86_400 + 4).rem_euclid(7) == {} && period_start % 86_400 == 0, SettleError::NotAPeriod);",
            (end as i64 + 1) % 7
        ),
        Cadence::Day => "require!(period_start % 86_400 == 0, SettleError::NotAPeriod);".to_string(),
        // A month is keyed by its first day: midnight UTC on the 1st, nothing else.
        Cadence::Month => "require!(period_start % 86_400 == 0 && day_of_month(period_start / 86_400) == 1, SettleError::NotAPeriod);".to_string(),
    };
    let month_fn = match r.cadence {
        Cadence::Month => "\n/// The day of the month (1 to 31) of a day count since 1970-01-01, proleptic Gregorian.\nfn day_of_month(days: i64) -> i64 {\n    let z = days + 719_468;\n    let era = z.div_euclid(146_097);\n    let doe = z - era * 146_097;\n    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;\n    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);\n    let mp = (5 * doy + 2) / 153;\n    doy - (153 * mp + 2) / 5 + 1\n}\n",
        _ => "",
    };
    let m = PrintChoice::of(r.vintage.as_ref());
    Some(format!(
        r#"//! Generated by tock from {from_file}. Do not edit: change the rule and run
//! `tock rule {from_file} --emit anchor`.
//!
//! A market on ${ticker}: open one with a period and a strike, and it settles on the Tickerz oracle's
//! ${ticker} feed, on the {cadence_name}'s {which_print}, and only while the feed is still
//! counted under rule version {version}, hash {hash}.
//! If the rule ever changes, this program refuses to settle on the new one: a new rule is a new
//! program, so the contract can never drift from the rule it was written against.
use anchor_lang::prelude::*;

declare_id!("{id}");

/// The ticker as the feed stores it: ASCII, zero padded to 20 bytes.
pub const TICKER: [u8; 20] = [{ticker_bytes}];
/// sha256 of the rule's canonical JSON.
pub const RULE_HASH: [u8; 32] = [{rule_hash}];
pub const RULE_VERSION: u32 = {version};
pub const DECIMALS: u8 = {decimals};
pub const CADENCE: u8 = {cadence};
/// sha256 of the rule hash with the column bindings and closing numbers the counters read
/// (`tock rule --emit bindings`): the recount that backs a print can be checked against it.
pub const CODE_HASH: [u8; 32] = [{code_hash}];{month_fn}
/// The Tickerz oracle program, which owns the feed.
pub const ORACLE: Pubkey = pubkey!("{oracle}");

/// Anchor's discriminator of the oracle's `Feed` account: sha256("account:Feed")[..8].
const FEED_DISCRIMINATOR: [u8; 8] = [{disc}];
const RING: usize = 16;
const PRINT_LEN: usize = 72;
const FEED_LEN: usize = 8 + 72 + PRINT_LEN * RING;
const STATUS_PROVISIONAL: u8 = 0;{statuses}
const GRADE_SETTLEABLE: u8 = 1;

#[program]
pub mod {name} {{
    use super::*;

    /// Open a market on one {cadence_name}: it settles "over" when the number is at or above `strike`
    /// (a scaled integer: the number times 10^DECIMALS).
    pub fn open_market(ctx: Context<OpenMarket>, id: u64, period_start: i64, strike: i64) -> Result<()> {{
        {align}
        let m = &mut ctx.accounts.market;
        m.maker = ctx.accounts.maker.key();
        m.id = id;
        m.period_start = period_start;
        m.strike = strike;
        m.value = 0;
        m.settled = false;
        m.over = false;
        Ok(())
    }}

    /// Settle on the feed. Anyone may call it; the feed decides, and only once.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {{
        let value = {{
            let data = ctx.accounts.feed.try_borrow_data()?;
            settled_value(&data, ctx.accounts.market.period_start)?
        }};
        let m = &mut ctx.accounts.market;
        require!(!m.settled, SettleError::AlreadySettled);
        m.value = value;
        m.over = value >= m.strike;
        m.settled = true;
        emit!(Settled {{ market: m.key(), period_start: m.period_start, value, over: m.over }});
        Ok(())
    }}
}}

/// The value a market on `period_start` settles on, read from the feed's bytes, or why not.
pub fn settled_value(data: &[u8], period_start: i64) -> Result<i64> {{
    require!(data.len() >= FEED_LEN && data[..8] == FEED_DISCRIMINATOR, SettleError::NotAFeed);
    let d = &data[8..];
    require!(d[0..20] == TICKER, SettleError::WrongTicker);
    // The rule the feed is counted under must be the rule this program was compiled from.
    require!(d[20..52] == RULE_HASH, SettleError::RuleChanged);
    require!(u32::from_le_bytes([d[60], d[61], d[62], d[63]]) == RULE_VERSION, SettleError::RuleChanged);
    require!(d[52] == DECIMALS && d[53] == CADENCE, SettleError::RuleChanged);
    require!(d[54] == GRADE_SETTLEABLE, SettleError::NotSettleable);
    let (head, count) = (d[55] as usize, d[56] as usize);
    require!(head < RING && count <= RING, SettleError::NotAFeed);
    let at = |o: usize| i64::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7]]);
{choose}
}}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct OpenMarket<'info> {{
    #[account(init, payer = maker, space = 8 + Market::INIT_SPACE,
              seeds = [b"market", maker.key().as_ref(), &id.to_le_bytes()], bump)]
    pub market: Account<'info, Market>,
    #[account(mut)]
    pub maker: Signer<'info>,
    pub system_program: Program<'info, System>,
}}

#[derive(Accounts)]
pub struct Settle<'info> {{
    #[account(mut)]
    pub market: Account<'info, Market>,
    /// CHECK: the oracle owns it, its address is the ${ticker} feed's, and `settled_value` checks its bytes.
    #[account(owner = ORACLE, seeds = [b"feed", TICKER.as_ref()], bump, seeds::program = ORACLE)]
    pub feed: UncheckedAccount<'info>,
}}

#[account]
#[derive(InitSpace)]
pub struct Market {{
    pub maker: Pubkey,
    pub id: u64,
    pub period_start: i64,
    pub strike: i64,
    pub value: i64,
    pub settled: bool,
    pub over: bool,
}}

#[event]
pub struct Settled {{
    pub market: Pubkey,
    pub period_start: i64,
    pub value: i64,
    pub over: bool,
}}

#[error_code]
pub enum SettleError {{
    #[msg("That is not the start of a {cadence_name} under this rule")]
    NotAPeriod,
    #[msg("Not the oracle's feed account")]
    NotAFeed,
    #[msg("The feed is for another ticker")]
    WrongTicker,
    #[msg("The feed is no longer counted under the rule this market was written against")]
    RuleChanged,
    #[msg("The feed is display grade: no market settles on it")]
    NotSettleable,
    #[msg("The print for this period is still provisional")]
    NotFinal,
    #[msg("No print for this period on the feed")]
    NoPrint,
    #[msg("Already settled")]
    AlreadySettled,
}}

#[cfg(test)]
mod tests {{
    use super::*;

    /// A feed's bytes with the given rule hash and prints (period_start, value, status), oldest first.
    fn feed(rule: [u8; 32], prints: &[(i64, i64, u8)]) -> Vec<u8> {{
        let mut d = vec![0u8; FEED_LEN];
        d[..8].copy_from_slice(&FEED_DISCRIMINATOR);
        let b = &mut d[8..];
        b[0..20].copy_from_slice(&TICKER);
        b[20..52].copy_from_slice(&rule);
        b[52] = DECIMALS;
        b[53] = CADENCE;
        b[54] = GRADE_SETTLEABLE;
        b[55] = (prints.len().max(1) - 1) as u8;
        b[56] = prints.len() as u8;
        b[60..64].copy_from_slice(&RULE_VERSION.to_le_bytes());
        for (i, (p, v, s)) in prints.iter().enumerate() {{
            let o = 72 + PRINT_LEN * i;
            b[o..o + 8].copy_from_slice(&p.to_le_bytes());
            b[o + 8..o + 16].copy_from_slice(&v.to_le_bytes());
            b[o + 64] = *s;{published_at}
        }}
        d
    }}

    #[test]
    fn settles_on_the_final_print_under_this_rule() {{
        let d = feed(RULE_HASH, &[(100, 7, 1), (200, 9, 0)]);
        assert_eq!(settled_value(&d, 100).unwrap(), 7);
        assert!(settled_value(&d, 200).is_err(), "provisional");
        assert!(settled_value(&d, 300).is_err(), "no print");
    }}

{correction_test}

    #[test]
    fn refuses_a_feed_counted_under_another_rule() {{
        let mut other = RULE_HASH;
        other[0] ^= 1;
        assert!(settled_value(&feed(other, &[(100, 7, 1)]), 100).is_err());
    }}
}}
"#,
        ticker = r.ticker,
        cadence_name = r.cadence_name(),
        version = r.version,
        hash = r.hash(),
        ticker_bytes = byte_list(&ticker),
        rule_hash = byte_list(&hex_bytes(&r.hash())),
        code_hash = byte_list(&hex_bytes(&r.code_hash())),
        month_fn = month_fn,
        decimals = r.decimals,
        disc = byte_list(disc),
        which_print = m.which_print,
        statuses = m.statuses,
        choose = m.choose,
        published_at = m.published_at,
        correction_test = m.correction_test,
    ))
}

/// The parts of a settlement program that decide which print on the feed settles a market.
struct PrintChoice {
    which_print: &'static str,
    statuses: String,
    choose: String,
    published_at: &'static str,
    correction_test: String,
}

impl PrintChoice {
    fn of(vintage: Option<&Vintage>) -> Self {
        let Some(vintage) = vintage else {
            return Self {
                which_print: "final (or corrected) print",
                statuses: String::new(),
                choose: r#"    // Newest first: a correction is newer than what it corrects.
    for i in 0..count {
        let o = 72 + PRINT_LEN * ((head + RING - i) % RING);
        if at(o) == period_start {
            require!(d[o + 64] != STATUS_PROVISIONAL, SettleError::NotFinal);
            return Ok(at(o + 8));
        }
    }
    err!(SettleError::NoPrint)"#
                    .into(),
                published_at: "",
                correction_test: r#"    #[test]
    fn a_correction_wins() {
        let d = feed(RULE_HASH, &[(100, 7, 1), (100, 8, 2)]);
        assert_eq!(settled_value(&d, 100).unwrap(), 8);
    }"#
                .into(),
            };
        };
        let mut waits = "d[o + 64] == STATUS_PROVISIONAL";
        let mut choice = Self {
            which_print: "closing print (the final one, or a correction of a provisional one)",
            statuses: "\nconst STATUS_FINAL: u8 = 1;\nconst STATUS_CORRECTED: u8 = 2;".into(),
            choose: String::new(),
            published_at: "",
            correction_test: r#"    #[test]
    fn a_correction_of_a_final_print_never_changes_the_answer() {
        let before = feed(RULE_HASH, &[(100, 7, 1)]);
        let after = feed(RULE_HASH, &[(100, 7, 1), (100, 8, 2)]);
        assert_eq!(settled_value(&before, 100).unwrap(), 7);
        assert_eq!(settled_value(&after, 100).unwrap(), 7);
        assert!(settled_value(&feed(RULE_HASH, &[(100, 8, 2)]), 100).is_err(), "what it corrected is gone");
    }

    #[test]
    fn a_correction_closes_a_period_the_oracle_can_no_longer_finalize() {
        // Once a newer period prints, the oracle takes only a correction for one still provisional.
        let mut prints = vec![(100, 7, 0), (200, 1, 1)];
        assert!(settled_value(&feed(RULE_HASH, &prints), 100).is_err(), "still provisional");
        prints.push((100, 8, 2));
        assert_eq!(settled_value(&feed(RULE_HASH, &prints), 100).unwrap(), 8);
        prints.push((100, 9, 2));
        assert_eq!(settled_value(&feed(RULE_HASH, &prints), 100).unwrap(), 8, "a later correction");
    }"#
            .into(),
        };
        if let Vintage::AsOf(day) = vintage {
            let over = (days_from_civil(day).unwrap_or(0) + 1) * 86_400;
            choice.statuses += &format!("\n/// The first second after {day} (UTC). The rule's number is not final before it.\nconst VINTAGE_OVER_AT: i64 = {over};");
            waits = "d[o + 64] == STATUS_PROVISIONAL || at(o + 16) < VINTAGE_OVER_AT";
            choice.published_at = "\n            b[o + 16..o + 24].copy_from_slice(&VINTAGE_OVER_AT.to_le_bytes());";
            choice.correction_test += r#"

    #[test]
    fn a_print_from_before_the_vintage_day_is_over_does_not_settle() {
        let early = |d: &mut [u8], i: usize| {
            let at = 8 + 72 + PRINT_LEN * i + 16;
            d[at..at + 8].copy_from_slice(&(VINTAGE_OVER_AT - 1).to_le_bytes());
        };
        for status in [STATUS_PROVISIONAL, STATUS_FINAL] {
            let mut d = feed(RULE_HASH, &[(100, 7, status), (200, 1, 1), (100, 8, 2)]);
            early(&mut d, 0);
            early(&mut d, 1);
            assert_eq!(settled_value(&d, 100).unwrap(), 8, "the first number after the day");
            early(&mut d, 2);
            assert!(settled_value(&d, 100).is_err());
        }
    }"#;
        }
        choice.choose = format!(
            r#"    // Oldest first: the print that closes the period settles it, so the answer is the same whether
    // `settle` runs before or after a later correction. A final print closes it. So does a correction of a
    // print that did not, because the oracle takes no final print once a newer period is on the feed. A
    // correction whose earlier print has left the feed proves neither, and does not settle.
    let mut open = false;
    for i in (0..count).rev() {{
        let o = 72 + PRINT_LEN * ((head + RING - i) % RING);
        if at(o) != period_start {{
            continue;
        }}
        if {waits} {{
            open = true;
            continue;
        }}
        require!(d[o + 64] == STATUS_FINAL || (open && d[o + 64] == STATUS_CORRECTED), SettleError::NoPrint);
        return Ok(at(o + 8));
    }}
    require!(!open, SettleError::NotFinal);
    err!(SettleError::NoPrint)"#
        );
        choice
    }
}

/// The Cargo.toml of a rule's settlement program, for the examples workspace.
pub fn anchor_manifest(r: &Rule) -> String {
    let name = program_name(r);
    format!(
        r#"[package]
name = "{name}"
version = "0.1.0"
description = "Generated by tock from a no_cap rule. Settles a market on the ${ticker} feed."
edition.workspace = true
rust-version.workspace = true
publish = false

[lib]
crate-type = ["cdylib", "lib"]
name = "{name}"

[features]
default = []
cpi = ["no-entrypoint"]
no-entrypoint = []
no-log-ix-name = []
idl-build = ["anchor-lang/idl-build"]
anchor-debug = []
custom-heap = []
custom-panic = []

[dependencies]
anchor-lang = "1.2.0"

[lints.rust]
unexpected_cfgs = {{ level = "warn", check-cfg = ['cfg(target_os, values("solana"))'] }}
"#,
        ticker = r.ticker
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha256_known_answers() {
        assert_eq!(
            hex(&sha256(b"")),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            hex(&sha256(b"abc")),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        let long = vec![b'a'; 1000];
        assert_eq!(
            hex(&sha256(&long)),
            "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3"
        );
    }

    #[test]
    fn dates_round_trip() {
        for d in ["1970-01-01", "2026-11-28", "2000-02-29", "1986-02-15"] {
            assert_eq!(civil_from_days(days_from_civil(d).unwrap()), d);
        }
        // 2026-11-28 is a Saturday: (days + 4) mod 7 == 6.
        assert_eq!((days_from_civil("2026-11-28").unwrap() + 4).rem_euclid(7), 6);
    }

    #[test]
    fn numbers_are_plain() {
        assert_eq!(plain_number("2048"), Some(2048.0));
        assert_eq!(plain_number("-4.5e1"), Some(-45.0));
        for s in ["", "NaN", "inf", "0x10", "1e", ".", "1,000"] {
            assert_eq!(plain_number(s), None, "{s}");
        }
    }

    #[test]
    fn csv_quotes() {
        assert_eq!(
            csv_fields(r#""AK","1986-02-15",6, "a ""b"", c""#),
            vec!["AK", "1986-02-15", "6", "a \"b\", c"]
        );
    }

    #[test]
    fn base58_of_known_bytes() {
        assert_eq!(base58(&[0u8; 32]), "11111111111111111111111111111111");
    }
}
