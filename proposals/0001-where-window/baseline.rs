//! The plain baseline for proposal 0001: $HOURS70 written by hand in Rust with no typeshi, std only.
//! Usage: baseline <asset.json> <through YYYY-MM-DD>. Prints `YYYY-MM-DD count` for each day before `through`
//! whose 7 days were all read: the hourly scores at 70 or more in that day and the 6 before it.
use std::collections::BTreeMap;

fn days(date: &str) -> Option<i64> {
    let y: i64 = date.get(0..4)?.parse().ok()?;
    let m: i64 = date.get(5..7)?.parse().ok()?;
    let d: i64 = date.get(8..10)?.parse().ok()?;
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (m + if m > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    Some(era * 146097 + doe - 719468)
}

fn civil(z: i64) -> String {
    let z = z + 719468;
    let era = z.div_euclid(146097);
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    format!("{:04}-{:02}-{:02}", yoe + era * 400 + i64::from(m <= 2), m, d)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let doc = std::fs::read_to_string(&args[1]).expect("read the file");
    let through = days(&args[2]).expect("a YYYY-MM-DD date");
    // Each reading is `{"ts":"2026-11-24T17:45:00+00:00","score":3}`; a null score is not a reading.
    let mut hits: BTreeMap<i64, i64> = BTreeMap::new();
    for part in doc.split("{\"ts\":\"").skip(1) {
        let Some(day) = days(&part[..10.min(part.len())]) else { continue };
        let Some(at) = part.find("\"score\":") else { continue };
        let tail = &part[at + 8..];
        let end = tail.find(|c: char| c == ',' || c == '}').unwrap_or(tail.len());
        let Ok(score) = tail[..end].trim().parse::<f64>() else { continue };
        if day >= through {
            continue;
        }
        *hits.entry(day).or_insert(0) += i64::from(score >= 70.0);
    }
    let Some(&first) = hits.keys().next() else { return };
    let mut out = String::new();
    for &d in hits.keys() {
        if d - 6 < first {
            continue;
        }
        let n: i64 = hits.range(d - 6..=d).map(|(_, v)| v).sum();
        out.push_str(&format!("{} {n}\n", civil(d)));
    }
    print!("{out}");
}
