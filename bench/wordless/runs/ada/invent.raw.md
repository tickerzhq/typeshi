```js
function run(program, list) {
  const ops = {
    "+": l => l.map(x => x + 1),
    "-": l => l.map(x => x - 1),
    "*": l => l.map(x => x * 2),
    "~": l => l.map(x => 0 - x),
    "^": l => l.map(x => x * x),
    ">": l => l.filter(x => x > 0),
    "<": l => l.filter(x => x < 0),
    "%": l => l.filter(x => x % 2 === 0),
    "/": l => l.slice().sort((a, b) => a - b),
    "⇄": l => l.slice().reverse(),
    "!": l => l.slice(1),
    "∑": l => [l.reduce((a, b) => a + b, 0)],
    "#": l => [l.length]
  };
  let cur = list.slice();
  for (const c of program) {
    if (!Object.prototype.hasOwnProperty.call(ops, c)) {
      throw new Error("Unknown symbol: " + c);
    }
    cur = ops[c](cur);
  }
  return cur;
}
```

```json
["+", "*", "~", ">", "%", "/", "∑", "+^", "*+", "/⇄", "⇄~", ">#", "!∑", "/!", "%∑"]
```