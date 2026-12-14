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
    /// `unit USDC = 6;`, `type X = T;`: the word, a name, then `=`.
    Alias,
    /// `const X: T = v;`: the word, a name, then `:`.
    Constant,
    /// `instruction fn`: the word, then `fn`.
    Fn,
    /// `transfer!(...)`: the word, then `!`.
    Macro,
    /// `#[mints]`: the only word in an attribute.
    Attr,
}

/// Every plain word, its slang name, and where it counts. The slang name is what the rest of the
/// compiler reads. Rust words that the slang only renames (`if`, `else`, `>`, `true`, `false`,
/// `Ok(())`, `Result<()>`, `init`, `close`) need no entry: the compiler already reads them.
pub const WORDS: [(&str, &str, Place); 32] = [
    ("program", "stealth_launch", Place::Block),
    ("account", "frame", Place::Block),
    ("accounts", "cap_table", Place::Block),
    ("event", "alpha_leak", Place::Block),
    ("rule", "no_cap", Place::Block),
    ("allowance", "pocket_money", Place::Block),
    ("errors", "cope", Place::BareBlock),
    ("unit", "ticker", Place::Alias),
    ("price", "ticker", Place::Alias),
    ("type", "type_shi", Place::Alias),
    ("const", "deadass", Place::Constant),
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

fn place_of(t: &[TokenTree], i: usize) -> Option<Place> {
    let next = t.get(i + 1);
    let after = t.get(i + 2);
    let punct = |x: Option<&TokenTree>, c: char| matches!(x, Some(TokenTree::Punct(p)) if p.as_char() == c);
    let ident = |x: Option<&TokenTree>| matches!(x, Some(TokenTree::Ident(_)));
    let block = |x: Option<&TokenTree>| matches!(x, Some(TokenTree::Group(g)) if g.delimiter() == Delimiter::Brace);
    if punct(next, '!') {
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
    if ident(next) && punct(after, ':') {
        return Some(Place::Constant);
    }
    None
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
            TokenTree::Ident(id) => {
                let word = id.to_string();
                let slang = place_of(&t, i).and_then(|p| slang_for(&word, p));
                out.push(match slang {
                    Some(s) => TokenTree::Ident(Ident::new(s, id.span())),
                    None => tok.clone(),
                });
            }
            TokenTree::Group(g) => {
                let attr = g.delimiter() == Delimiter::Bracket
                    && matches!(i.checked_sub(1).and_then(|j| t.get(j)), Some(TokenTree::Punct(p)) if p.as_char() == '#');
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

fn plain_edits(t: &[TokenTree], out: &mut Vec<Edit>) {
    for (i, tok) in t.iter().enumerate() {
        match tok {
            TokenTree::Ident(id) => {
                let word = id.to_string();
                let prev_arrow = i >= 2
                    && matches!((&t[i - 2], &t[i - 1]), (TokenTree::Punct(a), TokenTree::Punct(b)) if a.as_char() == '-' && b.as_char() == '>');
                let next_lt = matches!(t.get(i + 1), Some(TokenTree::Punct(p)) if p.as_char() == '<');
                let simple = match word.as_str() {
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
                if word == "were_so_back" {
                    if let (Some(TokenTree::Punct(_)), Some(TokenTree::Group(g))) = (t.get(i + 1), t.get(i + 2)) {
                        if g.stream().is_empty() {
                            let (s, e) = (id.span().start(), g.span().end());
                            if s.line == e.line {
                                out.push(Edit {
                                    line: s.line,
                                    col: s.column,
                                    len: e.column - s.column,
                                    text: "Ok(())".into(),
                                });
                                continue;
                            }
                        }
                    }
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
                let attr = g.delimiter() == Delimiter::Bracket
                    && matches!(i.checked_sub(1).and_then(|j| t.get(j)), Some(TokenTree::Punct(p)) if p.as_char() == '#');
                if let (true, [TokenTree::Ident(id)]) = (attr, inner.as_slice()) {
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

/// Rewrite a slang source in the plain dialect. Names, comments and layout stay; only the words
/// the language owns change, and `// not financial advice` becomes `// moves money`.
pub fn to_plain(src: &str) -> Result<String, String> {
    let ts: TokenStream = src.parse().map_err(|e: proc_macro2::LexError| e.to_string())?;
    let toks: Vec<TokenTree> = ts.into_iter().collect();
    let mut edits = vec![];
    plain_edits(&toks, &mut edits);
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
    let out = lines.join("\n");
    Ok(out.replace("// not financial advice", "// moves money"))
}
