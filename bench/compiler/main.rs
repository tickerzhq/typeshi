// Runs one compiled program on many inputs: main <inputs.json> <repeats>, writes out.json. Making the inputs is not timed, as in bench/loop/langs.
#![allow(warnings)]
#[path = "rt.rs"] mod rt;
#[path = "prog.rs"] mod prog;
fn main() { std::thread::Builder::new().stack_size(1 << 30).spawn(go).unwrap().join().unwrap() }
fn split(s: &[u8]) -> Vec<&[u8]> { // the items of a JSON list, as they are written
    let (mut out, mut d, mut q, mut from, mut i) = (vec![], 0, false, 1, 0);
    while i < s.len() { match s[i] { b'\\' if q => i += 1, b'"' => q = !q, b'[' | b'{' if !q => d += 1, b']' | b'}' if !q => { d -= 1; if d == 0 && i > from { out.push(&s[from..i]) } } b',' if !q && d == 1 => { out.push(&s[from..i]); from = i + 1 } _ => {} } i += 1 } out
}
fn go() {
    let a: Vec<String> = std::env::args().collect(); let file = std::fs::read(&a[1]).unwrap(); let raw = split(&file); let reps: usize = a[2].parse().unwrap(); let mut out = String::new();
    let bad = |why: &str| std::fs::write("out.json", format!("{{\"unsupported\":\"{why}\"}}")).unwrap();
    let order = match prog::PROGRAM.order() { Ok(o) => o, Err(u) => return bad(u) };
    for r in &raw { unsafe { rt::reset() } if !out.is_empty() { out.push(',') } match rt::Program::run(&order, rt::from_json(r), r) { Ok(v) => { out += "{\"ok\":"; out += std::str::from_utf8(&rt::to_json(v)).unwrap(); out.push('}') } Err(None) => out += "{\"err\":\"stopped\"}", Err(Some(u)) => return bad(u) } }
    let mut ns = 0;
    for _ in 0..reps { unsafe { rt::reset() } let xs: Vec<rt::V> = raw.iter().map(|r| rt::from_json(r)).collect(); let t = std::time::Instant::now(); for (x, r) in xs.iter().zip(&raw) { let _ = std::hint::black_box(rt::Program::run(&order, *x, r)); } ns += t.elapsed().as_nanos() }
    std::fs::write("out.json", format!("{{\"ns\":{ns},\"rows\":[{out}]}}")).unwrap();
}
