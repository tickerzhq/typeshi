//! Two dialects, one compiler.
//!
//! The slang is typeshi's voice. The plain dialect is the same language with plain English
//! keywords and plain Rust where Rust already has a word: `program`, `account`,
//! `instruction fn`, `transfer!`, `require!`, `if`, `>`, `Ok(())`. Both compile to the same
//! Anchor Rust and are refused with the same checks, because the compiler reads the plain words
//! as their slang names before it does anything else ([`canonical`]). [`to_plain`] rewrites a
//! slang source into the plain dialect, and the tests hold every example and every exploit to
//! byte-identical Rust and identical refusals in both.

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

/// Every plain word, its slang name, and where it counts. The slang name is what the rest of the
/// compiler reads. Rust words that the slang only renames (`if`, `else`, `>`, `true`, `false`,
/// `Ok(())`, `Result<()>`, `init`, `close`) need no entry: the compiler already reads them. Nor do
/// `pub const` and `pub type`, which are what `deadass` and `type_shi` write: a bare `const` or
/// `type` is Rust's own, in a slang file too, and in impls, fn bodies and const generics.
pub const WORDS: [(&str, &str, Place); 30] = [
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

/// The slang name the compiler reads for the plain word at `t[i]`, if it is one there.
fn rename(t: &[TokenTree], i: usize) -> Option<&'static str> {
    match &t[i] {
        TokenTree::Ident(id) => place_of(t, i).and_then(|p| slang_for(&id.to_string(), p)),
        _ => None,
    }
}

fn is_attr(t: &[TokenTree], i: usize) -> bool {
    matches!(&t[i], TokenTree::Group(g) if g.delimiter() == Delimiter::Bracket) && i > 0 && punct(t.get(i - 1), '#')
}

fn slang_for(word: &str, place: Place) -> Option<&'static str> {
    WORDS
        .iter()
        .find(|(p, _, w)| *p == word && *w == place)
        .map(|(_, s, _)| *s)
}

/// Read the plain dialect as the slang, keeping every span, so the checks and the source map
/// see one language. Slang passes through unchanged.
pub fn canonical(ts: TokenStream) -> TokenStream {
    let t: Vec<TokenTree> = ts.into_iter().collect();
    let mut out = Vec::with_capacity(t.len());
    for (i, tok) in t.iter().enumerate() {
        match tok {
            TokenTree::Ident(id) => out.push(match rename(&t, i) {
                Some(s) => TokenTree::Ident(Ident::new(s, id.span())),
                None => tok.clone(),
            }),
            TokenTree::Group(g) => {
                let attr = is_attr(&t, i);
                let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                let stream = match (attr, inner.as_slice()) {
                    (true, [TokenTree::Ident(id)]) => match slang_for(&id.to_string(), Place::Attr) {
                        Some(s) => TokenStream::from(TokenTree::Ident(Ident::new(s, id.span()))),
                        None => g.stream(),
                    },
                    _ => canonical(g.stream()),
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

fn plain_for(word: &str, place: Place) -> Option<&'static str> {
    // `ticker SOL_USDC = 8 USDC / SOL;` is a price, and `ticker USDC = 6;` a unit: told apart by the caller.
    WORDS
        .iter()
        .find(|(p, s, w)| *s == word && *w == place && *p != "price")
        .map(|(p, _, _)| *p)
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

fn plain_edits(t: &[TokenTree], out: &mut Vec<Edit>) {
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
                    "bull" => Some("if"),
                    "bear" => Some("else"),
                    "mogs" => Some(">"),
                    "diamond_hands" => Some("true"),
                    "paper_hands" => Some("false"),
                    "rent_free" => Some("init"),
                    "golden_parachute" => Some("close"),
                    "W" if next_lt => Some("Result"),
                    "W" | "ebitda" if prev_arrow => Some("Result<()>"),
                    _ => None,
                };
                if let Some(text) = simple {
                    out.push(span_edit(id.span(), word.chars().count(), text));
                    continue;
                }
                if word == "cuz" && matches!(t.get(i + 1), Some(TokenTree::Literal(_))) {
                    out.push(span_edit(id.span(), 4, ""));
                    continue;
                }
                if word == "were_so_back" && punct(t.get(i + 1), '!') {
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
                    Some(if price { "price" } else { "unit" })
                } else if word == "term_sheet" && place == Place::Block {
                    Some("account")
                } else {
                    plain_for(&word, place)
                };
                if let Some(p) = plain {
                    out.push(span_edit(id.span(), word.chars().count(), p));
                }
            }
            TokenTree::Group(g) => {
                let inner: Vec<TokenTree> = g.stream().into_iter().collect();
                if let (true, [TokenTree::Ident(id)]) = (is_attr(t, i), inner.as_slice()) {
                    let word = id.to_string();
                    if let Some(p) = plain_for(&word, Place::Attr) {
                        out.push(span_edit(id.span(), word.chars().count(), p));
                    }
                    continue;
                }
                plain_edits(&inner, out);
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
    let toks = tokens(src)?;
    let mut edits = vec![];
    plain_edits(&toks, &mut edits);
    comment_edits(
        src,
        &toks,
        &format!("// {}", MOVES_MONEY[0]),
        &format!("// {}", MOVES_MONEY[1]),
        &mut edits,
    );
    Ok(apply(src, edits))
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
                if let Some(s) = rename(t, i) {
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
                            if let Some(s) = slang_for(&word, Place::Attr) {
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
    let Some(text) = line.checked_sub(1).and_then(|l| src.split('\n').nth(l)) else {
        return width;
    };
    let word: String = text
        .chars()
        .skip(col)
        .take_while(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    match WORDS.iter().find(|(p, _, _)| *p == word) {
        Some((p, s, _)) if width == s.len() => p.len(),
        Some((p, s, _)) if width == s.len() + 1 => p.len() + 1,
        _ => width,
    }
}
