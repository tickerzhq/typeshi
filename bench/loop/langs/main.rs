mod prog { include!("prog.rs"); pub fn go(x: &Value) -> Value { solve(x) } }
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let raw: Vec<serde_json::Value> = serde_json::from_str(&std::fs::read_to_string(&a[1]).unwrap()).unwrap();
    std::panic::set_hook(Box::new(|_| {}));
    let rows: Vec<serde_json::Value> = raw.iter().map(|x| match std::panic::catch_unwind(|| prog::go(x)) {
        Ok(v) => serde_json::json!({ "ok": v }),
        Err(e) => serde_json::json!({ "err": e.downcast_ref::<String>().cloned().or(e.downcast_ref::<&str>().map(|s| s.to_string())).unwrap_or("panic".into()) }),
    }).collect();
    let mut ns: u64 = 0;
    for _ in 0..a[2].parse::<usize>().unwrap() {
        let xs = raw.clone();
        let t = std::time::Instant::now();
        for x in &xs { std::hint::black_box(prog::go(x)); }
        ns += t.elapsed().as_nanos() as u64;
    }
    std::fs::write("out.json", serde_json::json!({ "ns": ns, "rows": rows }).to_string()).unwrap();
}
