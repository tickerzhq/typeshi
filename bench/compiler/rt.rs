//! What a compiled tock program runs on. Values are 16 bytes and are copied, never counted: everything a run makes lives in one arena
//! that is thrown away whole at the end. Texts are UTF-16 units as in the interpreter, one byte each while they all fit in one.
//! Every rule here is the interpreter's. Any stop is a panic with a message, and the program's next `main` is then tried.
#![allow(static_mut_refs, clippy::missing_safety_doc)]
use std::cmp::Ordering;
use std::ptr::{copy, copy_nonoverlapping};

#[derive(Clone, Copy)]
pub enum V { Unset, Null, Bool(bool), Num(i64), Text(bool, u32, *const u8), List(*mut ListObj), Map(*mut MapObj), Fun(*const FnObj), Desc(*const V) }
use V::*;
unsafe impl Sync for V {}
const _: () = assert!(std::mem::size_of::<V>() == 16);
pub struct ListObj { ptr: *mut V, len: u32, cap: u32 }
#[derive(Clone, Copy)]
struct Ent { k: V, v: V }
/// `mask` is 0 while there is no index.
pub struct MapObj { ents: *mut Ent, used: u32, cap: u32, live: u32, idx: *mut u32, mask: u32 }
pub type Env = *const *mut V;
pub struct FnObj { pub code: fn(Env, &[V]) -> V, pub env: Env, pub args: u32, pub nat: i32 }
unsafe impl Sync for FnObj {}

pub static mut FUEL: i64 = 0;
pub static mut DEPTH: i32 = 0;
/// Something the interpreter does that compiled code does not. It is reported as such and never taken for a stop.
pub struct Unsupported(pub &'static str);
#[cold] #[inline(never)]
pub fn stop(why: &'static str) -> ! { std::panic::resume_unwind(Box::new(why)) }
#[cold] #[inline(never)]
pub fn unsupported(why: &'static str) -> ! { std::panic::resume_unwind(Box::new(Unsupported(why))) }
#[inline(always)]
pub fn spend(n: i64) { unsafe { FUEL -= n; if FUEL < 0 { stop("too long") } } }
#[inline(always)]
pub fn enter() { unsafe { DEPTH += 1; if DEPTH > 400 { stop("too deep") } } }
#[inline(always)]
pub fn leave() { unsafe { DEPTH -= 1 } }

// ---- the arena
// Before the first use the arena is an empty one here, so its two ends always point at something.
static mut NONE: [u128; 1] = [0];
static mut CUR: *mut u8 = &raw mut NONE as *mut u8;
static mut END: *mut u8 = &raw mut NONE as *mut u8;
static mut CHUNKS: Vec<(*mut u8, usize)> = Vec::new();
const LIMIT: usize = 3 << 30;
#[cold] #[inline(never)]
fn more(size: usize) -> *mut u8 {
    unsafe {
        let total: usize = CHUNKS.iter().map(|c| c.1).sum();
        let n = (size + 64).max(1 << 20).max(total.min(1 << 28));
        if total + n > LIMIT { stop("out of memory") }
        let p = std::alloc::alloc(std::alloc::Layout::from_size_align_unchecked(n, 16));
        if p.is_null() { stop("out of memory") }
        CHUNKS.push((p, n)); CUR = p.add((size + 15) & !15); END = p.add(n); p
    }
}
#[inline(always)]
fn raw(size: usize) -> *mut u8 {
    unsafe { let gap = (CUR as usize).wrapping_neg() & 15; if (END as usize - CUR as usize) < gap + size { return more(size) } let p = CUR.add(gap); CUR = p.add(size); p }
}
/// Room for bytes, not aligned, so that texts can grow in place at the end of the arena.
#[inline(always)]
fn raw_bytes(size: usize) -> *mut u8 { unsafe { let p = CUR; if (END as usize - p as usize) < size { let q = more(size); CUR = q.add(size); return q } CUR = p.add(size); p } }
#[inline(always)]
fn put<T>(x: T) -> *mut T { let p = raw(std::mem::size_of::<T>()) as *mut T; unsafe { p.write(x) }; p }
/// Everything made so far is gone. Nothing may be used after this.
pub unsafe fn reset() {
    unsafe {
        while CHUNKS.len() > 1 { let (p, n) = if CHUNKS[0].1 < CHUNKS[1].1 { CHUNKS.remove(0) } else { CHUNKS.pop().unwrap() }; std::alloc::dealloc(p, std::alloc::Layout::from_size_align_unchecked(n, 16)); }
        if let Some(&(p, n)) = CHUNKS.first() { CUR = p; END = p.add(n) }
    }
}
#[inline(always)]
pub fn cell(v: V) -> *mut V { put(v) }
pub fn envs(cells: &[*mut V]) -> Env { let p = raw(cells.len() * 8) as *mut *mut V; unsafe { copy_nonoverlapping(cells.as_ptr(), p, cells.len()) }; p }
#[inline]
pub fn lambda(code: fn(Env, &[V]) -> V, env: Env, args: u32) -> V { Fun(put(FnObj { code, env, args, nat: -1 })) }

// ---- texts
static ONE: [u8; 256] = { let mut a = [0u8; 256]; let mut i = 0; while i < 256 { a[i] = i as u8; i += 1 } a };
pub const fn lit(s: &'static [u8]) -> V { Text(false, s.len() as u32, s.as_ptr()) }
#[inline(always)]
unsafe fn b8<'a>(n: u32, p: *const u8) -> &'a [u8] { unsafe { std::slice::from_raw_parts(p, n as usize) } }
#[inline(always)]
unsafe fn unit(w: bool, p: *const u8, i: usize) -> u16 { unsafe { if w { (p as *const u16).add(i).read_unaligned() } else { *p.add(i) as u16 } } }
fn units(v: V) -> Vec<u16> { match v { Text(w, n, p) => (0..n as usize).map(|i| unsafe { unit(w, p, i) }).collect(), _ => unreachable!() } }
fn bytes(s: &[u8]) -> V { let p = raw_bytes(s.len()); unsafe { copy_nonoverlapping(s.as_ptr(), p, s.len()) }; Text(false, s.len() as u32, p) }
pub fn from_units(u: &[u16]) -> V {
    if u.iter().all(|&x| x < 256) { let p = raw_bytes(u.len()); for (i, &x) in u.iter().enumerate() { unsafe { *p.add(i) = x as u8 } } return Text(false, u.len() as u32, p) }
    let p = raw_bytes(u.len() * 2); unsafe { copy_nonoverlapping(u.as_ptr() as *const u8, p, u.len() * 2) }; Text(true, u.len() as u32, p)
}
pub fn from_str(s: &str) -> V { if s.is_ascii() { bytes(s.as_bytes()) } else { from_units(&s.encode_utf16().collect::<Vec<_>>()) } }
#[inline(always)]
fn chr1(u: u16) -> V { if u < 256 { Text(false, 1, unsafe { ONE.as_ptr().add(u as usize) }) } else { from_units(&[u]) } }
/// Units a to b of a text. No copy: texts never change. A part of a wide text that fits in bytes becomes one of bytes.
#[inline]
fn part(v: V, a: usize, b: usize) -> V {
    match v { Text(false, _, p) => Text(false, (b - a) as u32, unsafe { p.add(a) }), Text(true, _, _) => from_units(&units(v)[a..b]), _ => unreachable!() }
}
fn concat(a: V, b: V) -> V {
    let (Text(wa, na, pa), Text(wb, nb, pb)) = (a, b) else { unreachable!() };
    if na == 0 { return b } if nb == 0 { return a }
    if wa || wb { let mut u = units(a); u.extend(units(b)); return from_units(&u) }
    let (x, y) = (na as usize, nb as usize);
    unsafe {
        // a text at the end of the arena grows where it is
        if pa.add(x) == CUR as *const u8 && (END as usize - CUR as usize) >= y { copy_nonoverlapping(pb, CUR, y); CUR = CUR.add(y); return Text(false, na + nb, pa) }
        let p = raw_bytes(x + y); copy_nonoverlapping(pa, p, x); copy_nonoverlapping(pb, p.add(x), y); Text(false, na + nb, p)
    }
}
fn num_text(n: i64) -> V {
    if (0..10).contains(&n) { return chr1(48 + n as u16) }
    let mut b = [0u8; 20]; let (mut i, mut m) = (20, n.unsigned_abs());
    while m > 0 { i -= 1; b[i] = 48 + (m % 10) as u8; m /= 10 } if n < 0 { i -= 1; b[i] = b'-' }
    bytes(&b[i..])
}
#[inline(always)]
fn teq(w: bool, n: u32, p: *const u8, x: bool, m: u32, q: *const u8) -> bool {
    if n != m || w != x { return false }
    if p == q { return true }
    unsafe { if !w { if n == 1 { return *p == *q } return b8(n, p) == b8(m, q) } b8(n * 2, p) == b8(m * 2, q) }
}
fn tcmp(a: V, b: V) -> Ordering { match (a, b) { (Text(false, n, p), Text(false, m, q)) => unsafe { b8(n, p).cmp(b8(m, q)) }, _ => units(a).cmp(&units(b)) } }

// ---- lists
#[inline(always)]
fn items_of<'a>(l: *mut ListObj) -> &'a [V] { unsafe { std::slice::from_raw_parts((*l).ptr, (*l).len as usize) } }
#[inline(always)]
pub fn list_cap(cap: usize) -> *mut ListObj { let cap = cap.max(1); unsafe { let l = raw(16 + cap * 16) as *mut ListObj; l.write(ListObj { ptr: (l as *mut V).add(1), len: 0, cap: cap as u32 }); l } }
#[inline(always)]
pub fn list(xs: &[V]) -> V { let l = list_cap(xs.len()); unsafe { copy_nonoverlapping(xs.as_ptr(), (*l).ptr, xs.len()); (*l).len = xs.len() as u32 } List(l) }
#[inline(always)]
fn append(l: *mut ListObj, v: V) { unsafe { if (*l).len == (*l).cap { grow(l) } (*l).ptr.add((*l).len as usize).write(v); (*l).len += 1 } }
#[cold] #[inline(never)]
fn grow(l: *mut ListObj) { unsafe { let cap = ((*l).cap as usize * 2).max(4); let p = raw(cap * 16) as *mut V; copy_nonoverlapping((*l).ptr, p, (*l).len as usize); (*l).ptr = p; (*l).cap = cap as u32 } }
fn take(l: *mut ListObj, i: usize) -> V { unsafe { let v = items_of(l)[i]; let p = (*l).ptr.add(i); copy(p.add(1), p, (*l).len as usize - i - 1); (*l).len -= 1; v } }

// ---- maps: entries in the order they came, with an index once there are more than eight
fn hash(k: V) -> u64 {
    const M: u64 = 0x517c_c1b7_2722_0a95; let mix = |h: u64, x: u64| (h.rotate_left(5) ^ x).wrapping_mul(M);
    match k {
        Num(n) => mix(1, n as u64), Bool(b) => mix(2, b as u64), Null => 3,
        Text(w, n, p) => unsafe { let s = b8(if w { n * 2 } else { n }, p); let mut h = mix(4, n as u64); let mut c = s.chunks_exact(8); for x in &mut c { h = mix(h, u64::from_le_bytes(x.try_into().unwrap())) } for &x in c.remainder() { h = mix(h, x as u64) } h },
        List(l) => items_of(l).iter().fold(5, |h, &x| mix(h, hash(x))), _ => unreachable!(),
    }
}
#[inline(always)]
fn place_of(h: u64, mask: u32) -> usize { ((h >> 32) as u32 ^ h as u32) as usize & mask as usize }
#[inline]
pub fn map_new(cap: usize) -> *mut MapObj { let cap = cap.max(4); let ents = raw(cap * 32) as *mut Ent;
    let (idx, mask) = if cap > 8 { let size = (cap * 2).next_power_of_two(); let idx = raw(size * 4) as *mut u32; unsafe { std::ptr::write_bytes(idx, 0, size) } (idx, size as u32 - 1) } else { (&raw mut NONE as *mut u32, 0) };
    put(MapObj { ents, used: 0, cap: cap as u32, live: 0, idx, mask }) }
#[inline(always)]
fn ents<'a>(m: *mut MapObj) -> &'a [Ent] { unsafe { std::slice::from_raw_parts((*m).ents, (*m).used as usize) } }
#[inline(always)]
fn seek(m: *mut MapObj, k: V) -> Option<usize> {
    unsafe {
        if (*m).mask == 0 { return ents(m).iter().position(|e| key_same(e.k, k)) }
        let mut at = place_of(hash(k), (*m).mask);
        loop { let i = *(*m).idx.add(at); if i == 0 { return None } if key_same((*(*m).ents.add(i as usize - 1)).k, k) { return Some(i as usize - 1) } at = (at + 1) & (*m).mask as usize }
    }
}
#[inline(always)]
fn key_same(a: V, b: V) -> bool { match (a, b) { (Num(x), Num(y)) => x == y, (Text(w, n, p), Text(x, m, q)) => teq(w, n, p, x, m, q), (List(x), List(y)) => key_lists(x, y), _ => false } }
#[inline]
fn key_lists(x: *mut ListObj, y: *mut ListObj) -> bool {
    let (s, t) = (items_of(x), items_of(y)); if s.len() != t.len() { return false }
    for (&p, &q) in s.iter().zip(t.iter()) { if let (Num(a), Num(b)) = (p, q) { if a != b { return false } } else if !same(p, q) { return false } } true
}
#[inline(never)]
fn rebuild(m: *mut MapObj) {
    unsafe {
        let cap = if (*m).live * 2 > (*m).cap || (*m).cap <= 8 { (*m).cap * 2 } else { (*m).cap } as usize;
        let p = raw(cap * 32) as *mut Ent; let mut n = 0;
        for e in ents(m).iter() { if !matches!(e.k, Unset) { p.add(n).write(*e); n += 1 } }
        (*m).ents = p; (*m).used = n as u32; (*m).cap = cap as u32;
        if cap > 8 { let size = cap * 2; let size = size.next_power_of_two(); let idx = raw(size * 4) as *mut u32; std::ptr::write_bytes(idx, 0, size); (*m).idx = idx; (*m).mask = size as u32 - 1; for i in 0..n { note(m, i) } } else { (*m).mask = 0 }
    }
}
fn note(m: *mut MapObj, i: usize) { unsafe { let mut at = place_of(hash((*(*m).ents.add(i)).k), (*m).mask); while *(*m).idx.add(at) != 0 { at = (at + 1) & (*m).mask as usize } *(*m).idx.add(at) = i as u32 + 1 } }
/// `k` is a key already. A list is stored as a copy, so that later changes to it do not reach the map.
#[inline]
pub fn map_set(m: *mut MapObj, k: V, v: V) {
    if let Some(i) = seek(m, k) { unsafe { (*(*m).ents.add(i)).v = v } return }
    unsafe { if (*m).used == (*m).cap { rebuild(m) } let i = (*m).used; (*m).ents.add(i as usize).write(Ent { k: if let List(_) = k { clone(k, 0) } else { k }, v }); (*m).used += 1; (*m).live += 1; if (*m).mask != 0 { note(m, i as usize) } }
}
// A removed entry stays in its place without a key, and so in the index: a search goes past it.
fn map_del(m: *mut MapObj, k: V) { if let Some(i) = seek(m, k) { unsafe { (*m).ents.add(i).write(Ent { k: Unset, v: Null }); (*m).live -= 1 } } }
/// A value as a key, or None if it cannot be one.
#[inline(always)]
fn key(v: V) -> Option<V> {
    match v { Num(_) | Text(..) => Some(v), Bool(b) => Some(if b { lit(b"true") } else { lit(b"false") }), List(l) => { key_list(l, 0); Some(v) } _ => None }
}
#[inline]
fn key_list(l: *mut ListObj, d: u32) { if !items_of(l).iter().all(|x| matches!(x, Num(_))) { key_list_slow(l, d) } }
fn key_list_slow(l: *mut ListObj, d: u32) { if d > 2000 { stop("too deep") } for &x in items_of(l).iter() { match x { List(m) => key_list(m, d + 1), Map(_) => unsupported("a map inside a key"), Fun(_) | Desc(_) => stop("a function is not an answer"), _ => {} } } }
#[inline(always)]
pub fn real_key(v: V) -> V { match key(v) { Some(k) => k, None => stop("that cannot be a key") } }
#[inline(always)]
fn unkey(k: V) -> V { if let List(_) = k { clone(k, 0) } else { k } }
fn clone(v: V, d: u32) -> V { if d > 2000 { stop("too deep") } if let List(l) = v { let s = items_of(l); if !s.iter().any(|x| matches!(x, List(_))) { return list(s) } let r = list_cap(s.len()); for &x in items_of(l).iter() { append(r, clone(x, d + 1)) } List(r) } else { v } }

// ---- the rules
fn kind_of(v: V) -> &'static str { match v { Unset => unreachable!(), Null => "null", Bool(_) => "bool", Num(_) => "number", Text(..) => "text", List(_) => "list", Map(_) => "map", Fun(_) => "function", Desc(_) => "desc" } }
#[inline(always)]
pub fn whole(n: i64) -> V { const S: i64 = 9007199254740991; if n > S || n < -S { stop("not a whole number") } Num(n) }
#[inline(always)]
pub fn truth(v: V) -> bool { match v { Bool(b) => b, Null | Unset => false, Num(n) => n != 0, Text(_, n, _) => n != 0, List(l) => unsafe { (*l).len != 0 }, Map(m) => unsafe { (*m).live != 0 }, Fun(_) | Desc(_) => true } }
#[inline(always)]
pub fn same(a: V, b: V) -> bool {
    match (a, b) { (Num(x), Num(y)) => x == y, (Text(w, n, p), Text(x, m, q)) => teq(w, n, p, x, m, q), (Null, Null) => true, (Bool(x), Bool(y)) => x == y, (List(_), List(_)) | (Map(_), Map(_)) => same_deep(a, b, 0), (Fun(x), Fun(y)) => x == y, (Desc(x), Desc(y)) => x == y, _ => false }
}
#[inline(never)]
fn same_deep(a: V, b: V, d: u32) -> bool {
    if d > 5000 { stop("too deep") }
    match (a, b) {
        (List(x), List(y)) => x == y || { let (s, t) = (items_of(x), items_of(y)); s.len() == t.len() && s.iter().zip(t.iter()).all(|(&p, &q)| same_deep(p, q, d + 1)) },
        (Map(x), Map(y)) => x == y || unsafe { (*x).live == (*y).live && ents(x).iter().all(|e| matches!(e.k, Unset) || seek(y, e.k).is_some_and(|i| same_deep(e.v, ents(y)[i].v, d + 1))) },
        _ => same(a, b),
    }
}
fn rank(v: V) -> i32 { match v { Null => 0, Bool(_) => 1, Num(_) => 2, Text(..) => 3, List(_) => 4, _ => stop("cannot order those") } }
#[inline]
pub fn compare(a: V, b: V) -> Ordering { if let (Num(x), Num(y)) = (a, b) { x.cmp(&y) } else { compare_deep(a, b, 0) } }
fn compare_deep(a: V, b: V, d: u32) -> Ordering {
    if d > 5000 { stop("too deep") }
    if let (Desc(x), Desc(y)) = (a, b) { return unsafe { compare_deep(*y, *x, d + 1) } }
    let (x, y) = (rank(a), rank(b)); if x != y { return x.cmp(&y) }
    match (a, b) {
        (Num(x), Num(y)) => x.cmp(&y), (Bool(x), Bool(y)) => x.cmp(&y), (Text(..), Text(..)) => tcmp(a, b),
        (List(x), List(y)) => { let (s, t) = (items_of(x), items_of(y)); for (&p, &q) in s.iter().zip(t.iter()) { let c = compare_deep(p, q, d + 1); if c != Ordering::Equal { return c } } s.len().cmp(&t.len()) }
        _ => Ordering::Equal,
    }
}
#[inline(always)]
fn order(a: V, b: V) -> Option<Ordering> {
    match (a, b) { (Num(x), Num(y)) => Some(x.cmp(&y)), (Null, _) | (_, Null) => None, _ => Some(order_slow(a, b)) }
}
#[inline(never)]
fn order_slow(a: V, b: V) -> Ordering { if std::mem::discriminant(&a) != std::mem::discriminant(&b) { stop("those are of different kinds") } compare_deep(a, b, 0) }
#[inline(always)] pub fn lt(a: V, b: V) -> bool { if let (Num(x), Num(y)) = (a, b) { return x < y } order(a, b) == Some(Ordering::Less) }
#[inline(always)] pub fn le(a: V, b: V) -> bool { if let (Num(x), Num(y)) = (a, b) { return x <= y } matches!(order(a, b), Some(Ordering::Less | Ordering::Equal)) }
#[inline(always)] pub fn gt(a: V, b: V) -> bool { lt(b, a) }
#[inline(always)] pub fn ge(a: V, b: V) -> bool { le(b, a) }
#[inline(always)]
pub fn at(a: V, i: V) -> V {
    match (a, i) {
        (List(l), Num(n)) => unsafe { if (n as u64) < (*l).len as u64 { *(*l).ptr.add(n as usize) } else { Null } },
        (Text(false, len, p), Num(n)) => if (n as u64) < len as u64 { unsafe { Text(false, 1, p.add(n as usize)) } } else { Null },
        (Map(m), Num(_) | Text(..)) => match seek(m, i) { Some(j) => unsafe { (*(*m).ents.add(j)).v }, None => Null },
        _ => at_slow(a, i),
    }
}
#[inline(never)]
fn at_slow(a: V, i: V) -> V {
    match (a, i) {
        (Map(m), _) => key(i).and_then(|k| seek(m, k)).map_or(Null, |j| ents(m)[j].v),
        (Text(w, n, p), Num(j)) => if (j as u64) < n as u64 { unsafe { chr1(unit(w, p, j as usize)) } } else { Null },
        (Text(_, n, _), Text(..)) => if same(i, lit(b"length")) { Num(n as i64) } else { Null },
        (List(l), Text(..)) => if same(i, lit(b"length")) { Num(items_of(l).len() as i64) } else { Null },
        _ => Null,
    }
}
#[inline(always)]
pub fn holder(a: V) -> V { match a { List(_) | Map(_) => a, _ => stop("expected list or map") } }
#[inline(always)]
pub fn set_at(a: V, i: V, v: V) {
    match (a, i) {
        (List(l), Num(n)) => unsafe { if (n as u64) < (*l).len as u64 { *(*l).ptr.add(n as usize) = v } else if n == (*l).len as i64 { append(l, v) } else { stop("no such place in the list") } },
        (Map(m), _) => map_set(m, real_key(i), v),
        _ => stop("expected number"),
    }
}
/// A negative number written out counts from the end of a list or text.
#[inline(always)]
pub fn from_end(a: V, n: i64) -> V { match a { Text(_, l, _) => Num(l as i64 - n), List(l) => unsafe { Num((*l).len as i64 - n) }, _ => { spend(2); Num(-n) } } }
/// What `let a, b = v` may take apart.
#[inline(always)]
pub fn parts(v: V) -> V { match v { Null | List(_) | Text(..) => v, _ => stop("expected list or text") } }
#[inline(always)]
fn number(v: V) -> i64 { match v { Num(n) => n, _ => stop("expected number") } }
#[inline(always)]
fn or0(v: V) -> i64 { match v { Num(n) => n, Null => 0, _ => stop("expected number") } }
#[inline(always)] pub fn add(a: V, b: V) -> V { if let (Num(x), Num(y)) = (a, b) { whole(x.wrapping_add(y)) } else { add_slow(a, b) } }
#[inline(never)]
fn add_slow(a: V, b: V) -> V {
    match (a, b) {
        (Text(..), Text(..)) => concat(a, b),
        (Null, List(l)) | (List(l), Null) => list(items_of(l)),
        (Null, _) => b, (_, Null) => a,
        (Text(..), _) | (_, Text(..)) => concat(str(a), str(b)),
        (List(x), List(y)) => { let (s, t) = (items_of(x), items_of(y)); spend((s.len() + t.len()) as i64 >> 3); let r = list_cap(s.len() + t.len()); unsafe { copy_nonoverlapping(s.as_ptr(), (*r).ptr, s.len()); copy_nonoverlapping(t.as_ptr(), (*r).ptr.add(s.len()), t.len()); (*r).len = (s.len() + t.len()) as u32 } List(r) }
        _ => whole(number(a) + number(b)),
    }
}
#[inline(always)] pub fn sub(a: V, b: V) -> V { whole(or0(a).wrapping_sub(or0(b))) }
#[inline(always)] pub fn mul(a: V, b: V) -> V { match or0(a).checked_mul(or0(b)) { Some(n) => whole(n), None => stop("not a whole number") } }
/// The interpreter divides as doubles do, which matters only for very large numbers.
#[inline(always)]
fn floor_div(a: i64, b: i64) -> i64 {
    if b == 0 { stop("division by zero") }
    if a.unsigned_abs() < 1 << 31 && b.unsigned_abs() < 1 << 31 { let (x, y) = (a as i32, b as i32); let q = x.wrapping_div(y); return (q - ((x % y != 0) && ((x < 0) != (y < 0))) as i32) as i64 }
    (a as f64 / b as f64).floor() as i64
}
#[inline(always)] pub fn div(a: V, b: V) -> V { whole(floor_div(or0(a), or0(b))) }
#[inline(always)] pub fn rem(a: V, b: V) -> V { let (x, y) = (or0(a), or0(b)); let q = floor_div(x, y); if x.unsigned_abs() < 1 << 31 && y.unsigned_abs() < 1 << 31 { Num(x - y * q) } else { whole((x as f64 - y as f64 * q as f64) as i64) } }
#[inline(always)] pub fn neg(a: V) -> V { match a { Num(n) => whole(-n), Null => Num(0), Text(..) => Desc(put(a)), _ => stop("expected number") } }

// ---- going over things
pub enum Iter { Count(i64), Chars(*const u8, usize), Items(*const V, usize), Pairs(*const V, usize), Numbered(*const V, usize) }
fn chars(v: V) -> *mut ListObj {
    let Text(w, n, p) = v else { unreachable!() };
    let r = list_cap(n as usize);
    if !w { for i in 0..n as usize { append(r, Text(false, 1, unsafe { p.add(i) })) } return r }
    let u = units(v); let mut i = 0;
    while i < u.len() { let two = (0xd800..0xdc00).contains(&u[i]) && i + 1 < u.len() && (0xdc00..0xe000).contains(&u[i + 1]); append(r, from_units(&u[i..i + 1 + two as usize])); i += 1 + two as usize } r
}
fn steps(a: i64, b: i64, step: i64) -> i64 { if step == 0 { stop("range step is 0") } let d = b as i128 - a as i128; let n = if step > 0 { (d + step as i128 - 1).div_euclid(step as i128) } else { (-d - step as i128 - 1).div_euclid(-step as i128) }; let n = n.max(0) as i64; spend(n / 2); n }
/// The list a value stands for when something goes over it. A list is itself, not a copy.
fn items(v: V) -> *mut ListObj {
    let l = match v {
        List(l) => l, Null => list_cap(0), Text(..) => chars(v),
        Map(m) => { let r = list_cap(ents(m).len()); for e in ents(m).iter() { if !matches!(e.k, Unset) { append(r, unkey(e.k)) } } r }
        Num(n) => { let n = steps(0, n, 1); let r = list_cap(n as usize); for i in 0..n { append(r, Num(i)) } r }
        _ => stop("expected list"),
    };
    spend(unsafe { (*l).len } as i64 >> 3); l
}
/// `still` says that nothing in the loop can change a list in place, so no copy is needed.
#[inline]
pub fn over(v: V, still: bool) -> Iter {
    if let Num(n) = v { let n = steps(0, n, 1); spend(n >> 3); return Iter::Count(n) }
    if let Text(false, n, p) = v { spend(n as i64 >> 3); return Iter::Chars(p, n as usize) }
    let l = items(v); let l = if still || !matches!(v, List(_)) { l } else { let List(c) = list(items_of(l)) else { unreachable!() }; c };
    unsafe { Iter::Items((*l).ptr, (*l).len as usize) }
}
/// For two or more names: the entries of a map, or items to take apart, or position and item when no item can be.
pub fn over_parts(v: V, still: bool, names: usize, at: bool) -> Iter {
    if let Map(m) = v { let r = list_cap(ents(m).len() * 2); for e in ents(m).iter() { if !matches!(e.k, Unset) { spend(1); append(r, unkey(e.k)); append(r, e.v) } } return unsafe { Iter::Pairs((*r).ptr, (*r).len as usize / 2) } }
    let it = over(v, still); if names != 2 || at { return it }
    let it = if let Iter::Chars(p, n) = it { let l = chars(Text(false, n as u32, p)); unsafe { Iter::Items((*l).ptr, n) } } else { it };
    match it { Iter::Items(p, n) if !unsafe { std::slice::from_raw_parts(p, n) }.iter().any(|x| matches!(x, List(_))) => Iter::Numbered(p, n), _ => it }
}
impl Iter {
    #[inline(always)] pub fn len(&self) -> usize { match *self { Iter::Count(n) => n as usize, Iter::Chars(_, n) | Iter::Items(_, n) | Iter::Pairs(_, n) | Iter::Numbered(_, n) => n } }
    #[inline(always)] pub fn is_empty(&self) -> bool { self.len() == 0 }
    #[inline(always)]
    pub fn get(&self, j: usize) -> V { unsafe { match *self { Iter::Count(_) => Num(j as i64), Iter::Chars(p, _) => Text(false, 1, p.add(j)), Iter::Items(p, _) => *p.add(j), Iter::Pairs(p, _) => list(&[*p.add(j * 2), *p.add(j * 2 + 1)]), Iter::Numbered(p, _) => list(&[Num(j as i64), *p.add(j)]) } } }
    #[inline(always)]
    pub fn two(&self, j: usize) -> (V, V) { unsafe { match *self { Iter::Count(_) => (Num(j as i64), Num(j as i64)), Iter::Chars(..) | Iter::Items(..) => { let v = parts(self.get(j)); (at(v, Num(0)), at(v, Num(1))) } Iter::Pairs(p, _) => (*p.add(j * 2), *p.add(j * 2 + 1)), Iter::Numbered(p, _) => (Num(j as i64), *p.add(j)) } } }
}
/// The start, step and length of a range that a loop goes over without making it.
#[inline(always)]
pub fn span(a: &[V]) -> (i64, i64, i64) { let (s, e, t) = range_of(a); let n = steps(s, e, t); spend(n >> 3); (s, t, n) }
#[inline(always)]
fn range_of(a: &[V]) -> (i64, i64, i64) { let st = if a.len() > 2 { a[2] } else { Num(1) }; if a.len() < 2 || matches!(a[1], Null) { (0, number(a[0]), 1) } else { (number(a[0]), number(a[1]), number(st)) } }

// ---- functions as values
pub fn apply(f: V, xs: &[V]) -> V {
    let Fun(p) = f else { stop("expected a function") }; let f = unsafe { &*p };
    if f.nat >= 0 { if xs.len() < NAT[f.nat as usize].1 { stop("a built-in takes more values") } return (NAT[f.nat as usize].2)(xs) }
    enter(); let r = (f.code)(f.env, xs); leave(); r
}
/// A call through a name that holds a function. push and slice look at how their first value is written, which is gone here.
pub fn apply_named(f: V, xs: &[V], special: bool) -> V { if let Fun(p) = f && special && unsafe { (*p).nat } >= 0 && matches!(NAT[unsafe { (*p).nat } as usize].0, "push" | "slice" | "sort" | "reverse") { unsupported("push, slice, sort or reverse under another name") } apply(f, xs) }
fn back(f: V, xs: &[V]) -> V { if let Fun(p) = f { let n = unsafe { (*p).nat }; if n >= 0 { let k = NAT[n as usize].1.max(1); return apply(f, &xs[..k.min(xs.len())]) } } apply(f, xs) }
fn no_code(_: Env, _: &[V]) -> V { unreachable!() }
pub fn native(id: usize) -> V { static mut F: Vec<*const FnObj> = Vec::new(); unsafe { if F.is_empty() { for i in 0..NAT.len() { F.push(Box::leak(Box::new(FnObj { code: no_code, env: std::ptr::null(), args: 0, nat: i as i32 }))) } } Fun(F[id]) } }

// ---- JSON, with JavaScript's order of keys: whole numbers first and rising
fn index_key(k: V) -> Option<u32> {
    match k {
        Num(n) => if (0..4294967295).contains(&n) { Some(n as u32) } else { None },
        Text(false, n, p) => { let s = unsafe { b8(n, p) }; if s.is_empty() || s.len() > 10 || (s[0] == b'0' && s.len() > 1) || !s.iter().all(u8::is_ascii_digit) { return None } let v = s.iter().fold(0u64, |a, c| a * 10 + (c - 48) as u64); if v < 4294967295 { Some(v as u32) } else { None } }
        _ => None,
    }
}
fn quote(v: V, o: &mut Vec<u8>) {
    o.push(b'"');
    for c in char::decode_utf16(units(v)) { match c {
        Ok('"') => o.extend(b"\\\""), Ok('\\') => o.extend(b"\\\\"), Ok('\n') => o.extend(b"\\n"), Ok('\r') => o.extend(b"\\r"), Ok('\t') => o.extend(b"\\t"), Ok('\u{8}') => o.extend(b"\\b"), Ok('\u{c}') => o.extend(b"\\f"),
        Ok(c) if (c as u32) < 32 => o.extend(format!("\\u{:04x}", c as u32).bytes()), Ok(c) => o.extend(c.encode_utf8(&mut [0; 4]).bytes()), Err(e) => o.extend(format!("\\u{:04x}", e.unpaired_surrogate()).bytes()),
    } }
    o.push(b'"');
}
fn json(v: V, o: &mut Vec<u8>, d: u32) {
    if d > 3000 { stop("too deep") }
    match v {
        Null | Unset => o.extend(b"null"), Bool(b) => o.extend(if b { &b"true"[..] } else { b"false" }), Num(n) => o.extend(n.to_string().bytes()), Text(..) => quote(v, o),
        List(l) => { o.push(b'['); for (i, &x) in items_of(l).iter().enumerate() { if i > 0 { o.push(b',') } json(x, o, d + 1) } o.push(b']') }
        Map(m) => {
            let mut nums: Vec<(u32, V)> = Vec::new(); let mut rest: Vec<(V, V)> = Vec::new();
            for e in ents(m).iter() { if matches!(e.k, Unset) { continue } if let Some(i) = index_key(e.k) { match nums.iter_mut().find(|x| x.0 == i) { Some(x) => x.1 = e.v, None => nums.push((i, e.v)) } } else {
                let k = match e.k { Num(n) => num_text(n), List(_) => { let mut b = Vec::new(); json(e.k, &mut b, d + 1); from_str(std::str::from_utf8(&b).unwrap()) } k => k };
                match rest.iter_mut().find(|x| same(x.0, k)) { Some(x) => x.1 = e.v, None => rest.push((k, e.v)) } } }
            nums.sort_by_key(|x| x.0); o.push(b'{'); let mut first = true;
            for (i, x) in nums { if !first { o.push(b',') } first = false; o.extend(format!("\"{i}\":").bytes()); json(x, o, d + 1) }
            for (k, x) in rest { if !first { o.push(b',') } first = false; quote(k, o); o.push(b':'); json(x, o, d + 1) }
            o.push(b'}')
        }
        Fun(_) | Desc(_) => stop("a function is not an answer"),
    }
}
pub fn to_json(v: V) -> Vec<u8> { let mut o = Vec::new(); json(v, &mut o, 0); o }
/// An answer may hold no function.
pub fn answer(v: V) -> V { fn go(v: V, d: u32) { if d > 3000 { stop("too deep") } match v { List(l) => for &x in items_of(l).iter() { go(x, d + 1) }, Map(m) => for e in ents(m).iter() { if let List(_) = e.k { continue } go(e.v, d + 1) }, Fun(_) | Desc(_) => stop("a function is not an answer"), _ => {} } } go(v, 0); v }
pub fn from_json(s: &[u8]) -> V {
    fn ws(s: &[u8], i: &mut usize) { while *i < s.len() && s[*i].is_ascii_whitespace() { *i += 1 } }
    fn text(s: &[u8], i: &mut usize) -> V {
        *i += 1; let from = *i; while s[*i] != b'"' && s[*i] != b'\\' && s[*i] < 128 { *i += 1 } if s[*i] == b'"' { *i += 1; return bytes(&s[from..*i - 1]) }
        let mut u: Vec<u16> = s[from..*i].iter().map(|&b| b as u16).collect();
        loop { match s[*i] {
            b'"' => { *i += 1; return from_units(&u) }
            b'\\' => { let c = s[*i + 1]; *i += 2; u.push(match c { b'n' => 10, b't' => 9, b'r' => 13, b'b' => 8, b'f' => 12, b'u' => { *i += 4; u16::from_str_radix(std::str::from_utf8(&s[*i - 4..*i]).unwrap(), 16).unwrap() } c => c as u16 }) }
            _ => { let a = *i; *i += 1; while s[*i] != b'"' && s[*i] != b'\\' { *i += 1 } u.extend(std::str::from_utf8(&s[a..*i]).unwrap().encode_utf16()) }
        } }
    }
    fn go(s: &[u8], i: &mut usize) -> V {
        ws(s, i);
        let v = match s[*i] {
            b'"' => text(s, i), b'n' => { *i += 4; Null } b't' => { *i += 4; Bool(true) } b'f' => { *i += 5; Bool(false) }
            b'[' => { *i += 1; let l = list_cap(4); ws(s, i); while s[*i] != b']' { append(l, go(s, i)); if s[*i] == b',' { *i += 1 } } *i += 1; List(l) }
            b'{' => { *i += 1; let mut all = Vec::new(); ws(s, i); while s[*i] != b'}' { ws(s, i); let k = text(s, i); ws(s, i); *i += 1; all.push((k, go(s, i))); if s[*i] == b',' { *i += 1 } } *i += 1; all.sort_by_key(|x| index_key(x.0).map_or(u64::MAX, |n| n as u64)); let m = map_new(all.len()); for (k, v) in all { map_set(m, k, v) } Map(m) }
            _ => { let a = *i; while *i < s.len() && !matches!(s[*i], b',' | b']' | b'}') && !s[*i].is_ascii_whitespace() { *i += 1 } match std::str::from_utf8(&s[a..*i]).unwrap().parse() { Ok(n) => Num(n), Err(_) => unsupported("a number that is not whole") } }
        };
        ws(s, i); v
    }
    go(s, &mut 0)
}

// ---- the built-ins
fn str(v: V) -> V { match v { Text(..) => v, Null | Unset => lit(b""), Num(n) => num_text(n), Bool(b) => if b { lit(b"true") } else { lit(b"false") }, _ => from_str(std::str::from_utf8(&to_json(v)).unwrap()) } }
#[inline(always)] fn text(v: V) -> V { match v { Text(..) => v, _ => stop("expected text") } }
#[inline(always)] fn lst(v: V) -> *mut ListObj { match v { List(l) => l, _ => stop("expected list") } }
#[inline(always)] fn arg(a: &[V], i: usize, or: V) -> V { if i < a.len() { a[i] } else { or } }
fn spot(l: *mut ListObj, i: V) -> usize { let n = number(i); if n < 0 || n >= items_of(l).len() as i64 { stop("no such place in the list") } n as usize }
#[inline(always)] pub fn len(v: V) -> V { Num(match v { Null => 0, List(l) => unsafe { (*l).len as i64 }, Text(_, n, _) => n as i64, Map(m) => unsafe { (*m).live as i64 }, _ => stop("expected list or text or map") }) }
#[inline(always)] pub fn push(l: V, x: V) -> V { append(lst(l), x); l }
#[inline(always)] pub fn min2(a: V, b: V) -> V { if let (Num(x), Num(y)) = (a, b) { Num(x.min(y)) } else { extreme(&[a, b], Ordering::Less) } }
#[inline(always)] pub fn max2(a: V, b: V) -> V { if let (Num(x), Num(y)) = (a, b) { Num(x.max(y)) } else { extreme(&[a, b], Ordering::Greater) } }
fn extreme(a: &[V], want: Ordering) -> V {
    let (xs, f) = match a { [List(l)] => (*l, None), [List(l), f @ Fun(_), ..] => (*l, Some(*f)), _ => { let List(l) = list(a) else { unreachable!() }; (l, None) } };
    spend(items_of(xs).len() as i64 >> 3); let (mut best, mut top) = (Null, Null); let mut i = 0;
    while i < items_of(xs).len() { let x = items_of(xs)[i]; i += 1; let k = if let Some(f) = f { back(f, &[x]) } else { x }; if matches!(k, Null) { continue } if matches!(top, Null) || compare(k, top) == want { best = x; top = k } }
    best
}
#[inline] pub fn has(x: V, v: V) -> bool {
    match (x, v) { (Null, _) => false, (Map(m), _) => key(v).is_some_and(|k| seek(m, k).is_some()), (Text(..), Text(..)) => index_of(x, v, 0).is_some(), (Text(..), _) => false, (List(l), _) => { let s = items_of(l); spend(s.len() as i64 >> 3); s.iter().any(|&y| same(y, v)) } _ => stop("expected list or text or map") }
}
fn index_of(x: V, v: V, from: usize) -> Option<usize> {
    let (Text(wa, n, p), Text(wb, m, q)) = (x, v) else { unreachable!() }; let (n, m) = (n as usize, m as usize); if m == 0 { return (from <= n).then_some(from) } if n < m { return None }
    if !wa && !wb { let (s, t) = unsafe { (b8(n as u32, p), b8(m as u32, q)) }; return (from..=n - m).find(|&i| s[i] == t[0] && &s[i..i + m] == t) }
    let (s, t) = (units(x), units(v)); (from..=n - m).find(|&i| s[i..i + m] == t[..])
}
fn cut(x: V, a: V, b: V) -> V {
    let n = match x { List(l) => items_of(l).len() as i64, Text(_, n, _) => n as i64, _ => stop("expected list or text") };
    let from = if let Null = a { 0 } else { number(a).max(0) }.min(n); let to = if let Null = b { n } else { number(b).max(0) }.min(n).max(from);
    spend((to - from) >> 3); match x { List(l) => list(&items_of(l)[from as usize..to as usize]), _ => part(x, from as usize, to as usize) }
}
pub fn slice(a: &[V]) -> V { cut(a[0], arg(a, 1, Null), arg(a, 2, Null)) }
fn split_by(s: V, sep: V) -> *mut ListObj {
    let (Text(w, n, p), Text(_, m, _)) = (text(s), text(sep)) else { unreachable!() }; let r = list_cap(4);
    if m == 0 { for i in 0..n as usize { append(r, unsafe { chr1(unit(w, p, i)) }) } return r }
    let mut from = 0; while let Some(i) = index_of(s, sep, from) { append(r, part(s, from, i)); from = i + m as usize } append(r, part(s, from, n as usize)); r
}
fn space(u: u16) -> bool { matches!(u, 9..=13 | 32 | 160 | 0x1680 | 0x2000..=0x200a | 0x2028 | 0x2029 | 0x202f | 0x205f | 0x3000 | 0xfeff) }
fn trim(s: V) -> V { let Text(w, n, p) = text(s) else { unreachable!() }; let (mut a, mut b) = (0, n as usize); unsafe { while a < b && space(unit(w, p, a)) { a += 1 } while b > a && space(unit(w, p, b - 1)) { b -= 1 } } part(s, a, b) }
fn digits(s: &[u16]) -> i64 { s.iter().fold(0i64, |a, &c| { let n = a.saturating_mul(10).saturating_add(c as i64 - 48); if n > 9007199254740991 { stop("not a whole number") } n }) }
fn is_d(u: u16) -> bool { (48..58).contains(&u) }
fn is_a(u: u16) -> bool { (65..91).contains(&u) || (97..123).contains(&u) }
fn fits(v: V, f: fn(u16) -> bool) -> V { Bool(if let Text(w, n, p) = v { n > 0 && (0..n as usize).all(|i| f(unsafe { unit(w, p, i) })) } else { false }) }
fn int(s: V) -> V { if let Null | Num(_) = s { return s } let u = units(trim(s)); let (minus, d) = match u.first() { Some(43) => (false, &u[1..]), Some(45) => (true, &u[1..]), _ => (false, &u[..]) }; if d.is_empty() || !d.iter().all(|&c| is_d(c)) { return Null } let n = digits(d); Num(if minus { -n } else { n }) }
fn joined(l: *mut ListObj, sep: V) -> V {
    let all: Vec<V> = items_of(l).iter().map(|&x| str(x)).collect(); let sep = text(sep); let wide = |v: &V| matches!(v, Text(true, ..));
    if wide(&sep) || all.iter().any(wide) { let mut u = Vec::new(); for (i, &x) in all.iter().enumerate() { if i > 0 { u.extend(units(sep)) } u.extend(units(x)) } return from_units(&u) }
    let n = |v: V| if let Text(_, n, _) = v { n as usize } else { 0 }; let size = all.iter().map(|&x| n(x)).sum::<usize>() + n(sep) * all.len().saturating_sub(1); let p = raw_bytes(size); let mut o = 0;
    let mut w = |v: V| { let Text(_, n, q) = v else { unreachable!() }; unsafe { copy_nonoverlapping(q, p.add(o), n as usize) } o += n as usize };
    for (i, &x) in all.iter().enumerate() { if i > 0 { w(sep) } w(x) } Text(false, size as u32, p)
}
fn cased(s: V, up: bool) -> V {
    let Text(w, n, p) = text(s) else { unreachable!() };
    if !w && unsafe { b8(n, p) }.is_ascii() { let b = unsafe { b8(n, p) }; return bytes(&if up { b.to_ascii_uppercase() } else { b.to_ascii_lowercase() }) }
    let mut out = Vec::new(); let mut run = String::new(); let turn = |r: &mut String, out: &mut Vec<u16>| { out.extend(if up { r.to_uppercase() } else { r.to_lowercase() }.encode_utf16()); r.clear() };
    for c in char::decode_utf16(units(s)) { match c { Ok(c) => run.push(c), Err(e) => { turn(&mut run, &mut out); out.push(e.unpaired_surrogate()) } } } turn(&mut run, &mut out); from_units(&out)
}
fn deep(v: V, d: u32) -> V {
    spend(1); if d > 5000 { stop("too deep") }
    match v { List(l) => { let n = items_of(l).len(); let r = list_cap(n); for i in 0..n { append(r, deep(items_of(l)[i], d + 1)) } List(r) } Map(m) => { let r = map_new(ents(m).len()); for e in ents(m).iter() { if !matches!(e.k, Unset) { map_set(r, e.k, deep(e.v, d + 1)) } } Map(r) } _ => v }
}
fn padded(a: &[V], left: bool, c: V) -> V {
    let w = number(a[1]); spend(w.max(0)); let (s, c) = (str(a[0]), text(arg(a, 2, c))); let (Text(_, n, _), Text(_, m, _)) = (s, c) else { unreachable!() }; if w <= n as i64 || m == 0 { return s }
    let u = units(c); let fill = from_units(&(0..w as usize - n as usize).map(|i| u[i % u.len()]).collect::<Vec<_>>()); if left { concat(fill, s) } else { concat(s, fill) }
}
/// A stable merge sort. What the order function costs is counted per comparison, as in the interpreter, but not in the same number of comparisons.
fn merge_sort(a: &mut Vec<(V, V)>, less: &mut dyn FnMut(V, V) -> bool) {
    let n = a.len(); if n < 2 { return }
    if n <= 16 { for i in 1..n { let x = a[i]; let mut j = i; while j > 0 && less(x.0, a[j - 1].0) { a[j] = a[j - 1]; j -= 1 } a[j] = x } return }
    let mut r = a.split_off(n / 2); merge_sort(a, less); merge_sort(&mut r, less); let l = std::mem::take(a); let (mut i, mut j) = (0, 0);
    while i < l.len() && j < r.len() { if less(r[j].0, l[i].0) { a.push(r[j]); j += 1 } else { a.push(l[i]); i += 1 } } a.extend(&l[i..]); a.extend(&r[j..]);
}
pub fn sort(a: &[V]) -> V {
    let xs = items_of(items(a[0])); spend(xs.len() as i64); let f = arg(a, 1, Null);
    if let Fun(p) = f && unsafe { (*p).nat < 0 && (*p).args == 2 } {
        let mut v: Vec<(V, V)> = xs.iter().map(|&x| (x, x)).collect();
        merge_sort(&mut v, &mut |x, y| match apply(f, &[x, y]) { Bool(b) => b, Null => false, r => number(r) < 0 });
        return list(&v.iter().map(|x| x.1).collect::<Vec<_>>());
    }
    if let Null = f { if xs.iter().all(|x| matches!(x, Num(_))) { let mut v = xs.to_vec(); v.sort_by_key(|x| if let Num(n) = x { *n } else { 0 }); return list(&v) } }
    let snap: Vec<V> = xs.to_vec(); let given = truthy_fn(f); let mut v: Vec<(V, V)> = snap.iter().map(|&x| (if given { back(f, &[x]) } else { x }, x)).collect();
    merge_sort(&mut v, &mut |x, y| compare(x, y) == Ordering::Less); let r = list_cap(v.len()); for x in v { append(r, x.1) } List(r)
}
// `f ? back(f, x) : x` in the interpreter: any value JavaScript holds true is taken for a function, and stops if it is none.
fn truthy_fn(f: V) -> bool { match f { Null | Unset | Bool(false) | Num(0) | Text(_, 0, _) => false, _ => true } }
pub fn reverse(a: &[V]) -> V { let l = items_of(items(a[0])); let r = list_cap(l.len()); for &x in l.iter().rev() { append(r, x) } if let Text(..) = a[0] { joined(r, lit(b"")) } else { List(r) } }
/// `sort(xs)` or `reverse(xs)` as a whole statement changes the list itself.
pub fn in_place(l: V, v: V) { if let (List(l), List(v)) = (l, v) { for i in 0..items_of(v).len() { set_at(List(l), Num(i as i64), items_of(v)[i]) } } }
fn leap(y: i64) -> bool { (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 }
fn monthdays(y: i64, m: i64) -> i64 { if m == 2 && leap(y) { 29 } else { [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m as usize - 1] } }
fn day_number(y: i64, m: i64, d: i64) -> i64 { let p = y - 1; p * 365 + p.div_euclid(4) - p.div_euclid(100) + p.div_euclid(400) + d + (1..m).map(|k| monthdays(y, k)).sum::<i64>() }
pub fn days(a: &[V]) -> V {
    let (y, m, d) = match a[0] {
        Text(..) => { let u = units(a[0]); if u.len() != 10 || u[4] != 45 || u[7] != 45 || !u.iter().enumerate().all(|(i, &c)| i == 4 || i == 7 || is_d(c)) { return Null } (Num(digits(&u[..4])), Num(digits(&u[5..7])), Num(digits(&u[8..]))) }
        List(_) => (at(a[0], Num(0)), at(a[0], Num(1)), at(a[0], Num(2))), y => (y, arg(a, 1, Null), arg(a, 2, Null)),
    };
    if let (Null, _, _) | (_, Null, _) | (_, _, Null) = (y, m, d) { return Null } let (y, m, d) = (number(y), number(m), number(d));
    if y > 20_000_000_000_000 { stop("not a whole number") } if y < 1 || !(1..=12).contains(&m) || d < 1 || d > monthdays(y, m) { Null } else { whole(day_number(y, m, d)) }
}
fn ymd3(v: V) -> Option<(i64, i64, i64)> {
    let n = match v { Num(n) => n, _ => match days(&[v]) { Num(n) => n, _ => return None } }; if !(1..=4000000).contains(&n) { stop("day number out of range") }
    let (mut y, mut m) = (n / 366 + 1, 1); while day_number(y + 1, 1, 1) <= n { y += 1 } let mut n = n - day_number(y, 1, 1) + 1; while n > monthdays(y, m) { n -= monthdays(y, m); m += 1 } Some((y, m, n))
}
pub fn enumerate(a: &[V]) -> V { let l = items_of(items(a[0])); let r = list_cap(l.len()); for (i, &x) in l.iter().enumerate() { spend(1); append(r, list(&[Num(i as i64), x])) } List(r) }
/// Goes over the items as JavaScript does: as many as there were at the start, each read when its turn comes.
fn each(xs: V, mut f: impl FnMut(V, usize) -> bool) { let l = items(xs); let n = items_of(l).len(); for i in 0..n { let s = items_of(l); if i >= s.len() || !f(s[i], i) { break } } }
fn first(xs: V, v: V) -> V { let mut at = -1; each(xs, |x, j| { if if let Fun(_) = v { truth(back(v, &[x, Num(j as i64)])) } else { same(x, v) } { at = j as i64; false } else { true } }); Num(at) }
fn entries(v: V) -> V { let Map(m) = v else { if let Null = v { return list(&[]) } stop("expected map") }; let r = list_cap(ents(m).len()); for e in ents(m).iter() { if !matches!(e.k, Unset) { spend(1); append(r, list(&[unkey(e.k), e.v])) } } List(r) }
fn keep(xs: V, f: V) -> *mut ListObj { let r = list_cap(4); each(xs, |x, j| { if truth(back(f, &[x, Num(j as i64)])) { append(r, x) } true }); r }
pub fn grid(a: &[V]) -> V { let (h, w, v) = (number(a[0]).max(0), number(a[1]).max(0), arg(a, 2, Null)); spend(h.saturating_add(h.saturating_mul(w))); let r = list_cap(h as usize); for _ in 0..h { let row = list_cap(w as usize); for _ in 0..w { append(row, deep(v, 0)) } append(r, List(row)) } List(r) }
fn tokens(s: V) -> V {
    let u = units(text(s)); let r = list_cap(8); let mut i = 0;
    while i < u.len() { let a = i; if is_d(u[i]) { while i < u.len() && is_d(u[i]) { i += 1 } spend(1); append(r, Num(digits(&u[a..i]))) } else if is_a(u[i]) { while i < u.len() && is_a(u[i]) { i += 1 } spend(1); append(r, from_units(&u[a..i])) } else { i += 1; if !space(u[a]) { spend(1); append(r, chr1(u[a])) } } } List(r)
}
fn words(s: V) -> V { let u = units(text(s)); let r = list_cap(4); let mut i = 0; while i < u.len() { if space(u[i]) { i += 1; continue } let a = i; while i < u.len() && !space(u[i]) { i += 1 } append(r, part(s, a, i)) } List(r) }
fn two(n: i64) -> V { padded(&[Num(n), Num(2)], true, lit(b"0")) }
fn free(f: impl FnOnce() -> V) -> V { unsafe { let was = FUEL; let r = f(); FUEL = was; r } }
type Nat = (&'static str, usize, fn(&[V]) -> V);
/// Name, how many values it needs, and what it does.
pub static NAT: &[Nat] = &[
    ("len", 1, |a| len(a[0])), ("push", 2, |a| push(a[0], a[1])),
    ("pop", 1, |a| { if let Map(_) = a[0] { return remove(&[a[0], arg(a, 1, Null)]) } let l = lst(a[0]); let n = items_of(l).len(); if n == 0 { Null } else if let Null = arg(a, 1, Null) { take(l, n - 1) } else { take(l, spot(l, a[1])) } }),
    ("shift", 1, |a| { let l = lst(a[0]); if items_of(l).is_empty() { Null } else { take(l, 0) } }),
    ("insert", 3, |a| { let l = lst(a[0]); let n = items_of(l).len(); let i = number(a[1]).clamp(0, n as i64) as usize; append(l, Null); unsafe { let p = (*l).ptr.add(i); copy(p, p.add(1), n - i); p.write(a[2]) } a[0] }),
    ("remove", 2, remove), ("keys", 1, |a| if let Null = a[0] { list(&[]) } else if let Map(_) = a[0] { List(items(a[0])) } else { stop("expected map") }),
    ("values", 1, |a| match a[0] { Null => list(&[]), Map(m) => { let r = list_cap(ents(m).len()); for e in ents(m).iter() { if !matches!(e.k, Unset) { append(r, e.v) } } List(r) } _ => stop("expected map") }),
    ("entries", 1, |a| entries(a[0])), ("has", 2, |a| Bool(has(a[0], a[1]))), ("get", 2, |a| match at(a[0], a[1]) { Null => arg(a, 2, Null), v => v }),
    ("str", 1, |a| str(a[0])), ("int", 1, |a| int(match a[0] { Null | Num(_) => a[0], v => text(v) })), ("kind", 1, |a| lit(kind_of(a[0]).as_bytes())),
    ("isdigit", 1, |a| fits(a[0], is_d)), ("isalpha", 1, |a| fits(a[0], is_a)), ("isalnum", 1, |a| fits(a[0], |u| is_d(u) || is_a(u))), ("isupper", 1, |a| fits(a[0], |u| (65..91).contains(&u))), ("islower", 1, |a| fits(a[0], |u| (97..123).contains(&u))), ("isspace", 1, |a| fits(a[0], space)),
    ("ord", 1, |a| if let Text(w, n, p) = text(a[0]) { if n == 0 { stop("ord of empty text") } Num(unsafe { unit(w, p, 0) } as i64) } else { Null }), ("chr", 1, |a| chr1(number(a[0]) as u16)),
    ("split", 1, |a| if let Null = arg(a, 1, Null) { words(a[0]) } else { List(split_by(a[0], a[1])) }), ("tokens", 1, |a| tokens(a[0])), ("join", 1, |a| joined(items(a[0]), arg(a, 1, lit(b"")))), ("chars", 1, |a| list(items_of(items(a[0])))),
    ("slice", 1, slice), ("replace", 3, |a| { let l = split_by(a[0], a[1]); joined(l, str(a[2])) }), ("upper", 1, |a| cased(a[0], true)), ("lower", 1, |a| cased(a[0], false)), ("trim", 1, |a| trim(a[0])),
    ("starts", 2, |a| { let (Text(_, n, _), Text(_, m, _)) = (text(a[0]), text(a[1])) else { unreachable!() }; Bool(m <= n && same(part(a[0], 0, m as usize), a[1])) }),
    ("ends", 2, |a| { let (Text(_, n, _), Text(_, m, _)) = (text(a[0]), text(a[1])) else { unreachable!() }; Bool(m <= n && same(part(a[0], (n - m) as usize, n as usize), a[1])) }),
    ("find", 2, |a| match (a[0], a[1]) { (_, Fun(_)) => first(a[0], a[1]), (Text(..), Text(..)) => Num(index_of(a[0], a[1], 0).map_or(-1, |i| i as i64)), (Text(..), _) => Num(-1), _ => first(a[0], a[1]) }),
    ("count", 2, |a| match (a[0], a[1]) { (_, Fun(_)) => Num(items_of(keep(a[0], a[1])).len() as i64), (Text(..), Text(_, n, _)) => Num(if n == 0 { 0 } else { items_of(split_by(a[0], a[1])).len() as i64 - 1 }), (Text(..), _) => Num(0), _ => { let mut n = 0; each(a[0], |x, _| { n += same(x, a[1]) as i64; true }); Num(n) } }),
    ("sum", 1, |a| { let f = arg(a, 1, Null); let g = truthy_fn(f); let mut t = Num(0); each(a[0], |x, _| { t = whole(or0(t) + or0(if g { back(f, &[x]) } else { x })); true }); t }),
    ("min", 0, |a| extreme(a, Ordering::Less)), ("max", 0, |a| extreme(a, Ordering::Greater)), ("abs", 1, |a| Num(number(a[0]).abs())),
    ("range", 1, |a| { let (s, e, t) = range_of(a); let n = steps(s, e, t); let r = list_cap(n as usize); for i in 0..n { append(r, Num(s + i * t)) } List(r) }), ("grid", 2, grid),
    ("map", 2, |a| { let r = list_cap(4); each(a[0], |x, j| { append(r, back(a[1], &[x, Num(j as i64)])); true }); List(r) }), ("filter", 2, |a| List(keep(a[0], a[1]))),
    ("reduce", 2, |a| { let (mut f, mut s) = (a[1], arg(a, 2, Null)); if let Fun(_) = s { std::mem::swap(&mut f, &mut s) } let mut r = s; each(a[0], |x, j| { r = if j == 0 && matches!(s, Null) { x } else { apply(f, &[r, x]) }; true }); r }),
    ("any", 1, |a| { let f = arg(a, 1, Null); let g = truthy_fn(f); let mut r = false; each(a[0], |x, _| { r = truth(if g { back(f, &[x]) } else { x }); !r }); Bool(r) }), ("all", 1, |a| { let f = arg(a, 1, Null); let g = truthy_fn(f); let mut r = true; each(a[0], |x, _| { r = truth(if g { back(f, &[x]) } else { x }); r }); Bool(r) }),
    ("unique", 1, |a| { let r = list_cap(4); each(a[0], |x, _| { let n = items_of(r); spend(1 + (n.len() as i64 >> 3)); if !n.iter().any(|&y| same(x, y)) { append(r, x) } true }); List(r) }), ("enumerate", 1, enumerate),
    ("zip", 2, |a| { let (x, y) = (items_of(items(a[0])), items_of(items(a[1]))); let r = list_cap(x.len()); for (&p, &q) in x.iter().zip(y.iter()) { append(r, list(&[p, q])) } List(r) }), ("reverse", 1, reverse), ("sort", 1, sort), ("desc", 1, |a| Desc(put(a[0]))),
    ("group", 2, |a| { let m = map_new(4); each(a[0], |x, _| { let k = real_key(back(a[1], &[x])); let l = match at(Map(m), k) { Null => { let l = list_cap(4); map_set(m, k, List(l)); l } v => lst(v) }; append(l, x); true }); Map(m) }),
    ("repeat", 2, |a| { let c = number(a[1]).max(0); let n = match a[0] { Text(_, n, _) => n as usize, List(l) => items_of(l).len(), _ => stop("expected text or list") }; spend((c as f64 * n as f64 / 8.0).min(1e18) as i64); let one = match a[0] { List(l) => items_of(l), _ => &[] }; if n == 0 { return if let List(_) = a[0] { list(&[]) } else { lit(b"") } } if let List(_) = a[0] { let r = list_cap(n * c as usize); for _ in 0..c { for &x in one.iter() { append(r, x) } } return List(r) } let l = list_cap(c as usize); for _ in 0..c { append(l, a[0]) } joined(l, lit(b"")) }),
    ("pad", 2, |a| padded(a, true, lit(b"0"))), ("padr", 2, |a| padded(a, false, lit(b" "))), ("copy", 1, |a| deep(a[0], 0)), ("days", 1, days),
    ("ymd", 1, |a| ymd3(a[0]).map_or(Null, |(y, m, d)| list(&[Num(y), Num(m), Num(d)]))), ("date", 1, |a| ymd3(a[0]).map_or(Null, |(y, m, d)| from_str(&format!("{y:04}-{m:02}-{d:02}")))),
    ("weekday", 1, |a| match a[0] { Num(n) => n, v => match days(&[v]) { Num(n) => n, _ => return Null } }.rem_euclid(7).pipe(|n| Num(if n == 0 { 7 } else { n }))), ("monthdays", 2, |a| { let (y, m) = (number(a[0]), number(a[1])); if !(1..=12).contains(&m) { stop("no such month") } Num(monthdays(y, m)) }), ("leap", 1, |a| Bool(leap(number(a[0])))),
    ("minutes", 1, |a| { let u = units(text(a[0])); let n = u.len(); if n < 4 || u[n - 3] != 58 || !u.iter().enumerate().all(|(i, &c)| i == n - 3 || is_d(c)) { return Null } let h = u[..n - 3].iter().fold(0i64, |a, &c| a.saturating_mul(10).saturating_add(c as i64 - 48)); whole(h.saturating_mul(60).saturating_add(digits(&u[n - 2..]))) }),
    ("clock", 1, |a| { let n = number(a[0]); let h = n.div_euclid(60); free(|| concat(concat(two(h), lit(b":")), two(n - 60 * h))) }),
];
trait Pipe: Sized { fn pipe<R>(self, f: impl FnOnce(Self) -> R) -> R { f(self) } }
impl Pipe for i64 {}
pub fn remove(a: &[V]) -> V { match a[0] { Map(m) => { let v = at(a[0], a[1]); if let Some(k) = key(a[1]) { map_del(m, k) } v } List(l) => take(l, spot(l, a[1])), _ => stop("expected list or map") } }

// ---- a whole program: its attempts, ordered once by how many of its own examples each gets right
pub type Main = fn(V) -> V;
pub struct Program { pub mains: &'static [Main], pub examples: &'static [(&'static str, &'static str)] }
/// One attempt with its own fuel, or why it stopped.
pub fn attempt(main: Main, input: V, fuel: i64) -> Result<V, Option<&'static str>> {
    unsafe { FUEL = fuel; DEPTH = 0 }
    std::panic::catch_unwind(|| answer(main(input))).map_err(|e| if let Some(u) = e.downcast_ref::<Unsupported>() { Some(u.0) } else { None })
}
fn canon(v: &[u8]) -> String { // equal answers as equal text: keys in one order
    fn go(v: V) -> String { match v { List(l) => format!("[{}]", items_of(l).iter().map(|&x| go(x)).collect::<Vec<_>>().join(",")), Map(m) => { let mut k: Vec<String> = ents(m).iter().filter(|e| !matches!(e.k, Unset)).map(|e| go(e.k) + ":" + &go(e.v)).collect(); k.sort(); format!("{{{}}}", k.join(",")) } _ => String::from_utf8(to_json(v)).unwrap() } }
    go(from_json(v))
}
impl Program {
    pub fn order(&self) -> Result<Vec<Main>, &'static str> {
        let mut t: Vec<(usize, usize)> = (0..self.mains.len()).map(|j| (0, j)).collect();
        if t.len() > 1 { for x in &mut t { for (given, want) in self.examples { unsafe { reset() } match attempt(self.mains[x.1], from_json(given.as_bytes()), 400_000) { Ok(v) => { let got = to_json(v); if canon(&got) == canon(want.as_bytes()) { x.0 += 1 } } Err(Some(u)) => return Err(u), _ => {} } } } }
        t.sort_by(|a, b| b.cmp(a)); Ok(t.into_iter().map(|x| self.mains[x.1]).collect())
    }
    /// The answer of the first attempt that does not stop. `input` was made from `raw`, and is made again if an attempt stops half way.
    #[inline]
    pub fn run(order: &[Main], input: V, raw: &[u8]) -> Result<V, Option<&'static str>> {
        match attempt(order[0], input, 3_000_000) { Err(None) => { for m in &order[1..] { match attempt(*m, from_json(raw), 3_000_000) { Err(None) => {} r => return r } } Err(None) } r => r }
    }
}
