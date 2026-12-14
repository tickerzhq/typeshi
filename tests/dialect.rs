//! The plain dialect is the same language. Every `.shi` the repository ships, rewritten in plain
//! words, must compile to byte-identical Rust, or be refused with exactly the same checks.

use std::fs;
use std::path::{Path, PathBuf};
use typeshi::dialect::{canonical, to_plain, to_slang, Place, WORDS};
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
const HEAD: &str = r#"gm!("7PxhmDuhhe394QJgKyW1P7Ce4dPCfFPN2yKq4KCCj7Vj");"#;

fn rust_of(src: &str) -> String {
    transpile(src, &Options::default())
        .unwrap_or_else(|d| panic!("{d:?}"))
        .rust
}

#[test]
fn slang_that_uses_plain_words_as_rust_compiles_as_it_always_did() {
    // Rust's own `const` and `type`, const generics, consts and types in impls and fn bodies,
    // and variables named like plain macros compared with `!=`: none of them is a keyword here.
    let src = format!(
        r#"{HEAD}
const MAX: u64 = 10;
type Amount = u64;

stealth_launch probe {{
    frame Feed {{ n: u64, mint: Pubkey }}

    cap_table Touch {{
        #[account(mut)]
        feed: Account<Feed>,
        ser,
    }}

    struct Pair<const N: usize> {{ a: [u8; N] }}

    impl Feed {{
        const LIMIT: u64 = 5;
    }}

    trait Thing {{ type Out; }}
    impl Thing for Feed {{ type Out = u64; }}

    lock_in fn touch(ctx, mint: Pubkey, set: u64, log: u64) -> W {{
        const LOCAL: u64 = 3;
        let get = per_my_last_email!(feed.n);
        trust_me_bro!(mint != per_my_last_email!(feed.mint), "same mint");
        trust_me_bro!(set != 0 && log != 1 && get != 2, "zero");
        anchor_lang::prelude::require!(set > 0, Cope::SkillIssue);
        mark_to_market!(feed.n = set + LOCAL + MAX);
        were_so_back!()
    }}
}}
"#
    );
    let rust = rust_of(&src);
    for want in [
        "\nconst MAX: u64 = 10;",
        "\ntype Amount = u64;",
        "struct Pair<const N: usize>",
        "const LIMIT: u64 = 5;",
        "type Out = u64;",
        "const LOCAL: u64 = 3;",
        "require!(mint != ctx.accounts.feed.mint,",
        "require!(set != 0 && log != 1 && get != 2,",
        "anchor_lang::prelude::require!(set > 0, Cope::SkillIssue);",
    ] {
        assert!(rust.contains(want), "missing {want:?} in\n{rust}");
    }
    assert!(
        !rust.contains("pub const MAX") && !rust.contains("pub type Amount"),
        "{rust}"
    );
}

#[test]
fn to_plain_leaves_strings_and_doc_comments_alone() {
    let src = format!(
        r#"{HEAD}
stealth_launch probe {{
    frame Feed {{ n: u64 }}
    cap_table Touch {{
        #[account(mut)]
        feed: Account<Feed>,
        ser,
    }}
    /// not financial advice, a doc line
    // not financial advice
    lock_in fn touch(ctx, n: u64) -> W {{
        probably_nothing!("// not financial advice {{}}", n);
        mark_to_market!(feed.n = n);
        were_so_back!()
    }}
}}
"#
    );
    let plain = to_plain(&src).unwrap();
    assert!(plain.contains(r#"log!("// not financial advice {}", n);"#), "{plain}");
    assert!(plain.contains("/// not financial advice, a doc line"), "{plain}");
    assert!(plain.contains("\n    // moves money\n"), "{plain}");
    assert_eq!(rust_of(&src), rust_of(&plain));
}

#[test]
fn to_plain_keeps_the_visibility_deadass_and_type_shi_had() {
    let src = format!(
        "{HEAD}\nstealth_launch v {{\n    deadass A: u64 = 1;\n    pub deadass B: u64 = 2;\n    pub(crate) deadass C: u64 = 3;\n    type_shi D = u64;\n    pub type_shi E = u64;\n    #[on_god]\n    const F: u64 = 4;\n}}\n"
    );
    let plain = to_plain(&src).unwrap();
    assert!(plain.contains("    pub const A: u64 = 1;"), "{plain}");
    assert!(plain.contains("    pub const B: u64 = 2;"), "{plain}");
    assert!(plain.contains("    pub type D = u64;"), "{plain}");
    assert!(plain.contains("    pub type E = u64;"), "{plain}");
    assert_eq!(rust_of(&src), rust_of(&plain));
}

#[test]
fn a_plain_keyword_is_underlined_for_its_own_length() {
    // `instruction` is 11 characters, not the 7 of `lock_in`; `unit` is 4, not the 6 of `ticker`.
    let src = "unit USDC = x;\ninstruction fn f(ctx) -> Result<()> { Ok(()) }\n";
    let d = transpile(src, &Options::default()).unwrap_err();
    let at = |line: usize| {
        d.iter()
            .find(|x| x.line == line && x.col == 0)
            .unwrap_or_else(|| panic!("{d:?}"))
    };
    assert_eq!((at(1).col, at(1).width), (0, 4), "{d:?}");
    assert_eq!((at(2).col, at(2).width), (0, 11), "{d:?}");
    let slang = "ticker USDC = x;\nlock_in fn f(ctx) -> W { were_so_back!() }\n";
    let d = transpile(slang, &Options::default()).unwrap_err();
    let at = |line: usize| {
        d.iter()
            .find(|x| x.line == line && x.col == 0)
            .unwrap_or_else(|| panic!("{d:?}"))
    };
    assert_eq!((at(1).width, at(2).width), (6, 7), "slang widths must not move: {d:?}");
}

fn shipped() -> Vec<PathBuf> {
    let root = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut files = vec![];
    for dir in ["examples", "docs", "tests/fixtures", "rules"] {
        shi_files(&root.join(dir), &mut files);
    }
    files
}

#[test]
fn to_slang_undoes_to_plain_for_every_shipped_program() {
    let (mut programs, mut rules) = (0, 0);
    for f in shipped() {
        let src = fs::read_to_string(&f).unwrap();
        let plain = to_plain(&src).unwrap();
        let back = to_slang(&plain).unwrap_or_else(|e| panic!("{}: {e}", f.display()));
        if src.contains("stealth_launch") {
            assert_ne!(back, plain, "{}: nothing changed", f.display());
            assert_eq!(
                verdict(&back),
                verdict(&src),
                "{}: the round trip changed the Rust\n{back}",
                f.display()
            );
            programs += 1;
        }
        if src.contains("no_cap") {
            let json = |s: &str| -> Vec<String> {
                typeshi::rule::from_source(s)
                    .unwrap_or_else(|d| panic!("{}: {d:?}", f.display()))
                    .iter()
                    .map(|r| r.json())
                    .collect()
            };
            assert_eq!(json(&plain), json(&src), "{}: the plain rule differs", f.display());
            assert_eq!(
                json(&back),
                json(&src),
                "{}: the round trip changed the rule",
                f.display()
            );
            rules += 1;
        }
    }
    assert!(programs >= 13 && rules >= 5, "{programs} programs, {rules} rules");
}

#[test]
fn to_slang_writes_the_slang() {
    let plain = r#"declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");
program vault {
    unit USDC = 6;
    pub const FEE: u64 = 1;
    account Position { usdc: USDC }
    accounts Withdraw {
        #[account(mut, close = ser)]
        position: Account<Position>,
        ser,
    }
    impl Position {
        pub const CAP: u64 = 9;
    }

    // moves money
    instruction fn withdraw(ctx, amount: USDC) -> Result<()> {
        if amount > 0 { require!(amount <= get!(position.usdc), "you can't withdraw what you don't have"); } else { log!("free"); }
        let ok = true;
        Ok(())
    }
}
"#;
    let slang = to_slang(plain).unwrap();
    for want in [
        "gm!(",
        "stealth_launch vault",
        "ticker USDC = 6;",
        "    deadass FEE: u64 = 1;",
        "frame Position",
        "cap_table Withdraw",
        "#[account(mut, golden_parachute = ser)]",
        "        pub const CAP: u64 = 9;",
        "// not financial advice",
        "lock_in fn withdraw(ctx, amount: USDC) -> W {",
        "bull amount > 0 { trust_me_bro!(amount <= per_my_last_email!(position.usdc),",
        "} bear { probably_nothing!(\"free\"); }",
        "let ok = diamond_hands;",
        "were_so_back!()",
    ] {
        assert!(slang.contains(want), "missing {want:?} in\n{slang}");
    }
    assert!(verdict(plain).is_ok(), "{:?}", verdict(plain));
    assert_eq!(verdict(&slang), verdict(plain));
}
