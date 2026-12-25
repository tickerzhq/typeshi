Programs are Rust, edition 2021. Each one is a whole file that defines `fn solve(input: &Value) -> Value`, with `Value` from the crate `serde_json`: `use serde_json::{json, Value};`. The input is decoded JSON and all its numbers are whole. The answer is a `Value`. Records keep the order of their keys. It can define other functions and types and use the standard library and `serde_json`, and no other crate. No `main` function and no printing.

### podium
```
use serde_json::{json, Value};
use std::collections::HashMap;

fn solve(input: &Value) -> Value {
    let mut total: HashMap<String, i64> = HashMap::new();
    for row in input.as_array().unwrap() {
        *total.entry(row[0].as_str().unwrap().to_string()).or_insert(0) += row[1].as_i64().unwrap();
    }
    let mut rows: Vec<(String, i64)> = total.into_iter().filter(|r| r.1 > 0).collect();
    rows.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    json!(rows)
}
```

### gate
```
use serde_json::{json, Value};

fn solve(input: &Value) -> Value {
    let (mut open, mut inside, mut wasted, mut last) = (false, 0, 0, "");
    for v in input.as_array().unwrap() {
        let x = v.as_str().unwrap();
        if x == "coin" {
            if open {
                wasted += 1;
            }
            open = true;
        } else if x == "push" {
            if open {
                inside += 1;
            }
            open = false;
        } else if last == "kick" {
            return json!({"in": inside, "wasted": wasted, "broken": true});
        }
        last = x;
    }
    json!({"in": inside, "wasted": wasted, "broken": false})
}
```

### unpack
```
use serde_json::{json, Value};

fn solve(input: &Value) -> Value {
    let (mut digits, mut out) = (String::new(), String::new());
    for c in input.as_str().unwrap().chars() {
        if c.is_ascii_digit() {
            digits.push(c);
            continue;
        }
        let n: usize = if digits.is_empty() { 1 } else { digits.parse().unwrap() };
        out.push_str(&c.to_string().repeat(n));
        digits.clear();
    }
    if digits.is_empty() { json!(out) } else { Value::Null }
}
```
