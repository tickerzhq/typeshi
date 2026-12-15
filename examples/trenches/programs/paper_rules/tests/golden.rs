//! Runs every rule in paper_rules.shi on the golden tables that tickerz's own src/lib/paper/rules.ts
//! wrote from engine/paper-rules.json (tests/fixtures/paper, written by scripts/paper-golden.mts at
//! the commit in source.json). A row that disagrees fails with its line. Three columns rules.ts does
//! not export come from the lines that state them (source.json, `derived`): `enters` from
//! engine/paper.py's entry test, `fair` from the fair line in rules.ts priceMilli and `crosses` from
//! the first step rules.ts fold reports stopped.

use paper_rules::*;

/// A table row: its line in the file and its fields.
type Row = (usize, Vec<String>);

fn table(name: &str) -> Vec<Row> {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../../tests/fixtures/paper/").to_owned() + name;
    let text = std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{path}: {e}"));
    let rows: Vec<_> = text
        .lines()
        .enumerate()
        .skip(1)
        .map(|(i, l)| (i + 1, l.split(',').map(str::to_owned).collect::<Vec<_>>()))
        .collect();
    assert!(!rows.is_empty(), "{name} has no rows");
    rows
}

fn int(s: &str) -> i64 {
    s.parse().unwrap_or_else(|e| panic!("{s}: {e}"))
}

fn opt(s: &str) -> Option<i64> {
    (s != "none").then(|| int(s))
}

fn boolean(s: &str) -> bool {
    match s {
        "true" => true,
        "false" => false,
        _ => panic!("not a bool: {s}"),
    }
}

#[test]
fn side_matches_rules_ts_and_entry_the_runner() {
    for (line, r) in table("side.csv") {
        let kind = match r[0].as_str() {
            "revert" => Kind::Revert,
            "continue" => Kind::Continue,
            k => panic!("kind {k}"),
        };
        let z = int(&r[1]);
        assert_eq!(enters(z), boolean(&r[2]), "side.csv:{line} enters (engine/paper.py)");
        assert_eq!(side_for(kind, z), int(&r[3]), "side.csv:{line} side");
    }
}

#[test]
fn outcome_and_pnl_match_rules_ts() {
    for (line, r) in table("outcome.csv") {
        let o = outcome_of(int(&r[0]), int(&r[1]));
        let want = match r[3].as_str() {
            "win" => Outcome::Win,
            "loss" => Outcome::Loss,
            "void" => Outcome::Void,
            o => panic!("outcome {o}"),
        };
        assert_eq!(o, want, "outcome.csv:{line}");
        assert_eq!(pnl_milli(o, int(&r[2])), int(&r[4]), "outcome.csv:{line} pnl");
    }
}

#[test]
fn price_matches_rules_ts() {
    let mut edges = 0;
    for (line, r) in table("price.csv") {
        let base: Vec<i64> = r[1]
            .split_whitespace()
            .flat_map(|run| {
                let (v, n) = run.split_once(':').unwrap();
                std::iter::repeat_n(int(v), int(n) as usize)
            })
            .collect();
        let (value, side) = (int(&r[2]), int(&r[3]));
        assert_eq!(
            fair_of(&base, value, side),
            opt(&r[4]),
            "price.csv:{line} fair, the line in priceMilli ({})",
            r[0]
        );
        assert_eq!(
            price_milli(&base, value, side),
            opt(&r[5]),
            "price.csv:{line} price ({})",
            r[0]
        );
        if r[0].starts_with("fair ") {
            edges += 1;
        }
    }
    // fair 0, 952, 953 and 1000 are in the table, each on both sides where a side can reach it.
    assert!(edges >= 11, "the edge prices are missing from price.csv");
}

#[test]
fn stop_matches_rules_ts_after_every_settlement() {
    let rows = table("stop.csv");
    let mut paths: Vec<(String, Vec<Row>)> = Vec::new();
    for (line, r) in rows {
        match paths.last_mut() {
            Some((name, steps)) if *name == r[0] => steps.push((line, r)),
            _ => paths.push((r[0].clone(), vec![(line, r)])),
        }
    }
    let mut mid_batch = 0;
    for (name, steps) in &paths {
        let mut book = Book::default();
        let pnls: Vec<i64> = steps.iter().map(|(_, r)| int(&r[3])).collect();
        for (k, (line, r)) in steps.iter().enumerate() {
            let pnl = int(&r[3]);
            let crosses = crosses_stop(book, pnl);
            book = step(book, pnl);
            let want = Book {
                cum: int(&r[4]),
                peak: int(&r[5]),
                max_drawdown: int(&r[6]),
                stopped: boolean(&r[7]),
            };
            assert_eq!(book, want, "stop.csv:{line} ({name})");
            assert_eq!(crosses, boolean(&r[8]), "stop.csv:{line} crosses ({name})");
            assert_eq!(fold(&pnls[..=k]), want, "stop.csv:{line} fold ({name})");
            let same_batch_after = steps.get(k + 1).is_some_and(|(_, n)| n[1] == r[1]);
            if crosses && same_batch_after {
                mid_batch += 1;
            }
        }
        assert_eq!(
            int(&steps.last().unwrap().1[2]) as usize,
            steps.len(),
            "{name}: steps out of order"
        );
    }
    assert!(
        mid_batch > 0,
        "no path in stop.csv crosses the stop with settlements after it in the same batch"
    );
}

#[test]
fn break_even_matches_rules_ts() {
    for (line, r) in table("edge.csv") {
        let (h, p) = (int(&r[0]), int(&r[1]));
        assert_eq!(edge_at(h, p), int(&r[2]), "edge.csv:{line}");
        assert_eq!(
            edge_at(h, p),
            STAKE_MILLI * (h - p),
            "edge.csv:{line}: break even is the price"
        );
    }
}

#[test]
fn rules_name_no_excluded_index() {
    for r in &RULES {
        for t in r.tickers {
            assert!(!EXCLUDED.contains(t), "{} names excluded {t}", r.id);
            assert_eq!(rule_for(t).map(|x| x.id), Some(r.id));
        }
    }
    for t in EXCLUDED {
        assert!(rule_for(t).is_none());
    }
    assert!(rule_for("SPX").is_none());
    assert_eq!(fair_milli(1, 0), None);
    assert_eq!(fair_milli(1, -1), None);
}
