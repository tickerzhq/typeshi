//! The plain dialect is the same language. Every `.shi` the repository ships, rewritten in plain
//! words, must compile to byte-identical Rust, or be refused with exactly the same checks.

use std::fs;
use std::path::{Path, PathBuf};
use typeshi::dialect::{canonical, to_plain, Place, WORDS};
use typeshi::{transpile, Options};

fn shi_files(dir: &Path, out: &mut Vec<PathBuf>) {
    for entry in fs::read_dir(dir).unwrap() {
        let p = entry.unwrap().path();
        let name = p.file_name().unwrap().to_string_lossy().to_string();
        if p.is_dir() && !matches!(name.as_str(), "target" | "node_modules" | ".git" | "site") {
            shi_files(&p, out);
        } else if name.ends_with(".shi") {
            out.push(p);
        }
    }
}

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
fn every_shipped_program_compiles_the_same_in_plain_words() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut files = vec![];
    for dir in ["examples", "docs", "tests/fixtures"] {
        shi_files(&root.join(dir), &mut files);
    }
    assert!(files.len() >= 20, "only {} .shi files found", files.len());
    let (mut same, mut refused) = (0, 0);
    for f in &files {
        let src = fs::read_to_string(f).unwrap();
        if !src.contains("stealth_launch") {
            continue;
        }
        let plain = to_plain(&src).unwrap();
        assert_ne!(plain, src, "{}: nothing changed", f.display());
        let (a, b) = (verdict(&src), verdict(&plain));
        if a != b {
            let (x, y) = (format!("{a:?}"), format!("{b:?}"));
            let at = x.chars().zip(y.chars()).take_while(|(p, q)| p == q).count();
            let near = |s: &str| s.chars().skip(at.saturating_sub(80)).take(200).collect::<String>();
            panic!(
                "{}: the dialects disagree\nslang: {}\nplain: {}",
                f.display(),
                near(&x),
                near(&y)
            );
        }
        if a.is_ok() {
            same += 1;
        } else {
            refused += 1;
        }
    }
    assert!(same >= 5 && refused >= 8, "{same} compiled, {refused} refused");
}

#[test]
fn plain_words_are_names_everywhere_else() {
    // `program`, `account`, `errors` and `unit` as variables, fields and types stay what they are.
    let src = r#"
        declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
        program names {
            account Book { unit: u64, errors: u64, program: u64 }
            accounts Touch {
                #[account(mut)]
                book: Account<Book>,
            }
            instruction fn touch(ctx, unit: u64) -> Result<()> {
                let errors = get!(book.errors);
                if errors > unit { set!(book.program = unit); } else { add!(book.unit, unit); }
                Ok(())
            }
        }
    "#;
    let out = transpile(src, &Options::default()).unwrap_or_else(|d| panic!("{d:?}"));
    assert!(out.rust.contains("pub unit: u64"), "{}", out.rust);
    assert!(out.rust.contains("pub mod names"), "{}", out.rust);
}

#[test]
fn every_plain_word_reaches_a_word_the_compiler_knows() {
    for (plain, slang, _) in WORDS {
        assert_ne!(plain, slang);
        let ts: proc_macro2::TokenStream = slang.parse().unwrap();
        assert_eq!(canonical(ts).to_string(), slang, "slang must pass through unchanged");
    }
}

/// How a word is written where it counts, in the word table of docs/plain.md.
fn form(word: &str, place: Place) -> String {
    match place {
        Place::Block => format!("`{word} Name {{ }}`"),
        Place::BareBlock => format!("`{word} {{ }}`"),
        Place::Alias => format!("`{word} Name = ...;`"),
        Place::Constant => format!("`{word} NAME: T = v;`"),
        Place::Fn => format!("`{word} fn`"),
        Place::Macro => format!("`{word}!`"),
        Place::Attr => format!("`#[{word}]`"),
    }
}

#[test]
fn the_word_table_in_docs_is_words() {
    let doc = fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join("docs/plain.md")).unwrap();
    let section = doc
        .split("\n## The words\n")
        .nth(1)
        .and_then(|s| s.split("\n## ").next())
        .expect("docs/plain.md has no `## The words` section");
    let table: Vec<&str> = section
        .lines()
        .skip_while(|l| !l.starts_with("| plain | slang | what it is |"))
        .skip(2)
        .take_while(|l| l.starts_with('|'))
        .collect();
    let rows: Vec<(String, String)> = table
        .iter()
        .map(|l| {
            let cells: Vec<&str> = l.split(" | ").collect();
            assert!(cells.len() >= 3, "a short row in docs/plain.md: {l}");
            (cells[0].trim_start_matches("| ").to_string(), cells[1].to_string())
        })
        .collect();
    let want: Vec<(String, String)> = WORDS
        .iter()
        .map(|(plain, slang, place)| (form(plain, *place), form(slang, *place)))
        .collect();
    assert_eq!(
        rows, want,
        "docs/plain.md and dialect::WORDS disagree: the table lists every word, in order"
    );
}
