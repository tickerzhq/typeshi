//! The playground's bridge to the real compiler. Everything returns JSON so the
//! page needs no generated bindings beyond `wasm-bindgen`'s glue.

use wasm_bindgen::prelude::*;

fn esc(s: &str) -> String {
    let mut o = String::with_capacity(s.len() + 2);
    o.push('"');
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            '\n' => o.push_str("\\n"),
            '\r' => o.push_str("\\r"),
            '\t' => o.push_str("\\t"),
            c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)),
            c => o.push(c),
        }
    }
    o.push('"');
    o
}

fn diag_json(d: &typeshi::Diag, src: &str, file: &str) -> String {
    format!(
        "{{\"severity\":{},\"message\":{},\"label\":{},\"line\":{},\"column\":{},\"width\":{},\"code\":{},\"rendered\":{}}}",
        esc(if d.is_error() { "error" } else { "warning" }),
        esc(&d.msg),
        esc(&d.label),
        d.line,
        d.col,
        d.width,
        d.code.map(esc).unwrap_or_else(|| "null".into()),
        esc(&d.render(file, src, false)),
    )
}

/// Transpile `.shi` source. Returns JSON:
/// `{ ok, rust, program, fns: [[name, lines]], diags: [...] }`.
#[wasm_bindgen]
pub fn transpile(src: &str, strip_logs: bool) -> String {
    let file = "lib.shi";
    let opts = typeshi::Options {
        strip_logs,
        source_name: file.into(),
    };
    output(src, file, typeshi::transpile(src, &opts))
}

fn output(src: &str, file: &str, result: Result<typeshi::Output, Vec<typeshi::Diag>>) -> String {
    match result {
        Ok(out) => {
            let diags: Vec<String> = out.diags.iter().map(|d| diag_json(d, src, file)).collect();
            let fns: Vec<String> = out.fns.iter().map(|(n, l)| format!("[{},{}]", esc(n), l)).collect();
            format!(
                "{{\"ok\":true,\"rust\":{},\"program\":{},\"fns\":[{}],\"diags\":[{}]}}",
                esc(&out.rust),
                out.program.as_deref().map(esc).unwrap_or_else(|| "null".into()),
                fns.join(","),
                diags.join(","),
            )
        }
        Err(diags) => {
            let diags: Vec<String> = diags.iter().map(|d| diag_json(d, src, file)).collect();
            format!(
                "{{\"ok\":false,\"rust\":\"\",\"program\":null,\"fns\":[],\"diags\":[{}]}}",
                diags.join(",")
            )
        }
    }
}

fn table_error(e: &str) -> String {
    format!("{{\"ok\":false,\"error\":{}}}", esc(e))
}

/// Transpile with a dialect table read first, the way `#![dialect(neuralese)]` reads the
/// neuralese one. `table` is the JSON of `typeshi::dialect::Table`. The same JSON as
/// [`transpile`], or `{"ok":false,"error":"..."}` when the table does not parse.
#[wasm_bindgen]
pub fn transpile_with(src: &str, table: &str, strip_logs: bool) -> String {
    let table = match typeshi::dialect::Table::parse(table) {
        Ok(t) => t,
        Err(e) => return table_error(&e),
    };
    let file = "lib.shi";
    let opts = typeshi::Options {
        strip_logs,
        source_name: file.into(),
    };
    output(src, file, typeshi::transpile_with(src, &opts, &table.word_refs()))
}

/// A slang source in the dialect `table` describes: `{"ok":true,"source":"..."}`, or `{"ok":false,"error":"..."}`.
#[wasm_bindgen]
pub fn rewrite_with(src: &str, table: &str) -> String {
    let rewritten = typeshi::dialect::Table::parse(table).and_then(|t| typeshi::dialect::to_dialect(src, &t));
    match rewritten {
        Ok(s) => format!("{{\"ok\":true,\"source\":{}}}", esc(&s)),
        Err(e) => table_error(&e),
    }
}

/// The side conditions: the table's own (`Table::check`) and, when `src` is not empty, that no
/// word of the table is an identifier in `src`. `{"ok":true}` or `{"ok":false,"error":"..."}`.
#[wasm_bindgen]
pub fn table_check(table: &str, src: &str) -> String {
    let checked = typeshi::dialect::Table::parse(table).and_then(|t| {
        t.check()?;
        if src.is_empty() {
            Ok(())
        } else {
            t.check_program(src)
        }
    });
    match checked {
        Ok(()) => "{\"ok\":true}".into(),
        Err(e) => table_error(&e),
    }
}

/// The committed neuralese table, as JSON.
#[wasm_bindgen]
pub fn neuralese() -> String {
    typeshi::dialect::neuralese().json()
}

/// Check a `no_cap` rule file. Returns JSON:
/// `{ ok, ticker, hash, code_hash, text, diags: [...] }`: the plain words and both hashes when it holds,
/// the compiler's diagnostics when it doesn't (SHI009 when the words and the code disagree).
#[wasm_bindgen]
pub fn rule(src: &str, file: &str) -> String {
    match typeshi::rule::from_source(src) {
        Ok(rules) if rules.len() == 1 => {
            let r = &rules[0];
            format!(
                "{{\"ok\":true,\"ticker\":{},\"hash\":{},\"code_hash\":{},\"text\":{},\"diags\":[]}}",
                esc(&r.ticker),
                esc(&r.hash()),
                esc(&r.code_hash()),
                esc(&typeshi::rule::text(r, file)),
            )
        }
        Ok(_) => "{\"ok\":false,\"ticker\":null,\"hash\":null,\"code_hash\":null,\"text\":\"\",\"diags\":[]}".into(),
        Err(diags) => {
            let diags: Vec<String> = diags.iter().map(|d| diag_json(d, src, file)).collect();
            format!(
                "{{\"ok\":false,\"ticker\":null,\"hash\":null,\"code_hash\":null,\"text\":\"\",\"diags\":[{}]}}",
                diags.join(",")
            )
        }
    }
}

fn replay_error(error: &str, diags: &[String]) -> String {
    format!(
        "{{\"ok\":false,\"error\":{},\"diags\":[{}]}}",
        esc(error),
        diags.join(",")
    )
}

/// Export a Lean file and the readings for a daily CSV row-count rule. No code is executed by the exporter.
#[wasm_bindgen]
pub fn lean_replay(src: &str, csv: &str, since: &str, today: &str) -> String {
    if src.len() > 64 * 1024 {
        return replay_error("the rule exceeds 64 KiB", &[]);
    }
    if csv.len() > 1024 * 1024 {
        return replay_error("the CSV exceeds 1 MiB", &[]);
    }
    let rules = match typeshi::rule::from_source(src) {
        Ok(rules) if rules.len() == 1 => rules,
        Ok(_) => return replay_error("add exactly one no_cap rule", &[]),
        Err(diags) => {
            let rendered: Vec<String> = diags.iter().map(|d| diag_json(d, src, "rule.shi")).collect();
            return replay_error("the counting rule did not compile", &rendered);
        }
    };
    let rule = &rules[0];
    match typeshi::proof::daily_rows(rule, csv.as_bytes(), since, today) {
        Ok(replay) => {
            let readings: Vec<String> = replay
                .readings
                .iter()
                .map(|(period, value)| format!("{{\"period\":{},\"value\":\"{value}\"}}", esc(period)))
                .collect();
            format!(
                "{{\"ok\":true,\"ticker\":{},\"proof\":{},\"readings\":[{}],\"rule_hash\":{},\"code_hash\":{},\"source_hash\":{},\"diags\":[]}}",
                esc(&rule.ticker),
                esc(&replay.proof),
                readings.join(","),
                esc(&replay.rule_hash),
                esc(&replay.code_hash),
                esc(&replay.source_hash),
            )
        }
        Err(error) => replay_error(&error, &[]),
    }
}

/// The escalating verdict after `streak` failed builds in a row.
/// The same program in the plain dialect: `{"ok":true,"plain":"..."}`, or `{"ok":false,"error":"..."}`.
#[wasm_bindgen]
pub fn plain(src: &str) -> String {
    match typeshi::dialect::to_plain(src) {
        Ok(p) => format!("{{\"ok\":true,\"plain\":{}}}", esc(&p)),
        Err(e) => format!("{{\"ok\":false,\"error\":{}}}", esc(&e)),
    }
}

#[wasm_bindgen]
pub fn escalation(streak: u32) -> String {
    typeshi::banter::escalation(streak as u64).to_string()
}

/// One roast, picked by the caller (the page supplies the randomness).
#[wasm_bindgen]
pub fn fud(i: u32) -> String {
    let all = typeshi::banter::FUD;
    all[(i as usize) % all.len()].to_string()
}

#[wasm_bindgen]
pub fn wen_moon() -> String {
    typeshi::wen_moon().to_string()
}

/// `[[macro, why]]` for every banned move.
#[wasm_bindgen]
pub fn banned() -> String {
    let v: Vec<String> = typeshi::BANNED
        .iter()
        .map(|(a, b)| format!("[{},{}]", esc(a), esc(b)))
        .collect();
    format!("[{}]", v.join(","))
}

/// `[[name, message]]` for the six fixed error codes.
#[wasm_bindgen]
pub fn fixed_errors() -> String {
    let v: Vec<String> = typeshi::FIXED_ERRORS
        .iter()
        .map(|(a, b)| format!("[{},{}]", esc(a), esc(b)))
        .collect();
    format!("[{}]", v.join(","))
}
