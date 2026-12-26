//! `vintage`: which version of a revised number a rule uses. The two examples read the Bureau of Labor
//! Statistics' own answers of 2026-10-05 and 2026-12-13, and the daily proofs Tickerz stamped in Bitcoin.

mod common;

use common::root;
use std::collections::BTreeMap;
use tock::rule::{self, Copy, Reading, Rule};

/// Every rule written before `vintage` existed: its hash, and the sha256 of all it compiled to at 51b2667
/// (words, JSON, bindings, counter, program and manifest, in that order).
const BEFORE_VINTAGE: [(&str, &str, &str); 5] = [
    (
        "corecpi",
        "0a4181a3cc2f94ebafcc3ee9892aa0705161dca2f5be0f97b60b70aa52e5b81f",
        "f768dfbc934a17776d174ec541ee1b8a0f0df8323159b19c5357bd1e96bdfe36",
    ),
    (
        "cpi",
        "ae4f1facc1c55ad77e63ed5de980c7e9750ba102540610755a1a0886db6469e6",
        "d37dd4658108e99112e9a36e8aad12ea84a85259a0c21279552055a72283b6ef",
    ),
    (
        "jobs",
        "fa58c024b1fe9b6d85f9784ebbed8c4574c203a4940306369de01a56e54038b3",
        "7b3d92adc1a87e04661a9822d59c571f39cabb7b6f6d7cd6add82538d212dbb7",
    ),
    (
        "layoffs",
        "366fbd018f1631f043a6a21e4145e4ec60296b35de6c89c6f43bbf34f429018f",
        "5015ad6972858ff49daab5e3a16f0f17efa8a88be5b3087aeb1d389d7bbfcd03",
    ),
    (
        "unemp",
        "4b17d1f22013f9b44f044929eed136f4e108854a087e6b34620edbdf915ad556",
        "21eb0dcf353a8d798c23958aedef2b3123f354fd4176a6f4e2e496edfc104793",
    ),
];

fn read(path: &str) -> String {
    std::fs::read_to_string(root().join(path)).unwrap_or_else(|e| panic!("{path}: {e}"))
}

fn one(src: &str) -> Rule {
    rule::from_source(src).unwrap_or_else(|d| panic!("{d:?}")).remove(0)
}

fn copy(recorded: &str, text: &str) -> Copy {
    Copy {
        recorded: recorded.into(),
        text: text.into(),
    }
}

/// The dated copies in a folder, as `tock count` reads them.
fn copies(dir: &str) -> Vec<Copy> {
    let mut out = vec![];
    for entry in std::fs::read_dir(root().join(dir)).unwrap() {
        let path = entry.unwrap().path();
        let name = path.file_name().unwrap().to_str().unwrap().to_owned();
        out.push(copy(&name[..10], &std::fs::read_to_string(&path).unwrap()));
    }
    out
}

/// A period, its number and the day of the copy it came from.
type Row = (String, i64, String);

fn rows(all: BTreeMap<String, Reading>) -> Vec<Row> {
    let flat = |(period, Reading { value, recorded })| (period, value, recorded);
    all.into_iter().map(flat).collect()
}

fn counted(r: &Rule, copies: &[Copy], since: &str, today: &str) -> Vec<Row> {
    rows(rule::count_copies(r, copies, since, today).unwrap_or_else(|e| panic!("{e}")))
}

/// The generated TypeScript counter on several archives in one Node process: what each gives, or its error.
fn ts(r: &Rule, runs: &[(Vec<Copy>, &str, &str)]) -> Vec<Result<Vec<Row>, String>> {
    static RUN: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    let n = RUN.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
    let dir = std::env::temp_dir().join(format!("tock-vintage-{}-{n}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(dir.join("count.ts"), rule::typescript(r, "rules/test.shi")).unwrap();
    let runs: Vec<serde_json::Value> = runs
        .iter()
        .map(|(copies, since, today)| {
            let copies: Vec<_> = copies
                .iter()
                .map(|c| serde_json::json!({"recorded": c.recorded, "text": c.text}))
                .collect();
            serde_json::json!({"copies": copies, "since": since, "today": today})
        })
        .collect();
    std::fs::write(dir.join("runs.json"), serde_json::to_string(&runs).unwrap()).unwrap();
    std::fs::write(
        dir.join("run.mts"),
        r#"import { readFileSync } from "node:fs";
import * as counter from "./count.ts";
const runs = JSON.parse(readFileSync(new URL("./runs.json", import.meta.url), "utf8"));
console.log(JSON.stringify(runs.map(({ copies, since, today }) => {
  try { return { ok: [...counter.count(copies, { since, today })].map(([p, r]) => [p, r.value, r.recorded]) }; }
  catch (e) { return { error: (e as Error).message }; }
})));
"#,
    )
    .unwrap();
    let out = std::process::Command::new("node")
        .args(["--experimental-strip-types", "--no-warnings"])
        .arg(dir.join("run.mts"))
        .output()
        .expect("node 22 or later runs the generated TypeScript counter");
    let _ = std::fs::remove_dir_all(&dir);
    assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
    let answers: Vec<serde_json::Value> = serde_json::from_slice(&out.stdout).unwrap();
    let text = |v: &serde_json::Value| v.as_str().unwrap().to_owned();
    answers
        .iter()
        .map(|a| match a.get("ok") {
            Some(rows) => Ok(rows
                .as_array()
                .unwrap()
                .iter()
                .map(|x| (text(&x[0]), x[1].as_i64().unwrap(), text(&x[2])))
                .collect()),
            None => Err(text(&a["error"])),
        })
        .collect()
}

const CORRECTED: &str = "the hash a signed report names, itself or inside its own rule as typeshi_rule_sha256. */";

#[test]
fn a_rule_with_no_vintage_compiles_to_the_bytes_it_always_did() {
    for (name, hash, all) in BEFORE_VINTAGE {
        let from = format!("rules/{name}.shi");
        let r = one(&read(&from));
        assert_eq!(r.vintage, None, "{name}");
        assert_eq!(r.hash(), hash, "{name}");
        let compiled = [
            rule::text(&r, &from),
            r.json(),
            r.bindings_json(),
            rule::typescript(&r, &from),
            rule::anchor(&r, &from).unwrap(),
            rule::anchor_manifest(&r),
        ]
        .concat();
        // One comment was corrected on Dec 23 2026. Everything else must still be the bytes pinned before vintages.
        let compiled = compiled.replace(
            CORRECTED,
            "the hash the Solana feed holds and every signed report names. */",
        );
        // The compiler was named typeshi until Dec 25 2026. With the old name back, every byte is the one pinned.
        let compiled = compiled.replace("tock", "typeshi");
        // Index reads were written out for noUncheckedIndexedAccess on Dec 26 2026, with the same results. Undone here.
        let compiled = compiled
            .replace("    const line = lines[i];\n    if (!line) continue;\n    const f = fields(line);", "    if (!lines[i]) continue;\n    const f = fields(lines[i]);")
            .replace("  const start = counted[0];\n  const floor = start !== undefined && start[0] > since ? start[0] : since;", "  const floor = counted.length > 0 && counted[0][0] > since ? counted[0][0] : since;")
            .replace("    for (let gone = counted[lo]; gone !== undefined && gone[0] < first; gone = counted[++lo]) total -= gone[1];", "    while (counted[lo][0] < first) total -= counted[lo++][1];")
            .replace("BigInt((match[1] ?? \"\") + (match[2] ?? \"\") + (match[3] ?? \"\").padEnd(3, \"0\"))", "BigInt(match[1] + match[2] + (match[3] ?? \"\").padEnd(3, \"0\"))");
        // A weekly or monthly sum refuses a row on another day since Dec 26 2026, where it skipped it. Undone here.
        let compiled = compiled
            .replace("    const anotherDay = (ENDS_ON >= 0 && new Date(t).getUTCDay() !== ENDS_ON) || (MONTHLY && period.slice(8, 10) !== \"01\");\n", "    if (ENDS_ON >= 0 && new Date(t).getUTCDay() !== ENDS_ON) continue;\n    if (MONTHLY && period.slice(8, 10) !== \"01\") continue;\n")
            .replace("    // The number is said to cover the whole period, and this row of it would be left out: refuse the file.\n    if (anotherDay) throw new Error(\"source_row_on_another_day\");\n", "")
            .replace("A row belongs to a week only when it is dated on the Saturday it ends on. The counters refuse the whole file when a row they would count, from the start date asked for on, is dated on any other day: a file of daily dates is never counted by week.\n", "");
        assert_eq!(rule::hex(&rule::sha256(compiled.as_bytes())), all, "{name} changed");
    }
}

#[test]
fn the_same_question_has_two_answers_until_the_rule_names_the_version() {
    let archive = copies("examples/vintage/releases");
    let first = one(&read("examples/vintage/jobs_first.shi"));
    let as_of = one(&read("examples/vintage/jobs_as_of.shi"));
    assert_ne!(first.hash(), as_of.hash(), "the vintage is in the hash");
    let september = |r: &Rule| {
        let all = counted(r, &archive, "2026-09-01", "2026-12-23");
        assert_eq!(
            ts(r, &[(archive.clone(), "2026-09-01", "2026-12-23")]),
            [Ok(all.clone())]
        );
        all[0].clone()
    };
    // Were more than 25,000 jobs added in September 2026?
    assert_eq!(september(&first), ("2026-09-01".into(), 29_000, "2026-10-05".into()));
    assert_eq!(september(&as_of), ("2026-09-01".into(), 3_000, "2026-12-13".into()));
    // August was already a month old in the first copy, so what it says about August is a revision: the Bureau
    // first published 162,000. October has no copy from its own month. Neither is passed off as first.
    let periods: Vec<String> = counted(&first, &archive, "0000-01-01", "2026-12-23")
        .into_iter()
        .map(|x| x.0)
        .collect();
    assert_eq!(periods, ["2026-09-01", "2026-11-01"]);
}

/// The words a sentence needs to agree with its `vintage` line.
fn words(vintage: &str) -> String {
    match vintage.split('"').nth(1) {
        Some(day) => format!(" As it stood on {day}."),
        None if vintage.contains("first") => " As first published.".into(),
        None => String::new(),
    }
}

/// The $JOBS rows of two daily proofs (tickerz-open daily-proofs), counted as a JSON source.
fn proofs(vintage: &str) -> Rule {
    let src = read("rules/layoffs.shi");
    let head = &src[src.find("no_cap").unwrap()..src.find("    // where the data comes from").unwrap()];
    one(&format!(
        r#"{}
    read json "https://github.com/tickerzhq/tickerz-open/tree/main/daily-proofs" {{
        rows at "rows";
        one_row_per "ticker" = ticker;
        period month = period;
        value "jobs" = value;
    }}
    sum over 1 "ticker";
    seasonally_adjusted;
    no rounding;
    still_filling 0;
    close {{ lands about 7 days after "the jobs report"; open until all 1 in; never lands => void; corrections append; }}
    {vintage}
}}"#,
        head.replace("LAYOFFS", "JOBS")
            .replace(" Not seasonally adjusted. The week ends Saturday.", &words(vintage))
    ))
}

#[test]
fn october_2026_settles_both_ways_from_the_daily_proofs() {
    let archive = copies("tests/fixtures/rules/jobs-proofs");
    let october = |vintage: &str| {
        let r = proofs(vintage);
        let all = counted(&r, &archive, "0000-01-01", "2026-12-23");
        assert_eq!(
            ts(&r, &[(archive.clone(), "0000-01-01", "2026-12-23")]),
            [Ok(all.clone())]
        );
        (all[0].1, all[0].2.clone())
    };
    assert_eq!(october("vintage first_published;"), (165_000, "2026-11-07".into()));
    assert_eq!(october("vintage as_of \"2026-11-07\";"), (165_000, "2026-11-07".into()));
    assert_eq!(october("vintage as_of \"2026-12-05\";"), (144_000, "2026-12-05".into()));
    assert_eq!(october("vintage latest;"), (144_000, "2026-12-05".into()));
}

#[test]
fn only_the_copy_recorded_on_the_day_is_opened() {
    let r = proofs("vintage as_of \"2026-11-07\";");
    let mut archive = copies("tests/fixtures/rules/jobs-proofs");
    let before = counted(&r, &archive, "0000-01-01", "2026-12-23");
    // Not JSON at all, twice on one day: reading either would fail, so a pass means neither was read.
    archive.push(copy("2026-12-01", "not a document"));
    archive.push(copy("2026-12-01", "not a document"));
    archive.push(copy("2026-11-06", "not a document"));
    assert_eq!(counted(&r, &archive, "0000-01-01", "2026-12-23"), before);
    let late = (archive.clone(), "0000-01-01", "2026-12-23");
    // The day itself is not over at any time on 2026-11-07, so nothing is final yet.
    assert_eq!(counted(&r, &archive, "0000-01-01", "2026-11-07"), []);
    let early = (archive.clone(), "0000-01-01", "2026-11-07");
    // The day's own copy is read, and this one can't be.
    archive.retain(|c| c.recorded != "2026-11-07");
    archive.push(copy("2026-11-07", "not a document"));
    assert!(rule::count_copies(&r, &archive, "0000-01-01", "2026-12-23").is_err());
    let on_the_day = (archive, "0000-01-01", "2026-12-23");
    assert_eq!(
        ts(&r, &[late, early, on_the_day]),
        [
            Ok(before),
            Ok(vec![]),
            Err("source_changed_shape (the copy recorded on 2026-11-07)".into())
        ]
    );
}

/// Every archive a small seeded generator makes: both counters agree, and copies added later change no settled number.
#[test]
fn both_counters_agree_and_later_copies_change_nothing() {
    let daily = |vintage: &str| {
        let src = read("rules/layoffs.shi")
            .replace("week ending saturday = rptdate", "day = rptdate")
            .replace(" The week ends Saturday.", &words(vintage))
            .replace("sum over 53", "sum over 1")
            .replace("open until all 53 in", "open until all 1 in")
            .replace("    // how a market settles on it\n", &format!("    {vintage}\n"));
        // `latest` may count, but no market may settle on it.
        one(&match vintage {
            "vintage latest;" => src
                .lines()
                .filter(|l| !l.contains("settle on"))
                .collect::<Vec<_>>()
                .join("\n"),
            _ => src,
        })
    };
    let mut seed = 20_261_223u64;
    let mut next = |n: u64| {
        seed = seed
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        (seed >> 33) % n
    };
    let mut archives: Vec<Vec<Copy>> = vec![];
    for _ in 0..600 {
        let mut days: Vec<u64> = (0..1 + next(6)).map(|_| 1 + next(20)).collect();
        days.sort_unstable();
        days.dedup();
        let mut archive: Vec<Copy> = days
            .iter()
            .map(|day| {
                let rows: Vec<String> = (0..next(8))
                    .map(|_| {
                        // One figure in five can't be read: its day is on the copy, and not counted.
                        let value = ["0", "1", "2", "3", "-"][next(5) as usize];
                        format!("CA,2026-12-{:02},{value}", 1 + next(22))
                    })
                    .collect();
                copy(
                    &format!("2026-12-{day:02}"),
                    &format!("st,rptdate,c3\n{}\n", rows.join("\n")),
                )
            })
            .collect();
        // The order of the archive does not matter.
        archive.reverse();
        archives.push(archive);
    }
    let mut readings = 0;
    for vintage in [
        "vintage first_published;",
        "vintage as_of \"2026-12-10\";",
        "vintage latest;",
    ] {
        let r = daily(vintage);
        let mut runs = vec![];
        let mut native = vec![];
        for archive in &archives {
            for today in ["2026-12-10", "2026-12-11", "2026-12-23"] {
                native.push(rule::count_copies(&r, archive, "2026-12-02", today).map(rows));
                runs.push((archive.clone(), "2026-12-02", today));
            }
            if vintage == "vintage latest;" {
                continue;
            }
            // On 2026-12-11 the number is settled; every copy after that day arrives later.
            let known: Vec<Copy> = archive
                .iter()
                .filter(|c| c.recorded.as_str() < "2026-12-11")
                .cloned()
                .collect();
            let then = rule::count_copies(&r, &known, "0000-01-01", "2026-12-11");
            let now = rule::count_copies(&r, archive, "0000-01-01", "2026-12-23");
            if vintage.contains("as_of") && !archive.iter().any(|c| c.recorded == "2026-12-10") {
                assert_eq!(then, Err("no_copy_on_as_of_day".into()));
                assert_eq!(now, then);
                continue;
            }
            let (then, now) = (then.unwrap(), now.unwrap());
            for (period, reading) in &then {
                assert_eq!(now.get(period), Some(reading), "{vintage} {period} {archive:?}");
                readings += 1;
            }
            if vintage.contains("as_of") {
                assert_eq!(then, now, "{archive:?}");
                assert!(now.values().all(|x| x.recorded == "2026-12-10"));
            }
        }
        assert_eq!(ts(&r, &runs), native, "{vintage}");
    }
    assert!(readings > 100, "the archives must hold readings: {readings}");
}

#[test]
fn an_older_copy_never_stands_in_for_the_day_named() {
    // The newest copy kept by 2026-12-13 says 29,000. The source said 3,000 that day, and only a copy shows it.
    let r = one(&read("examples/vintage/jobs_as_of.shi"));
    let mut archive = copies("examples/vintage/releases");
    archive.retain(|c| c.recorded == "2026-10-05");
    let none = Err("no_copy_on_as_of_day".to_string());
    assert_eq!(rule::count_copies(&r, &archive, "0000-01-01", "2026-12-23"), none);
    assert_eq!(
        ts(&r, &[(archive.clone(), "0000-01-01", "2026-12-23")]),
        [none.map(rows)]
    );
    assert!(tock::proof::vintage(&r, &archive, "2026-07-01", "2026-12-23").is_err());
}

#[test]
fn a_copy_that_drops_its_newest_month_makes_no_revision_first() {
    let r = one(&read("examples/vintage/jobs_first.shi"));
    let mut archive = copies("examples/vintage/releases");
    let before = counted(&r, &archive, "0000-01-01", "2026-12-23");
    // The answer of 2026-12-13 again a week later, without November: October, already revised, is newest again.
    let text = &archive.iter().find(|c| c.recorded == "2026-12-13").unwrap().text;
    let mut answer: serde_json::Value = serde_json::from_str(text).unwrap();
    let months = answer["Results"]["series"][0]["data"].as_array_mut().unwrap();
    let all = months.len();
    months.retain(|m| !(m["year"] == "2026" && m["period"] == "M11"));
    assert_eq!(months.len(), all - 1);
    archive.push(copy("2026-12-20", &answer.to_string()));
    assert_eq!(counted(&r, &archive, "0000-01-01", "2026-12-23"), before);
    assert_eq!(ts(&r, &[(archive, "0000-01-01", "2026-12-23")]), [Ok(before)]);
}

/// The levels of a payroll release, as the Bureau's API answers.
fn release(levels: &[(&str, &str)]) -> String {
    let rows: Vec<_> = levels
        .iter()
        .map(|(month, level)| serde_json::json!({"year": &month[..4], "period": format!("M{}", &month[5..]), "value": level}))
        .collect();
    serde_json::json!({"status": "REQUEST_SUCCEEDED", "Results": {"series": [{"seriesID": "CES0000000001", "data": rows}]}})
        .to_string()
}

#[test]
fn a_newest_month_that_cannot_be_counted_makes_no_revision_first() {
    let r = one(&read("examples/vintage/jobs_first.shi"));
    let check = |archive: Vec<Copy>, want: &[(&str, i64, &str)]| {
        let want: Vec<Row> = want
            .iter()
            .map(|(p, v, d)| (p.to_string(), *v, d.to_string()))
            .collect();
        assert_eq!(counted(&r, &archive, "0000-01-01", "2026-12-23"), want);
        assert_eq!(ts(&r, &[(archive, "0000-01-01", "2026-12-23")]), [Ok(want)]);
    };
    // The Bureau published no October 2025, so November has no change and September is a revised number.
    let gap = [
        ("2025-11", "159500"),
        ("2025-10", "-"),
        ("2025-09", "159100"),
        ("2025-08", "159000"),
    ];
    let first = copy("2025-12-18", &release(&gap));
    check(vec![first.clone()], &[]);
    // A later copy without November does not make September new: an earlier copy already had November.
    let dropped = copy("2025-12-20", &release(&gap[2..]));
    check(vec![first.clone(), dropped], &[]);
    // November counts from the first copy that can count it, while it is still the newest month.
    let mut filled = gap;
    filled[1].1 = "159450";
    let filled = copy("2025-12-22", &release(&filled));
    check(
        vec![first.clone(), filled.clone()],
        &[("2025-11-01", 50_000, "2025-12-22")],
    );
    // Once December is out, November is a revised number and stays out.
    let december = copy(
        "2026-01-09",
        &release(&[("2025-12", "159600"), ("2025-11", "159520"), ("2025-10", "159450")]),
    );
    check(
        vec![first.clone(), december.clone()],
        &[("2025-12-01", 80_000, "2026-01-09")],
    );
    // The Lean replay makes the same choice.
    let lean = tock::proof::vintage(&r, &[first, filled, december], "2025-08-01", "2026-12-23").unwrap();
    assert!(
        lean.contains(":= [(24310, 50000, 20444), (24311, 80000, 20462)]"),
        "{lean}"
    );
}

/// A row whose figure can't be read still puts its day on the copy, in JSON as in CSV and in both counters.
#[test]
fn a_json_row_with_no_figure_still_names_its_day() {
    let r = one(r#"
no_cap EVICTIONS {
    version 1 from "2026-12-23";
    rulebook "Example";
    counts "Eviction filings logged in the day, added across the two boroughs, as first published.";
    unit "filing" "filings";
    decimals 0;
    grade candidate;
    source "City court filings" { page "https://data.example.gov/evictions"; terms "Open data, CC0."; }
    rights clean { terms_page "https://data.example.gov/terms"; clause "Open data."; read_on "2026-12-09"; }
    read json "https://data.example.gov/api/evictions.json" {
        rows at "data.items";
        one_row_per "borough" = Borough;
        period day = "filed-on";
        value "filings" = n;
    }
    sum over 2 "boroughs";
    not seasonally_adjusted;
    no rounding;
    still_filling 0;
    vintage first_published;
    close {
        lands about 2 days after "the court's daily file";
        open until all 2 in;
        never lands => void;
        corrections append;
    }
}
"#);
    let rows = |last: &str| {
        format!(
            r#"{{"data":{{"items":[null,{{"filed-on":"2026-12-04","Borough":"A","n":1}},{{"filed-on":"2026-12-04","Borough":"B","n":2}},{last}]}}}}"#
        )
    };
    let counts = |last: &str| {
        let archive = vec![copy("2026-12-08", &rows(last))];
        let native = counted(&r, &archive, "0000-01-01", "2026-12-23");
        assert_eq!(
            ts(&r, &[(archive, "0000-01-01", "2026-12-23")]),
            [Ok(native.clone())],
            "{last}"
        );
        native
    };
    // The next day is on the copy: its figure is missing, unreadable, or in for one borough of two.
    for last in [
        r#"{"filed-on":"2026-12-05"}"#,
        r#"{"filed-on":"2026-12-05","Borough":"A","n":null}"#,
        r#"{"filed-on":"2026-12-05T10:00","Borough":"A","n":4}"#,
    ] {
        assert_eq!(counts(last), [], "{last}");
    }
    // A day still open on the copy's own day, or a row with no day, hides nothing.
    for last in [
        r#"{"filed-on":"2026-12-08","Borough":"A","n":4}"#,
        r#"{"Borough":"A","n":4}"#,
    ] {
        assert_eq!(counts(last), [("2026-12-04".into(), 3, "2026-12-08".into())], "{last}");
    }
}

/// A layoffs rule read by the day, summed over two states, with its newest `still` days left out.
fn two_states(still: u32) -> Rule {
    let src = read("rules/layoffs.shi")
        .replace("week ending saturday = rptdate", "day = rptdate")
        .replace(" The week ends Saturday.", &words("vintage first_published;"))
        .replace("sum over 53", "sum over 2")
        .replace("open until all 53 in", "open until all 2 in")
        .replace("    // how a market settles on it\n", "    vintage first_published;\n");
    let r = one(&with_still_filling(&src, still));
    assert_eq!(r.still_filling, still);
    r
}

fn with_still_filling(src: &str, still: u32) -> String {
    src.lines()
        .map(|l| match l.trim_start().starts_with("still_filling ") {
            true => format!("    still_filling {still};"),
            false => l.to_string(),
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// The newest day is always in for one state of two. With one day left out as still filling in, the day
/// before it counts from each copy, in both counters.
#[test]
fn a_day_still_filling_in_does_not_hide_the_day_before_it() {
    let archive: Vec<Copy> = (5..=8)
        .map(|day| {
            let mut text = "st,rptdate,c3\n".to_string();
            for d in 1..day {
                text += &format!("CA,2026-12-{d:02},{d}\n");
                if d + 1 < day {
                    text += &format!("NY,2026-12-{d:02},0\n");
                }
            }
            copy(&format!("2026-12-{day:02}"), &text)
        })
        .collect();
    for (still, want) in [(0, vec![]), (1, vec![3, 4, 5, 6])] {
        let r = two_states(still);
        let want: Vec<Row> = want
            .iter()
            .map(|d| (format!("2026-12-{d:02}"), *d as i64, format!("2026-12-{:02}", d + 2)))
            .collect();
        assert_eq!(counted(&r, &archive, "0000-01-01", "2026-12-23"), want, "{still}");
        assert_eq!(
            ts(&r, &[(archive.clone(), "0000-01-01", "2026-12-23")]),
            [Ok(want)],
            "{still}"
        );
    }
}

/// A placeholder far in the future is not over, so it hides no month.
#[test]
fn a_placeholder_in_the_year_9999_hides_nothing() {
    let r = one(&read("examples/vintage/jobs_first.shi"));
    let archive = vec![copy(
        "2026-10-05",
        &release(&[
            ("9999-12", "-"),
            ("9999-11", "1"),
            ("2026-09", "101"),
            ("2026-08", "100"),
        ]),
    )];
    let want: Vec<Row> = vec![("2026-09-01".into(), 1000, "2026-10-05".into())];
    assert_eq!(counted(&r, &archive, "0000-01-01", "2026-12-23"), want);
    assert_eq!(ts(&r, &[(archive, "0000-01-01", "2026-12-23")]), [Ok(want)]);
}

#[test]
fn today_is_a_day_and_not_a_time() {
    // `2026-12-13T09:00:00Z` sorts after `2026-12-13`, and that day is not over.
    let r = one(&read("examples/vintage/jobs_as_of.shi"));
    let archive = copies("examples/vintage/releases");
    for today in ["2026-12-13T09:00:00Z", "2026-12-13 ", "2026-13-01", "soon", ""] {
        let bad = Err("bad_today".to_string());
        assert_eq!(rule::count_copies(&r, &archive, "0000-01-01", today), bad, "{today}");
        assert_eq!(
            ts(&r, &[(archive.clone(), "0000-01-01", today)]),
            [bad.map(rows)],
            "{today}"
        );
    }
}

#[test]
fn an_archive_without_honest_days_is_refused_by_both() {
    let r = one(&read("examples/vintage/jobs_first.shi"));
    let text = &copies("examples/vintage/releases")[0].text;
    for (days, want) in [
        (vec!["2026-10-05", "2026-10-05"], "duplicate_recorded_day"),
        (vec!["2026-02-30"], "bad_recorded_day"),
        (vec!["Oct 5"], "bad_recorded_day"),
    ] {
        let archive: Vec<Copy> = days.iter().map(|d| copy(d, text)).collect();
        assert_eq!(
            rule::count_copies(&r, &archive, "0000-01-01", "2026-12-23"),
            Err(want.to_string())
        );
        assert_eq!(ts(&r, &[(archive, "0000-01-01", "2026-12-23")]), [Err(want.into())]);
    }
    // One file does not say when it was recorded, so neither counter takes one.
    assert!(rule::count(&r, text, "0000-01-01", "2026-12-23")
        .unwrap_err()
        .contains("dated copies"));
    let code = rule::typescript(&r, "r.shi");
    assert!(code.contains("function countCopy(") && !code.contains("export function countCopy("));
    assert_eq!(code.matches("export function count(").count(), 1);
}

#[test]
fn shi010_refuses_a_market_on_a_number_that_can_change() {
    let refused = |src: &str| -> Vec<tock::Diag> {
        match rule::from_source(src) {
            Err(d) => d,
            Ok(_) => vec![],
        }
    };
    let src = read("examples/vintage/jobs_first.shi");
    let line = "    vintage first_published;\n";
    let none = refused(&src.replace(line, ""));
    assert_eq!(none.len(), 1, "{none:?}");
    assert_eq!(none[0].code, Some("SHI010"));
    let shown = none[0].render("jobs.shi", &src.replace(line, ""), false);
    for part in [
        "settle on solana",
        "never says which version",
        "add `vintage first_published;`",
    ] {
        assert!(shown.contains(part), "{shown}");
    }
    let latest = src
        .replace(line, "    vintage latest;\n")
        .replace(", as first published.", ".");
    let found = refused(&latest);
    assert_eq!(found.iter().map(|d| d.code).collect::<Vec<_>>(), [Some("SHI010")]);
    // With no market on it, the latest number can be counted, and the rule says no market may settle on it.
    let chart: String = latest
        .lines()
        .filter(|l| !l.contains("settle on"))
        .map(|l| format!("{l}\n"))
        .collect();
    let r = one(&chart);
    assert!(!rule::settleable(&r));
    assert!(r.json().contains(r#""settleable":false"#));
    assert!(rule::text(&r, "r.shi").contains("No market may settle on it"));
    // A rule from before the line existed keeps compiling.
    let old = src
        .replace(line, "")
        .replace("from \"2026-12-23\"", "from \"2026-12-22\"");
    assert!(rule::vintage_unstated(&one(&old)));
}

#[test]
fn a_new_rule_with_no_vintage_never_says_a_market_may_settle() {
    let src = read("examples/vintage/jobs_first.shi");
    let bare: String = src
        .lines()
        .filter(|l| !l.contains("settle on") && !l.contains("vintage first"))
        .map(|l| format!("{l}\n"))
        .collect();
    let new = one(&bare);
    assert!(!rule::settleable(&new) && rule::vintage_unstated(&new));
    assert!(new.json().contains(r#""settleable":false"#));
    let text = rule::text(&new, "r.shi");
    assert!(text.contains("No market may settle on it: the rule never says which version"));
    assert!(!text.contains("A market may settle on it."));
    // The same words from the day before keep what they compiled to.
    let old = one(&bare.replace("from \"2026-12-23\"", "from \"2026-12-22\""));
    assert!(rule::settleable(&old) && !rule::vintage_unstated(&old));
}

#[test]
fn the_sentence_and_the_vintage_name_one_version() {
    let first = read("examples/vintage/jobs_first.shi");
    let as_of = read("examples/vintage/jobs_as_of.shi");
    let codes = |src: &str| -> Vec<Option<&str>> {
        match rule::from_source(src) {
            Err(d) => d.iter().map(|d| d.code).collect(),
            Ok(_) => vec![],
        }
    };
    assert!(codes(&first).is_empty() && codes(&as_of).is_empty());
    let (says_first, says_day) = (", as first published.", ", as it stood on 2026-12-13.");
    assert!(first.contains(says_first) && as_of.contains(says_day));
    for said in [
        ".",
        ", with every revision.",
        ", as first published, with every revision.",
        ", the latest, as first published.",
    ] {
        assert_eq!(codes(&first.replace(says_first, said)), [Some("SHI009")], "{said}");
    }
    for said in [
        ".",
        ", as it stood on 2027-01-31.",
        ", as it stood on 2026-12-13, or on 2027-01-31.",
        ", as first published by 2026-12-13.",
        ", the latest on 2026-12-13.",
    ] {
        assert_eq!(codes(&as_of.replace(says_day, said)), [Some("SHI009")], "{said}");
    }
    let chart = |said: &str| {
        let src = first.replace("vintage first_published;", "vintage latest;");
        let src: Vec<&str> = src.lines().filter(|l| !l.contains("settle on")).collect();
        codes(&src.join("\n").replace(says_first, said)).len()
    };
    assert_eq!([chart("."), chart(says_first), chart(says_day)], [0, 1, 1]);
}

#[test]
fn a_vintage_that_names_no_version_is_not_a_statement() {
    let src = read("examples/vintage/jobs_first.shi");
    for bad in [
        "vintage;",
        "vintage newest;",
        "vintage as_of;",
        "vintage as_of \"2026-02-30\";",
        "vintage as_of \"soon\";",
        "vintage first_published \"2026-12-31\";",
        "vintage first_published; vintage first_published;",
    ] {
        assert!(
            rule::from_source(&src.replace("vintage first_published;", bad)).is_err(),
            "{bad}"
        );
    }
}

#[test]
fn the_vintage_examples_are_fresh() {
    let mut programs = BTreeMap::new();
    for name in ["jobs_first", "jobs_as_of"] {
        let from = format!("examples/vintage/{name}.shi");
        let r = one(&read(&from));
        let program = format!("examples/trenches/programs/{}", rule::program_name(&r));
        for (path, fresh) in [
            (format!("examples/vintage/{name}/RULE.md"), rule::text(&r, &from)),
            (format!("examples/vintage/{name}/rule.json"), format!("{}\n", r.json())),
            (format!("examples/vintage/{name}/count.ts"), rule::typescript(&r, &from)),
            (format!("{program}/src/lib.rs"), rule::anchor(&r, &from).unwrap()),
            (format!("{program}/Cargo.toml"), rule::anchor_manifest(&r)),
        ] {
            assert_eq!(read(&path), fresh, "{path} is stale: run scripts/vintage-example.sh");
        }
        let text = rule::text(&r, &from);
        assert!(!text.contains('\u{2014}') && !text.contains('\u{2013}'));
        let code = rule::anchor(&r, &from).unwrap();
        let id = code.split("declare_id!(").nth(1).unwrap()[..46].to_owned();
        assert!(programs.insert(id, name).is_none(), "each vintage is its own program");
    }
}

#[test]
fn the_cli_counts_a_folder_and_says_where_each_number_came_from() {
    let run = |args: &[&str]| {
        let out = std::process::Command::new(env!("CARGO_BIN_EXE_tock"))
            .current_dir(root())
            .args(args)
            .output()
            .unwrap();
        let text = |b: Vec<u8>| String::from_utf8(b).unwrap();
        (out.status.success(), text(out.stdout), text(out.stderr))
    };
    let rule = "examples/vintage/jobs_first.shi";
    let (ok, out, _) = run(&["count", rule, "examples/vintage/releases", "--today", "2026-12-23"]);
    assert!(ok);
    assert_eq!(
        out,
        "2026-09-01 29000 recorded 2026-10-05\n2026-11-01 -6000 recorded 2026-12-13\n"
    );
    let (ok, _, why) = run(&["count", rule, "examples/vintage/releases/2026-12-13.json"]);
    assert!(!ok && why.contains("a folder of copies named by the day"), "{why}");
    // Files that arrive after the day can't stop a settled count, whatever they are.
    let dir = std::env::temp_dir().join(format!("tock-late-{}", std::process::id()));
    std::fs::create_dir_all(dir.join("2026-12-20.json")).unwrap();
    for late in ["2026-12-21-a.json", "2026-12-21-b.json", "notes.txt"] {
        std::fs::write(dir.join(late), "not a document").unwrap();
    }
    let folder = dir.to_str().unwrap();
    let count = |emit: &[&str]| {
        let base = [
            "count",
            "examples/vintage/jobs_as_of.shi",
            folder,
            "--today",
            "2026-12-23",
        ];
        run(&[&base[..], &["--since", "2026-09-01"], emit].concat())
    };
    let (ok, out, why) = count(&[]);
    assert!(!ok && out.is_empty() && why.contains("no_copy_on_as_of_day"), "{why}");
    let day = "examples/vintage/releases/2026-12-13.json";
    std::fs::copy(root().join(day), dir.join("2026-12-13.json")).unwrap();
    let (ok, out, why) = count(&[]);
    assert!(ok && out.starts_with("2026-09-01 3000 recorded 2026-12-13\n"), "{why}");
    let (ok, _, why) = count(&["--emit", "lean"]);
    assert!(ok, "{why}");
    // `latest` opens its newest copy alone. 2026-12-01.json is a folder, which can't be read; its day still counts once.
    let newest = dir.join("newest");
    std::fs::create_dir_all(newest.join("2026-12-01.json")).unwrap();
    std::fs::copy(root().join(day), newest.join("2026-12-13.json")).unwrap();
    let source = read("examples/vintage/jobs_first.shi");
    let latest = source
        .replace(", as first published.", ".")
        .replace("vintage first_published;", "vintage latest;");
    let latest: String = latest
        .split_inclusive('\n')
        .filter(|l| !l.contains("settle on"))
        .collect();
    std::fs::write(dir.join("latest.shi"), latest).unwrap();
    let rule = dir.join("latest.shi");
    let folder = newest.to_str().unwrap();
    let args = [
        "count",
        rule.to_str().unwrap(),
        folder,
        "--today",
        "2026-12-23",
        "--since",
        "2026-09-01",
    ];
    let (ok, out, why) = run(&args);
    assert!(
        ok && out.starts_with("2026-09-01 3000 recorded 2026-12-13\n"),
        "{out}{why}"
    );
    std::fs::write(newest.join("2026-12-01-again.json"), "").unwrap();
    let (ok, _, why) = run(&args);
    assert!(!ok && why.contains("duplicate_recorded_day"), "{why}");
    std::fs::remove_dir_all(&dir).unwrap();
    let (ok, _, why) = run(&["rule", "rules/jobs.shi", "--emit", "hash"]);
    assert!(ok && why.contains("never says which version"), "{why}");
}
