//! Two dialects, one compiler.
//!
//! The slang is typeshi's voice. The plain dialect is the same language with plain English
//! keywords and plain Rust where Rust already has a word: `program`, `account`,
//! `instruction fn`, `transfer!`, `require!`, `if`, `>`, `Ok(())`. Both compile to the same
//! Anchor Rust and are refused with the same checks, because the compiler reads the plain words
//! as their slang names before it does anything else ([`canonical`]). [`to_plain`] rewrites a
//! slang source into the plain dialect, and the tests hold every example and every exploit to
//! byte-identical Rust and identical refusals in both.
//!
//! A dialect is data: a [`Table`] of words, each with the slang name it stands for and the
//! [`Place`] where it counts. [`canonical_with`] reads any table and [`to_dialect`] writes one;
//! the plain dialect is [`WORDS`]. The neuralese table ([`neuralese`]) was found by a search
//! (`bench/native/neuralese.mjs`) and is read only in a file that opens with
//! `#![dialect(neuralese)]` ([`read`]). `lean/Dialect.lean` proves, for a model of these
//! functions, that reading back what a table wrote gives the program back.

use proc_macro2::{Delimiter, Group, Ident, TokenStream, TokenTree};

/// Where a word is read as a keyword. Anywhere else it is an ordinary name.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Place {
    /// `program name { }`: the word, a name, then a block.
    Block,
    /// `errors { }`: the word, then a block.
    BareBlock,
    /// `unit USDC = 6;`: the word, a name, then `=`.
    Alias,
    /// `instruction fn`: the word, then `fn`.
    Fn,
    /// `transfer!(...)`: the word, then `!`.
    Macro,
    /// `#[mints]`: the only word in an attribute.
    Attr,
}

impl Place {
    pub const ALL: [Place; 6] = [
        Place::Block,
        Place::BareBlock,
        Place::Alias,
        Place::Fn,
        Place::Macro,
        Place::Attr,
    ];

    /// The name a dialect table uses for this place.
    pub fn name(self) -> &'static str {
        match self {
            Place::Block => "Block",
            Place::BareBlock => "BareBlock",
            Place::Alias => "Alias",
            Place::Fn => "Fn",
            Place::Macro => "Macro",
            Place::Attr => "Attr",
        }
    }

    pub fn from_name(name: &str) -> Option<Place> {
        Place::ALL.into_iter().find(|p| p.name() == name)
    }
}

/// One word of a dialect: the word, the slang name the compiler reads for it, and where it counts.
pub type Word<'a> = (&'a str, &'a str, Place);

/// Every plain word, its slang name, and where it counts. The slang name is what the rest of the
/// compiler reads. Rust words that the slang only renames (`if`, `else`, `>`, `true`, `false`,
/// `Ok(())`, `Result<()>`, `init`, `close`) need no entry: the compiler already reads them. Nor do
/// `pub const` and `pub type`, which are what `deadass` and `type_shi` write: a bare `const` or
/// `type` is Rust's own, in a slang file too, and in impls, fn bodies and const generics.
pub const WORDS: [Word<'static>; 30] = [
    ("program", "stealth_launch", Place::Block),
    ("account", "frame", Place::Block),
    ("accounts", "cap_table", Place::Block),
    ("event", "alpha_leak", Place::Block),
    ("rule", "no_cap", Place::Block),
    ("allowance", "pocket_money", Place::Block),
    ("errors", "cope", Place::BareBlock),
    ("unit", "ticker", Place::Alias),
    ("price", "ticker", Place::Alias),
    ("instruction", "lock_in", Place::Fn),
    ("entry", "ape", Place::Fn),
    ("internal", "few_understand", Place::Fn),
    ("declare_id", "gm", Place::Macro),
    ("transfer", "send_it", Place::Macro),
    ("transfer_lamports", "full_send", Place::Macro),
    ("mint", "printer_go_brrr", Place::Macro),
    ("burn", "lp_burned", Place::Macro),
    ("get", "per_my_last_email", Place::Macro),
    ("set", "mark_to_market", Place::Macro),
    ("add", "number_go_up", Place::Macro),
    ("require", "trust_me_bro", Place::Macro),
    ("forbid", "margin_call", Place::Macro),
    ("not_before", "wen", Place::Macro),
    ("not_after", "touch_grass", Place::Macro),
    ("lamports", "bags", Place::Macro),
    ("log", "probably_nothing", Place::Macro),
    ("fail", "its_so_over", Place::Macro),
    ("mints", "printer_go_brrr", Place::Attr),
    ("owed", "iou", Place::Attr),
    ("immutable", "on_god", Place::Attr),
];

/// The comment a fn that moves money carries, in either dialect.
pub const MOVES_MONEY: [&str; 2] = ["not financial advice", "moves money"];

/// The Rust the slang renames, and the slang for it. The compiler reads both everywhere, in every
/// dialect, so a dialect only picks which one it writes: a table lists the Rust forms it writes
/// as Rust (the plain dialect writes all of them). The first column is the key a table names.
pub const RUST_FORMS: [(&str, &str); 14] = [
    ("if", "bull"),
    ("else", "bear"),
    (">", "mogs"),
    ("true", "diamond_hands"),
    ("false", "paper_hands"),
    ("init", "rent_free"),
    ("close", "golden_parachute"),
    ("Result<()>", "W"),
    ("Result<T>", "W<T>"),
    ("Ok(())", "were_so_back!()"),
    ("pub const", "deadass"),
    ("pub type", "type_shi"),
    ("\"why\"", "cuz \"why\""),
    ("// moves money", "// not financial advice"),
];

/// Names the compiler gives a meaning of its own: a dialect word may not be one of them.
const COMPILER_NAMES: [&str; 22] = [
    "term_sheet",
    "ebitda",
    "cuz",
    "W",
    "bull",
    "bear",
    "mogs",
    "diamond_hands",
    "paper_hands",
    "rent_free",
    "golden_parachute",
    "were_so_back",
    "deadass",
    "type_shi",
    "aura_farm",
    "ascend",
    "mint_revoked",
    "freeze_revoked",
    "hodl",
    "hostile_takeover",
    "Ok",
    "Result",
];

/// Every Rust keyword (strict, reserved and weak, 2024 edition): never a dialect word.
pub const RUST_KEYWORDS: [&str; 57] = [
    "as",
    "break",
    "const",
    "continue",
    "crate",
    "else",
    "enum",
    "extern",
    "false",
    "fn",
    "for",
    "if",
    "impl",
    "in",
    "let",
    "loop",
    "match",
    "mod",
    "move",
    "mut",
    "pub",
    "ref",
    "return",
    "self",
    "Self",
    "static",
    "struct",
    "super",
    "trait",
    "true",
    "type",
    "unsafe",
    "use",
    "where",
    "while",
    "async",
    "await",
    "dyn",
    "abstract",
    "become",
    "box",
    "do",
    "final",
    "macro",
    "override",
    "priv",
    "typeof",
    "unsized",
    "virtual",
    "yield",
    "try",
    "gen",
    "union",
    "macro_rules",
    "raw",
    "safe",
    "_",
];

/// A dialect as data: its words, each with the slang name the compiler reads and where it
/// counts, and the Rust forms ([`RUST_FORMS`]) it writes as Rust.
#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct Table {
    pub words: Vec<(String, String, Place)>,
    pub rust: Vec<String>,
}

/// The JSON a table is kept in: strings, arrays and objects, nothing else.
enum Json {
    Str(String),
    Arr(Vec<Json>),
    Obj(Vec<(String, Json)>),
}

fn json_value(s: &[u8], at: &mut usize) -> Result<Json, String> {
    let skip = |at: &mut usize| {
        while *at < s.len() && s[*at].is_ascii_whitespace() {
            *at += 1;
        }
    };
    skip(at);
    let open = *s.get(*at).ok_or("the table ends early")?;
    *at += 1;
    match open {
        b'"' => {
            let mut out = vec![];
            loop {
                match *s.get(*at).ok_or("a string never ends")? {
                    b'"' => break,
                    b'\\' => {
                        *at += 1;
                        out.push(*s.get(*at).ok_or("a string never ends")?);
                    }
                    c => out.push(c),
                }
                *at += 1;
            }
            *at += 1;
            String::from_utf8(out).map(Json::Str).map_err(|e| e.to_string())
        }
        b'[' | b'{' => {
            let close = if open == b'[' { b']' } else { b'}' };
            let (mut items, mut fields) = (vec![], vec![]);
            skip(at);
            if s.get(*at) == Some(&close) {
                *at += 1;
            } else {
                loop {
                    if open == b'{' {
                        let Json::Str(key) = json_value(s, at)? else {
                            return Err("an object key is not a string".into());
                        };
                        skip(at);
                        if s.get(*at) != Some(&b':') {
                            return Err("a key without a value".into());
                        }
                        *at += 1;
                        fields.push((key, json_value(s, at)?));
                    } else {
                        items.push(json_value(s, at)?);
                    }
                    skip(at);
                    match s.get(*at) {
                        Some(b',') => *at += 1,
                        Some(c) if *c == close => {
                            *at += 1;
                            break;
                        }
                        _ => return Err("expected `,` or the end of a list".into()),
                    }
                }
            }
            Ok(if open == b'[' {
                Json::Arr(items)
            } else {
                Json::Obj(fields)
            })
        }
        _ => Err("a table holds only strings, lists and objects".into()),
    }
}

fn is_ident_word(w: &str) -> bool {
    let mut c = w.chars();
    matches!(c.next(), Some(f) if f.is_ascii_alphabetic() || f == '_')
        && c.all(|x| x.is_ascii_alphanumeric() || x == '_')
        && w != "_"
}

impl Table {
    /// Read `{"words": [["word", "slang", "Place"], ...], "rust": ["if", ...]}`.
    pub fn parse(json: &str) -> Result<Table, String> {
        let s = json.as_bytes();
        let mut at = 0;
        let Json::Obj(fields) = json_value(s, &mut at)? else {
            return Err("a table is an object".into());
        };
        if s[at..].iter().any(|c| !c.is_ascii_whitespace()) {
            return Err("text after the table".into());
        }
        let mut table = Table::default();
        for (key, value) in fields {
            match (key.as_str(), value) {
                ("words", Json::Arr(rows)) => {
                    for row in rows {
                        let Json::Arr(cells) = row else {
                            return Err("a word is a list of three strings".into());
                        };
                        let [Json::Str(w), Json::Str(slang), Json::Str(place)] = cells.as_slice() else {
                            return Err("a word is a list of three strings".into());
                        };
                        let place = Place::from_name(place).ok_or_else(|| format!("no place `{place}`"))?;
                        table.words.push((w.clone(), slang.clone(), place));
                    }
                }
                ("rust", Json::Arr(keys)) => {
                    for k in keys {
                        let Json::Str(k) = k else {
                            return Err("`rust` lists strings".into());
                        };
                        table.rust.push(k);
                    }
                }
                (k, _) => return Err(format!("`{k}` is not part of a table")),
            }
        }
        Ok(table)
    }

    /// The table as JSON, one word to a line, in the form [`Table::parse`] reads.
    pub fn json(&self) -> String {
        let q = |s: &str| format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""));
        let words: Vec<String> = self
            .words
            .iter()
            .map(|(w, s, p)| format!("    [{}, {}, {}]", q(w), q(s), q(p.name())))
            .collect();
        let rust: Vec<String> = self.rust.iter().map(|r| q(r)).collect();
        format!(
            "{{\n  \"words\": [\n{}\n  ],\n  \"rust\": [{}]\n}}\n",
            words.join(",\n"),
            rust.join(", ")
        )
    }

    pub fn word_refs(&self) -> Vec<Word<'_>> {
        self.words
            .iter()
            .map(|(w, s, p)| (w.as_str(), s.as_str(), *p))
            .collect()
    }

    /// The conditions on the table alone. Every word is a Rust identifier, not a Rust keyword and
    /// not a name the compiler already gives a meaning; no two entries share a word (the map is
    /// injective) and no slang name has two words at one place (it is a map); each word renames a
    /// slang keyword at the place where that keyword counts; a word is no other entry's slang or
    /// plain word; every Rust form named is one the slang renames.
    pub fn check(&self) -> Result<(), String> {
        for (n, (w, slang, place)) in self.words.iter().enumerate() {
            if !is_ident_word(w) {
                return Err(format!("`{w}` is not a Rust identifier"));
            }
            if RUST_KEYWORDS.contains(&w.as_str()) {
                return Err(format!("`{w}` is a Rust keyword"));
            }
            if COMPILER_NAMES.contains(&w.as_str()) || crate::transpile::BANNED.iter().any(|(b, _)| b == w) {
                return Err(format!("`{w}` already means something to the compiler"));
            }
            if !WORDS.iter().any(|(_, s, p)| s == slang && p == place) {
                return Err(format!("`{slang}` is not a keyword at {}", place.name()));
            }
            // its own plain word is allowed; any other keyword's word, or its own slang, is not
            let own = |p: &str, s: &str, at: Place| p == w && s == slang && at == *place;
            if WORDS.iter().any(|(p, s, at)| (p == w || s == w) && !own(p, s, *at)) {
                return Err(format!("`{w}` is another keyword's word"));
            }
            for (m, (w2, slang2, place2)) in self.words.iter().enumerate().take(n) {
                if w2 == w {
                    return Err(format!("`{w}` is used twice (entries {m} and {n})"));
                }
                if slang2 == slang && place2 == place {
                    return Err(format!("`{slang}` has two words at {}", place.name()));
                }
            }
        }
        for r in &self.rust {
            if !RUST_FORMS.iter().any(|(k, _)| k == r) {
                return Err(format!("`{r}` is not a Rust form the slang renames"));
            }
        }
        Ok(())
    }

    /// The conditions on a program written in the slang, the hypothesis of the theorem in
    /// `lean/Dialect.lean` that writing it in this dialect and reading it back gives it back
    /// token for token: at every place where a keyword counts, a word the table has no word for
    /// is not one of the table's words there. And, stronger, a word the compiler did not already
    /// read (one that is not its keyword's plain word) is no identifier anywhere in the program.
    pub fn check_program(&self, src: &str) -> Result<(), String> {
        fn walk(t: &[TokenTree], words: &[Word], all: &mut Vec<String>) -> Result<(), String> {
            let at = |w: &str, place: Place| -> Result<(), String> {
                let written = words.iter().any(|(_, s, p)| *s == w && *p == place);
                match words.iter().find(|(x, _, p)| *x == w && *p == place) {
                    Some((x, s, _)) if !written => Err(format!(
                        "`{x}` is already a keyword here and would be read as `{s}` ({})",
                        place.name()
                    )),
                    _ => Ok(()),
                }
            };
            for (i, tok) in t.iter().enumerate() {
                match tok {
                    TokenTree::Ident(id) => {
                        let w = id.to_string();
                        if let Some(place) = place_of(t, i) {
                            at(&w, place)?;
                        }
                        all.push(w);
                    }
                    TokenTree::Group(g) => {
                        let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                        match (is_attr(t, i), inner.as_slice()) {
                            (true, [TokenTree::Ident(id)]) => {
                                at(&id.to_string(), Place::Attr)?;
                                all.push(id.to_string());
                            }
                            _ => walk(&inner, words, all)?,
                        }
                    }
                    _ => {}
                }
            }
            Ok(())
        }
        let toks = tokens(src)?;
        let words = self.word_refs();
        let mut all = vec![];
        walk(&toks, &words, &mut all)?;
        let plain = |w: &str, s: &str, p: Place| WORDS.contains(&(w, s, p));
        match self.words.iter().find(|(w, s, p)| !plain(w, s, *p) && all.contains(w)) {
            Some((w, _, _)) => Err(format!("`{w}` is already an identifier in this program")),
            None => Ok(()),
        }
    }
}

/// The neuralese dialect: a table found by search (`bench/native/neuralese.mjs`), not designed,
/// kept in `src/neuralese.json`. A file opts in with `#![dialect(neuralese)]` as its first line.
pub fn neuralese() -> &'static Table {
    static TABLE: std::sync::LazyLock<Table> = std::sync::LazyLock::new(|| {
        Table::parse(include_str!("neuralese.json")).expect("src/neuralese.json is a table")
    });
    &TABLE
}

/// `#![dialect(neuralese)]` at the start of a file.
fn opts_in(t: &[TokenTree]) -> bool {
    match t {
        [TokenTree::Punct(h), TokenTree::Punct(b), TokenTree::Group(g), ..]
            if h.as_char() == '#' && b.as_char() == '!' && g.delimiter() == Delimiter::Bracket =>
        {
            let inner: Vec<TokenTree> = g.stream().into_iter().collect();
            matches!(inner.as_slice(), [TokenTree::Ident(d), TokenTree::Group(a)]
                if d == "dialect" && a.delimiter() == Delimiter::Parenthesis && a.stream().to_string() == "neuralese")
        }
        _ => false,
    }
}

/// What the compiler reads. A file that opens with `#![dialect(neuralese)]` loses that line and
/// is read through the neuralese table and then the plain words; any other file is read as it
/// always was, through [`canonical`] alone. Returns the tokens and whether the file opted in.
pub fn read(ts: TokenStream) -> (TokenStream, bool) {
    let t: Vec<TokenTree> = ts.into_iter().collect();
    if opts_in(&t) {
        let rest: TokenStream = t.into_iter().skip(3).collect();
        (canonical(canonical_with(rest, &neuralese().word_refs())), true)
    } else {
        (canonical(t.into_iter().collect()), false)
    }
}

fn punct(x: Option<&TokenTree>, c: char) -> bool {
    matches!(x, Some(TokenTree::Punct(p)) if p.as_char() == c)
}

/// `a.word` or `a::word`: a field, a method or a path, never a keyword. The compiler reads a
/// slang macro after a path as the user's own, so a plain one there is the user's own too.
fn after_path(t: &[TokenTree], i: usize) -> bool {
    i > 0 && (punct(t.get(i - 1), '.') || (i > 1 && punct(t.get(i - 1), ':') && punct(t.get(i - 2), ':')))
}

fn place_of(t: &[TokenTree], i: usize) -> Option<Place> {
    let next = t.get(i + 1);
    let after = t.get(i + 2);
    let ident = |x: Option<&TokenTree>| matches!(x, Some(TokenTree::Ident(_)));
    let block = |x: Option<&TokenTree>| matches!(x, Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Brace);
    if after_path(t, i) {
        return None;
    }
    // `get!(..)` is a macro call; `get != x` is a comparison
    if punct(next, '!') && matches!(after, Some(TokenTree::Group(_))) {
        return Some(Place::Macro);
    }
    if matches!(next, Some(TokenTree::Ident(n)) if n == "fn") {
        return Some(Place::Fn);
    }
    let starts = match i.checked_sub(1).and_then(|j| t.get(j)) {
        None => true,
        Some(TokenTree::Punct(p)) => p.as_char() == ';',
        Some(TokenTree::Group(g)) => matches!(g.delimiter(), Delimiter::Brace | Delimiter::Bracket),
        Some(_) => false,
    };
    if block(next) && starts {
        return Some(Place::BareBlock);
    }
    if ident(next) && block(after) {
        return Some(Place::Block);
    }
    if ident(next) && punct(after, '=') {
        return Some(Place::Alias);
    }
    None
}

/// The slang name the compiler reads for the dialect word at `t[i]`, if it is one there.
fn rename<'a>(t: &[TokenTree], i: usize, words: &[Word<'a>]) -> Option<&'a str> {
    match &t[i] {
        TokenTree::Ident(id) => place_of(t, i).and_then(|p| slang_for(words, &id.to_string(), p)),
        _ => None,
    }
}

fn is_attr(t: &[TokenTree], i: usize) -> bool {
    matches!(&t[i], TokenTree::Group(g) if g.delimiter() == Delimiter::Bracket) && i > 0 && punct(t.get(i - 1), '#')
}

fn slang_for<'a>(words: &[Word<'a>], word: &str, place: Place) -> Option<&'a str> {
    words
        .iter()
        .find(|(p, _, w)| *p == word && *w == place)
        .map(|(_, s, _)| *s)
}

/// Read the plain dialect as the slang, keeping every span, so the checks and the source map
/// see one language. Slang passes through unchanged.
pub fn canonical(ts: TokenStream) -> TokenStream {
    canonical_with(ts, &WORDS)
}

/// [`canonical`] for any dialect table: each word at a place where it counts becomes its slang
/// name, keeping its span. Everything else, slang included, passes through unchanged.
pub fn canonical_with(ts: TokenStream, words: &[Word]) -> TokenStream {
    let t: Vec<TokenTree> = ts.into_iter().collect();
    let mut out = Vec::with_capacity(t.len());
    for (i, tok) in t.iter().enumerate() {
        match tok {
            TokenTree::Ident(id) => out.push(match rename(&t, i, words) {
                Some(s) => TokenTree::Ident(Ident::new(s, id.span())),
                None => tok.clone(),
            }),
            TokenTree::Group(g) => {
                let attr = is_attr(&t, i);
                let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                let stream = match (attr, inner.as_slice()) {
                    (true, [TokenTree::Ident(id)]) => match slang_for(words, &id.to_string(), Place::Attr) {
                        Some(s) => TokenStream::from(TokenTree::Ident(Ident::new(s, id.span()))),
                        None => g.stream(),
                    },
                    _ => canonical_with(g.stream(), words),
                };
                let mut ng = Group::new(g.delimiter(), stream);
                ng.set_span(g.span());
                out.push(TokenTree::Group(ng));
            }
            _ => out.push(tok.clone()),
        }
    }
    out.into_iter().collect()
}

/// One replacement in the source text: line (1-based), column (in chars), how many chars, and the new text.
struct Edit {
    line: usize,
    col: usize,
    len: usize,
    text: String,
}

/// The word a table writes for the slang `word` at `place`. A table may hold two words for
/// `ticker`, a unit's and then a price's: `ticker SOL_USDC = 8 USDC / SOL;` is a price, and
/// `ticker USDC = 6;` a unit, told apart by the caller.
fn word_in<'a>(words: &[Word<'a>], word: &str, place: Place, price: bool) -> Option<&'a str> {
    let mut found = words
        .iter()
        .filter(|(_, s, w)| *s == word && *w == place)
        .map(|(p, _, _)| *p);
    let first = found.next();
    if price {
        found.next().or(first)
    } else {
        first
    }
}

/// What a rewrite writes: its words, and which of the Rust forms the slang renames it writes as Rust.
struct Target<'a> {
    words: &'a [Word<'a>],
    rust: &'a dyn Fn(&str) -> bool,
}

fn span_edit(span: proc_macro2::Span, len: usize, text: &str) -> Edit {
    let s = span.start();
    Edit {
        line: s.line,
        col: s.column,
        len,
        text: text.to_string(),
    }
}

/// From the start of `a` to the end of `b`, when both sit on one line.
fn range_edit(a: proc_macro2::Span, b: proc_macro2::Span, text: &str) -> Option<Edit> {
    let (s, e) = (a.start(), b.end());
    (s.line == e.line).then(|| Edit {
        line: s.line,
        col: s.column,
        len: e.column - s.column,
        text: text.to_string(),
    })
}

fn plain_edits(t: &[TokenTree], to: &Target, out: &mut Vec<Edit>) {
    for (i, tok) in t.iter().enumerate() {
        match tok {
            TokenTree::Ident(id) => {
                let word = id.to_string();
                let prev_arrow = i >= 2
                    && matches!((&t[i - 2], &t[i - 1]), (TokenTree::Punct(a), TokenTree::Punct(b)) if a.as_char() == '-' && b.as_char() == '>');
                let next_lt = punct(t.get(i + 1), '<');
                // the compiler leaves `a::bull` and `a.W` alone, so the rewrite does too
                let simple = match word.as_str() {
                    _ if after_path(t, i) => None,
                    "bull" => Some(("if", "if")),
                    "bear" => Some(("else", "else")),
                    "mogs" => Some((">", ">")),
                    "diamond_hands" => Some(("true", "true")),
                    "paper_hands" => Some(("false", "false")),
                    "rent_free" => Some(("init", "init")),
                    "golden_parachute" => Some(("close", "close")),
                    "W" if next_lt => Some(("Result<T>", "Result")),
                    "W" | "ebitda" if prev_arrow => Some(("Result<()>", "Result<()>")),
                    _ => None,
                };
                if let Some((key, text)) = simple {
                    if (to.rust)(key) {
                        out.push(span_edit(id.span(), word.chars().count(), text));
                    }
                    continue;
                }
                if word == "cuz" && matches!(t.get(i + 1), Some(TokenTree::Literal(_))) {
                    if (to.rust)("\"why\"") {
                        out.push(span_edit(id.span(), 4, ""));
                    }
                    continue;
                }
                if word == "were_so_back" && punct(t.get(i + 1), '!') && (to.rust)("Ok(())") {
                    if let Some(TokenTree::Group(g)) = t.get(i + 2) {
                        if g.stream().is_empty() {
                            if let Some(e) = range_edit(id.span(), g.span(), "Ok(())") {
                                out.push(e);
                                continue;
                            }
                        }
                    }
                }
                // `deadass` and `type_shi` write `pub const` and `pub type`. A bare `const` or
                // `type` is Rust's own and stays private; `pub(crate) deadass` stays slang.
                if word == "deadass" || word == "type_shi" {
                    let kw = if word == "deadass" { "const" } else { "type" };
                    if !(to.rust)(if word == "deadass" { "pub const" } else { "pub type" }) {
                        continue;
                    }
                    let text = match i.checked_sub(1).map(|j| &t[j]) {
                        Some(TokenTree::Ident(p)) if p == "pub" => kw.to_string(),
                        Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Parenthesis => continue,
                        _ => format!("pub {kw}"),
                    };
                    out.push(span_edit(id.span(), word.chars().count(), &text));
                    continue;
                }
                let Some(place) = place_of(t, i) else { continue };
                let plain = if word == "ticker" {
                    let price = t[i..]
                        .iter()
                        .take_while(|x| !matches!(x, TokenTree::Punct(p) if p.as_char() == ';'))
                        .any(|x| matches!(x, TokenTree::Punct(p) if p.as_char() == '/'));
                    word_in(to.words, "ticker", Place::Alias, price)
                } else if word == "term_sheet" && place == Place::Block {
                    word_in(to.words, "frame", Place::Block, false)
                } else {
                    word_in(to.words, &word, place, false)
                };
                if let Some(p) = plain.filter(|p| *p != word) {
                    out.push(span_edit(id.span(), word.chars().count(), p));
                }
            }
            TokenTree::Group(g) => {
                let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                if let (true, [TokenTree::Ident(id)]) = (is_attr(t, i), inner.as_slice()) {
                    let word = id.to_string();
                    if let Some(p) = word_in(to.words, &word, Place::Attr, false).filter(|p| *p != word) {
                        out.push(span_edit(id.span(), word.chars().count(), p));
                    }
                    continue;
                }
                plain_edits(&inner, to, out);
            }
            TokenTree::Punct(_) | TokenTree::Literal(_) => {}
        }
    }
}

/// A place in the source: line (1-based) and column (in chars).
type Pos = (usize, usize);

/// Where the program's text is not code a comment can sit in: every literal, and every
/// attribute (a doc comment arrives as one), as (line, column) start and end.
fn quoted(t: &[TokenTree], out: &mut Vec<(Pos, Pos)>) {
    let at = |s: proc_macro2::Span| ((s.start().line, s.start().column), (s.end().line, s.end().column));
    for (i, tok) in t.iter().enumerate() {
        match tok {
            TokenTree::Literal(l) => out.push(at(l.span())),
            TokenTree::Group(g) => {
                if is_attr(t, i) {
                    out.push(at(g.span()));
                }
                quoted(&g.stream().into_iter().collect::<Vec<_>>(), out);
            }
            _ => {}
        }
    }
}

/// `from` becomes `to` in every `//` line comment, and nowhere else: not in a string, not in a
/// `///` doc comment, which is part of the Rust the program turns into.
fn comment_edits(src: &str, t: &[TokenTree], from: &str, to: &str, out: &mut Vec<Edit>) {
    let mut q = vec![];
    quoted(t, &mut q);
    for (n, line) in src.split('\n').enumerate() {
        for (b, _) in line.match_indices(from) {
            let col = line[..b].chars().count();
            let pos = (n + 1, col);
            let doc = line[..b].ends_with('/');
            if !doc && !q.iter().any(|(s, e)| *s <= pos && pos < *e) {
                out.push(Edit {
                    line: n + 1,
                    col,
                    len: from.chars().count(),
                    text: to.to_string(),
                });
            }
        }
    }
}

fn apply(src: &str, mut edits: Vec<Edit>) -> String {
    let mut lines: Vec<String> = src.split('\n').map(str::to_string).collect();
    edits.sort_by_key(|e| std::cmp::Reverse((e.line, e.col)));
    for e in edits {
        let Some(line) = lines.get_mut(e.line - 1) else {
            continue;
        };
        let at = |c: usize| line.char_indices().nth(c).map(|(b, _)| b).unwrap_or(line.len());
        let (from, to) = (at(e.col), at(e.col + e.len));
        // `cuz "msg"` drops the word and the space after it
        let to = if e.text.is_empty() && line[to..].starts_with(' ') {
            to + 1
        } else {
            to
        };
        line.replace_range(from..to, &e.text);
    }
    lines.join("\n")
}

fn tokens(src: &str) -> Result<Vec<TokenTree>, String> {
    let ts: TokenStream = src.parse().map_err(|e: proc_macro2::LexError| e.to_string())?;
    Ok(ts.into_iter().collect())
}

/// Rewrite a slang source in the plain dialect. Names, comments and layout stay; only the words
/// the language owns change, and `// not financial advice` becomes `// moves money`.
pub fn to_plain(src: &str) -> Result<String, String> {
    rewrite(
        src,
        &Target {
            words: &WORDS,
            rust: &|_| true,
        },
    )
}

fn rewrite(src: &str, to: &Target) -> Result<String, String> {
    let toks = tokens(src)?;
    let mut edits = vec![];
    plain_edits(&toks, to, &mut edits);
    if (to.rust)(RUST_FORMS[RUST_FORMS.len() - 1].0) {
        comment_edits(
            src,
            &toks,
            &format!("// {}", MOVES_MONEY[0]),
            &format!("// {}", MOVES_MONEY[1]),
            &mut edits,
        );
    }
    Ok(apply(src, edits))
}

/// Rewrite a slang source in the dialect `table` describes: each slang keyword becomes the
/// table's word for it (or stays slang when the table has none), and each Rust form in
/// `table.rust` is written as Rust. [`to_plain`] is this with the plain words and every Rust form.
pub fn to_dialect(src: &str, table: &Table) -> Result<String, String> {
    let words = table.word_refs();
    let rust = |key: &str| table.rust.iter().any(|r| r == key);
    rewrite(
        src,
        &Target {
            words: &words,
            rust: &rust,
        },
    )
}

/// What the walk in [`slang_edits`] knows about where it is.
#[derive(Clone, Copy, Default)]
struct Scope {
    /// Inside a fn body, where `if`, `true` and `Ok(())` are the compiler's to rewrite.
    body: bool,
    /// At the top of the file or of a program, where `pub const` is an item `deadass` can write.
    items: bool,
}

fn slang_edits(t: &[TokenTree], scope: Scope, out: &mut Vec<Edit>) {
    let mut saw_fn = false;
    let mut skip = 0;
    for (i, tok) in t.iter().enumerate() {
        if skip > 0 {
            skip -= 1;
            continue;
        }
        match tok {
            TokenTree::Ident(id) => {
                let word = id.to_string();
                if word == "fn" {
                    saw_fn = true;
                }
                if let Some(s) = rename(t, i, &WORDS) {
                    out.push(span_edit(id.span(), word.chars().count(), s));
                    continue;
                }
                // `pub const X: T = v;` and `pub type X = T;` among the items are `deadass` and `type_shi`
                if scope.items && word == "pub" {
                    let kw = match t.get(i + 1) {
                        Some(TokenTree::Ident(k)) if k == "const" => Some((k, "deadass", ':')),
                        Some(TokenTree::Ident(k)) if k == "type" => Some((k, "type_shi", '=')),
                        _ => None,
                    };
                    if let Some((k, slang, sep)) = kw {
                        let named = matches!(t.get(i + 2), Some(TokenTree::Ident(n)) if n != "fn");
                        if named && punct(t.get(i + 3), sep) {
                            if let Some(e) = range_edit(id.span(), k.span(), slang) {
                                out.push(e);
                                skip = 1;
                            }
                        }
                    }
                    continue;
                }
                let prev_arrow = i >= 2 && punct(t.get(i - 2), '-') && punct(t.get(i - 1), '>');
                // `-> Result<()>` is `-> W`, and `-> Result<T>` is `-> W<T>`
                if word == "Result" && prev_arrow && punct(t.get(i + 1), '<') {
                    let unit = matches!(t.get(i + 2), Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Parenthesis && g.stream().is_empty());
                    if unit && punct(t.get(i + 3), '>') {
                        if let Some(e) = range_edit(id.span(), t[i + 3].span(), "W") {
                            out.push(e);
                            skip = 3;
                            continue;
                        }
                    }
                    out.push(span_edit(id.span(), 6, "W"));
                    continue;
                }
                if !scope.body || after_path(t, i) {
                    continue;
                }
                let text = match word.as_str() {
                    "if" => "bull",
                    "else" => "bear",
                    "true" => "diamond_hands",
                    "false" => "paper_hands",
                    "Ok" => {
                        let unit = matches!(t.get(i + 1), Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Parenthesis
                            && matches!(g.stream().into_iter().collect::<Vec<_>>().as_slice(),
                                [TokenTree::Group(u)] if u.delimiter() == Delimiter::Parenthesis && u.stream().is_empty()));
                        if unit {
                            if let Some(e) = range_edit(id.span(), t[i + 1].span(), "were_so_back!()") {
                                out.push(e);
                                skip = 1;
                            }
                        }
                        continue;
                    }
                    _ => continue,
                };
                out.push(span_edit(id.span(), word.chars().count(), text));
            }
            TokenTree::Group(g) => {
                let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                if is_attr(t, i) {
                    match inner.as_slice() {
                        [TokenTree::Ident(id)] => {
                            let word = id.to_string();
                            if let Some(s) = slang_for(&WORDS, &word, Place::Attr) {
                                out.push(span_edit(id.span(), word.chars().count(), s));
                            }
                        }
                        // `#[account(init, close = x)]` is `#[account(rent_free, golden_parachute = x)]`
                        [TokenTree::Ident(a), TokenTree::Group(args)] if a == "account" => {
                            let args: Vec<TokenTree> = args.stream().into_iter().collect();
                            for part in args.split(|x| punct(Some(x), ',')) {
                                match part {
                                    [TokenTree::Ident(w)] if w == "init" => {
                                        out.push(span_edit(w.span(), 4, "rent_free"))
                                    }
                                    [TokenTree::Ident(w), TokenTree::Punct(eq), ..]
                                        if w == "close" && eq.as_char() == '=' =>
                                    {
                                        out.push(span_edit(w.span(), 5, "golden_parachute"))
                                    }
                                    _ => {}
                                }
                            }
                        }
                        _ => {}
                    }
                    continue;
                }
                let brace = g.delimiter() == Delimiter::Brace;
                let program = i >= 2
                    && matches!(&t[i - 2], TokenTree::Ident(k) if k == "program" || k == "stealth_launch")
                    && matches!(&t[i - 1], TokenTree::Ident(_));
                let inner_scope = Scope {
                    body: scope.body || (brace && saw_fn),
                    items: brace && program && !scope.body,
                };
                if brace {
                    saw_fn = false;
                }
                slang_edits(&inner, inner_scope, out);
            }
            TokenTree::Punct(p) => {
                if p.as_char() == ';' {
                    saw_fn = false;
                }
            }
            TokenTree::Literal(_) => {}
        }
    }
}

/// Rewrite a plain source in the slang: the inverse of [`to_plain`]. Every plain keyword becomes
/// its slang name, `pub const` and `pub type` among the items become `deadass` and `type_shi`,
/// `-> Result<()>` becomes `-> W`, and in fn bodies `if`, `else`, `true`, `false` and `Ok(())`
/// become `bull`, `bear`, `diamond_hands`, `paper_hands` and `were_so_back!()`.
/// `// moves money` becomes `// not financial advice`. `>` stays: it also closes generics.
pub fn to_slang(src: &str) -> Result<String, String> {
    let toks = tokens(src)?;
    let mut edits = vec![];
    slang_edits(
        &toks,
        Scope {
            body: false,
            items: true,
        },
        &mut edits,
    );
    comment_edits(
        src,
        &toks,
        &format!("// {}", MOVES_MONEY[1]),
        &format!("// {}", MOVES_MONEY[0]),
        &mut edits,
    );
    Ok(apply(src, edits))
}

/// How wide to underline a message at `line:col` of `src`. The checks know the slang words'
/// lengths; where the source has the plain word instead, the plain word's length counts.
pub fn plain_width(src: &str, line: usize, col: usize, width: usize) -> usize {
    width_in(src, line, col, width, &WORDS)
}

/// [`plain_width`] for the words of any table.
pub fn width_in(src: &str, line: usize, col: usize, width: usize, words: &[Word]) -> usize {
    let Some(text) = line.checked_sub(1).and_then(|l| src.split('\n').nth(l)) else {
        return width;
    };
    let word: String = text
        .chars()
        .skip(col)
        .take_while(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    match words.iter().find(|(p, _, _)| *p == word) {
        Some((p, s, _)) if width == s.len() => p.len(),
        Some((p, s, _)) if width == s.len() + 1 => p.len() + 1,
        _ => width,
    }
}
