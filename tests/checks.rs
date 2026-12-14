//! The checks that guard money. Every `docs/checks/<code>.md` is part of the test suite, the way
//! Rust tests its error index: each `shi,fail` example must raise that code, each `shi,pass` example
//! must compile without it, and the page's title must match the compiler's. Each page also shows
//! its first refused example and its first fix in the plain dialect (```shi,fail,plain and
//! ```shi,pass,plain): those must be exactly what `typeshi plain` writes, and every example on
//! every page must get the same verdict in both dialects.

use std::fs;
use typeshi::dialect::to_plain;
use typeshi::{guard::CHECKS, transpile, Options};

/// (kind, source) for every ```shi,fail and ```shi,pass block, plain ones included.
fn examples(doc: &str) -> Vec<(&str, String)> {
    tagged(doc).into_iter().map(|(k, _, src)| (k, src)).collect()
}

/// (kind, plain, source) for every example block.
fn tagged(doc: &str) -> Vec<(&str, bool, String)> {
    let mut out = vec![];
    let mut cur: Option<(&str, bool, String)> = None;
    for line in doc.lines() {
        match (&mut cur, line.trim()) {
            (None, l)
                if matches!(
                    l,
                    "```shi,fail" | "```shi,pass" | "```shi,fail,plain" | "```shi,pass,plain"
                ) =>
            {
                cur = Some((&l[7..11], l.ends_with(",plain"), String::new()))
            }
            (Some(_), "```") => out.push(cur.take().unwrap()),
            (Some((_, _, src)), _) => {
                src.push_str(line);
                src.push('\n');
            }
            _ => {}
        }
    }
    assert!(cur.is_none(), "an unclosed example");
    out
}

#[test]
fn every_check_page_holds() {
    assert!(!CHECKS.is_empty());
    for c in CHECKS {
        let first = c.doc.lines().next().unwrap_or("");
        assert_eq!(
            first,
            format!("# {}: {}", c.code, c.title),
            "{}: the page title drifted",
            c.code
        );
        let ex = examples(c.doc);
        assert!(
            ex.iter().any(|(k, _)| *k == "fail"),
            "{}: needs a failing example",
            c.code
        );
        assert!(
            ex.iter().any(|(k, _)| *k == "pass"),
            "{}: needs a fixed example",
            c.code
        );
        for kind in ["fail", "pass"] {
            assert!(
                tagged(c.doc).iter().any(|(k, plain, _)| *k == kind && *plain),
                "{}: needs a ```shi,{kind},plain example",
                c.code
            );
        }
        for (i, (kind, src)) in ex.iter().enumerate() {
            let r = transpile(src, &Options::default());
            if *kind == "fail" {
                let diags = match r {
                    Ok(o) => o.diags,
                    Err(d) => d,
                };
                assert!(
                    diags.iter().any(|d| d.code == Some(c.code) && d.is_error()),
                    "{} example {i} should fail with {}: {diags:?}",
                    c.code,
                    c.code
                );
            } else {
                let o = r.unwrap_or_else(|d| panic!("{} example {i} should compile: {d:?}", c.code));
                assert!(
                    !o.diags.iter().any(|d| d.code == Some(c.code)),
                    "{} example {i} should not raise {}",
                    c.code,
                    c.code
                );
            }
        }
    }
}

/// The Rust an example compiles to, or the line and code of every error it is refused with.
fn verdict(src: &str) -> Result<String, Vec<String>> {
    match transpile(src, &Options::default()) {
        Ok(o) => Ok(o.rust),
        Err(d) => {
            let mut codes: Vec<String> = d
                .iter()
                .filter(|x| x.is_error())
                .map(|x| {
                    format!(
                        "{}:{}",
                        x.line,
                        x.code.map(str::to_string).unwrap_or_else(|| x.msg.clone())
                    )
                })
                .collect();
            codes.sort();
            Err(codes)
        }
    }
}

#[test]
fn every_plain_example_is_what_typeshi_plain_writes() {
    for c in CHECKS {
        let ex = tagged(c.doc);
        let slang: Vec<_> = ex.iter().filter(|(_, plain, _)| !plain).collect();
        let plain: Vec<_> = ex.iter().filter(|(_, plain, _)| *plain).collect();
        // the first refused example and the first fix, in that order
        let firsts: Vec<_> = ["fail", "pass"]
            .iter()
            .map(|kind| slang.iter().find(|(k, _, _)| k == kind).unwrap())
            .collect();
        assert_eq!(
            plain.len(),
            2,
            "{}: one plain refused example and one plain fix",
            c.code
        );
        for ((kind, _, src), (pkind, _, psrc)) in firsts.iter().zip(&plain) {
            assert_eq!(kind, pkind, "{}: the plain examples are out of order", c.code);
            let want = to_plain(src).unwrap();
            assert_ne!(&want, src, "{}: the plain rewrite changed nothing", c.code);
            assert_eq!(
                psrc, &want,
                "{}: the plain {kind} example is not what `typeshi plain` writes",
                c.code
            );
        }
    }
}

#[test]
fn every_example_gets_the_same_verdict_in_plain_words() {
    let mut n = 0;
    for c in CHECKS {
        for (i, (_, plain, src)) in tagged(c.doc).iter().enumerate() {
            if *plain {
                continue;
            }
            let p = to_plain(src).unwrap();
            assert_eq!(
                verdict(src),
                verdict(&p),
                "{} example {i}: the dialects disagree\n{p}",
                c.code
            );
            n += 1;
        }
    }
    assert!(n >= 27, "only {n} examples");
}

#[test]
fn every_page_is_a_check() {
    for e in fs::read_dir(concat!(env!("CARGO_MANIFEST_DIR"), "/docs/checks")).unwrap() {
        let name = e.unwrap().file_name().to_string_lossy().to_string();
        let code = name.trim_end_matches(".md");
        assert!(
            CHECKS.iter().any(|c| c.code == code),
            "docs/checks/{name} has no entry in guard::CHECKS"
        );
    }
}

#[test]
fn explain_finds_a_check_in_any_case() {
    assert_eq!(typeshi::guard::explain("shi001").map(|c| c.code), Some("SHI001"));
    assert!(typeshi::guard::explain("E0382").is_none());
}
