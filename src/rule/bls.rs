//! One monthly series from a BLS release. A change always uses two adjacent
//! observations in the same response, including the month before the requested range.

use super::{ident_of, is_over, json_string, statements, Doc, Rule, SAFE_INT};
use proc_macro2::Group;
use std::collections::BTreeMap;

pub(super) const API: &str = "https://api.bls.gov/publicAPI/v1/timeseries/data/";

#[derive(Debug, Clone, Copy)]
enum Transform {
    Payroll,
    Rate,
    PriceChange,
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Series {
    pub id: &'static str,
    pub release: &'static str,
    transform: Transform,
}

impl Series {
    pub fn parse(ticker: &str, series: &str, g: &Group) -> Result<Self, &'static str> {
        let mut release = None;
        let mut transform = None;
        for item in statements(g) {
            match (ident_of(item.first()).as_deref(), ident_of(item.get(1)), item.len()) {
                (Some("release"), Some(x), 2) if release.is_none() => release = Some(x),
                (Some("transform"), Some(x), 2) if transform.is_none() => transform = Some(x),
                _ => return Err("a BLS read needs one release and one transform"),
            }
        }
        let (id, expected, kind) = match ticker {
            "JOBS" => ("CES0000000001", "empsit", Transform::Payroll),
            "UNEMP" => ("LNS14000000", "empsit", Transform::Rate),
            "CPI" => ("CUSR0000SA0", "cpi", Transform::PriceChange),
            "CORECPI" => ("CUSR0000SA0L1E", "cpi", Transform::PriceChange),
            _ => return Err("a BLS read supports JOBS, UNEMP, CPI and CORECPI"),
        };
        let spec = Self {
            id,
            release: expected,
            transform: kind,
        };
        if id != series || release.as_deref() != Some(expected) || transform.as_deref() != Some(spec.name()) {
            return Err("the BLS series, release and transform must agree with the ticker");
        }
        Ok(spec)
    }

    pub fn valid_fields(self, r: &Rule) -> bool {
        let (unit, decimals) = match self.transform {
            Transform::Payroll => ("jobs", 0),
            _ => ("percent", 1),
        };
        r.unit.1 == unit
            && r.decimals == decimals
            && r.source_page == format!("https://data.bls.gov/timeseries/{}", self.id)
    }

    pub fn name(self) -> &'static str {
        match self.transform {
            Transform::Payroll => "change_x1000",
            Transform::Rate => "level",
            Transform::PriceChange => "pct_mom_1dp",
        }
    }

    pub fn formula(self) -> &'static str {
        match self.transform {
            Transform::Payroll => "level(month) - level(month - 1), in thousands, times 1000",
            Transform::Rate => "the published figure",
            Transform::PriceChange => {
                "100 * (index(month) / index(month - 1) - 1), rounded to 1 decimal, half away from zero"
            }
        }
    }

    pub fn precision(self) -> &'static str {
        match self.transform {
            Transform::Payroll => "Whole jobs. The Bureau publishes the level in thousands. The index is this month's level minus the previous month's level in the same release, times 1,000.",
            Transform::Rate => "Percent, one decimal, as published.",
            Transform::PriceChange => "Percent, one decimal, half away from zero, computed from the index the Bureau publishes to three decimals. The Bureau's public API carries the index and not the percent change, so a venue should check the figure against the Bureau's release.",
        }
    }

    /// The Lean replay's transform: 0 the published figure, 1 the change, 2 the percent change.
    pub fn lean_transform(self) -> u8 {
        match self.transform {
            Transform::Rate => 0,
            Transform::Payroll => 1,
            Transform::PriceChange => 2,
        }
    }

    /// Every month the release has a row for, `YYYY-MM-01`, and its level in thousandths if it can be read.
    pub fn months(self, text: &str) -> Result<Vec<(String, Option<i128>)>, String> {
        let doc = Doc::parse(text)?;
        if field(&doc, "status").and_then(Doc::as_member).as_deref() != Some("REQUEST_SUCCEEDED") {
            return Err("bls_request_failed".into());
        }
        let Some(Doc::Arr(series)) = field(&doc, "Results").and_then(|d| field(d, "series")) else {
            return Err("bls_missing_series".into());
        };
        let mut matches = series
            .iter()
            .filter(|s| field(s, "seriesID").and_then(Doc::as_member).as_deref() == Some(self.id));
        let Some(Doc::Arr(rows)) = matches.next().and_then(|s| field(s, "data")) else {
            return Err("bls_missing_series".into());
        };
        if matches.next().is_some() {
            return Err("bls_duplicate_series".into());
        }
        let mut months = vec![];
        for row in rows {
            let Some(year) = field(row, "year").and_then(Doc::as_member) else {
                continue;
            };
            let Some(period) = field(row, "period").and_then(Doc::as_member) else {
                continue;
            };
            if year.len() != 4
                || !year.bytes().all(|d| d.is_ascii_digit())
                || period.len() != 3
                || !period.starts_with('M')
            {
                continue;
            }
            let month = &period[1..];
            if !month.bytes().all(|d| d.is_ascii_digit()) || !("01"..="12").contains(&month) {
                continue;
            }
            let level = field(row, "value").and_then(thousandths);
            months.push((format!("{year}-{month}-01"), level));
        }
        Ok(months)
    }

    /// Every monthly level in the release, `YYYY-MM-01` to thousandths, as the counter reads them.
    pub fn levels(self, text: &str) -> Result<BTreeMap<String, i128>, String> {
        let mut levels = BTreeMap::new();
        for (date, level) in self.months(text)? {
            let Some(level) = level else { continue };
            if levels.insert(date, level).is_some_and(|prev| prev != level) {
                return Err("bls_conflicting_levels".into());
            }
        }
        Ok(levels)
    }

    pub fn count(self, rule: &Rule, text: &str, since: &str, today: &str) -> Result<BTreeMap<String, i64>, String> {
        let levels = self.levels(text)?;
        let mut out = BTreeMap::new();
        for (period, &level) in &levels {
            if period.as_str() < since || period.as_str() >= today || !is_over(rule, period, today) {
                continue;
            }
            let scaled = match self.transform {
                Transform::Rate => rounded(level, 100),
                change => {
                    let day = super::days_from_civil(period).expect("validated BLS month");
                    let prev = super::civil_from_days(day - 1);
                    let Some(&base) = levels.get(&format!("{}-01", &prev[..7])) else {
                        continue;
                    };
                    match change {
                        Transform::Payroll => level - base,
                        Transform::PriceChange if base > 0 => rounded((level - base) * 1000, base),
                        _ => continue,
                    }
                }
            };
            if scaled.abs() <= SAFE_INT as i128 {
                out.insert(period.clone(), scaled as i64);
            }
        }
        Ok(out)
    }
}

fn field<'a, 'b>(doc: &'a Doc<'b>, name: &str) -> Option<&'a Doc<'b>> {
    let Doc::Obj(fields) = doc else { return None };
    fields.iter().rev().find(|(k, _)| k == name).map(|(_, v)| v)
}

// BLS publishes at most three decimal places in these series. Bound the size
// before multiplying a signed difference so i128 and BigInt agree exactly.
fn thousandths(v: &Doc) -> Option<i128> {
    let raw = match v {
        Doc::Str(s) | Doc::Num(s) => s.trim(),
        _ => return None,
    };
    let (whole, fraction) = raw.split_once('.').unwrap_or((raw, ""));
    let digits = whole.strip_prefix('-').unwrap_or(whole);
    if digits.is_empty()
        || digits.len() > 12
        || !digits.bytes().all(|d| d.is_ascii_digit())
        || fraction.len() > 3
        || raw.ends_with('.')
        || !fraction.bytes().all(|d| d.is_ascii_digit())
    {
        return None;
    }
    let n = digits.parse::<i128>().ok()? * 1000 + format!("{fraction:0<3}").parse::<i128>().ok()?;
    Some(if raw.starts_with('-') { -n } else { n })
}

fn rounded(n: i128, denominator: i128) -> i128 {
    n.signum() * ((2 * n.abs() + denominator) / (2 * denominator))
}

pub(super) fn typescript(r: &Rule, spec: Series, from: &str) -> String {
    format!(
        r#"// Generated by tock from {from}. Do not edit. Regenerate with `tock rule {from} --emit ts`.
export const RULE_HASH = "{}";
export const CODE_HASH = "{}";
export const BINDINGS_JSON = {};
export const RULE_JSON = {};
export const FILE = "{}";
export const SERIES = "{}";
export const RELEASE = "{}";
export const TRANSFORM: string = "{}";
export const DECIMALS = {};
{}"#,
        r.hash(),
        r.code_hash(),
        json_string(&r.bindings_json()),
        json_string(&r.json()),
        API,
        spec.id,
        spec.release,
        spec.name(),
        r.decimals,
        COUNTER
    )
}

const COUNTER: &str = r#"
function thousandths(value: unknown): bigint | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const match = /^(-?)([0-9]{1,12})(?:\.([0-9]{1,3}))?$/.exec(String(value).trim());
  if (!match) return null;
  return BigInt((match[1] ?? "") + (match[2] ?? "") + (match[3] ?? "").padEnd(3, "0"));
}

function rounded(n: bigint, d: bigint): bigint {
  const abs = n < 0n ? -n : n;
  const magnitude = (abs + d / 2n) / d;
  return n < 0n ? -magnitude : magnitude;
}

/** Monthly values in published units. Provide the previous month in this same release for a change. */
export function count(text: string, opts: { since?: string; today?: string } = {}): Map<string, number> {
  const since = opts.since ?? "0000-00-00";
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const body = JSON.parse(text.replace(/^\uFEFF/, ""));
  if (body?.status !== "REQUEST_SUCCEEDED") throw new Error("bls_request_failed");
  const series = body.Results?.series;
  if (!Array.isArray(series)) throw new Error("bls_missing_series");
  const selected = series.filter(s => s?.seriesID === SERIES);
  if (!selected.length || !Array.isArray(selected[0]?.data)) throw new Error("bls_missing_series");
  if (selected.length !== 1) throw new Error("bls_duplicate_series");
  const levels = new Map<string, bigint>();
  for (const row of selected[0].data) {
    const year = row?.year;
    if ((typeof year !== "string" && typeof year !== "number") || !/^\d{4}$/.test(String(year))) continue;
    if (typeof row?.period !== "string" || !/^M(0[1-9]|1[0-2])$/.test(row.period)) continue;
    const month = year + "-" + row.period.slice(1) + "-01";
    const level = thousandths(row.value);
    if (level === null) continue;
    if (levels.has(month) && levels.get(month) !== level) throw new Error("bls_conflicting_levels");
    levels.set(month, level);
  }
  const out = new Map<string, number>();
  for (const period of [...levels.keys()].sort()) {
    if (period < since || period.slice(0, 7) >= today.slice(0, 7)) continue;
    const v = levels.get(period)!;
    let scaled: bigint;
    if (TRANSFORM === "level") {
      scaled = rounded(v, 100n);
    } else {
      const previous = new Date(period + "T00:00:00Z");
      previous.setUTCMonth(previous.getUTCMonth() - 1);
      const p = levels.get(previous.toISOString().slice(0, 10));
      if (p === undefined) continue;
      if (TRANSFORM === "change_x1000") scaled = v - p;
      else if (p > 0n) scaled = rounded((v - p) * 1000n, p);
      else continue;
    }
    if (Number.isSafeInteger(Number(scaled))) out.set(period, Number(scaled) / 10 ** DECIMALS);
  }
  return out;
}
"#;
