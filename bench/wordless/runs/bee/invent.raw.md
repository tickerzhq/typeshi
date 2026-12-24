```js
function run(program, list) {
  let a = list.slice();
  for (const c of program) {
    switch (c) {
      case '+': a = a.map(x => x + 1); break;
      case '×': a = a.map(x => x * 2); break;
      case '±': a = a.map(x => 0 - x); break;
      case '^': a = a.map(x => x * x); break;
      case '>': a = a.filter(x => x > 0); break;
      case '%': a = a.filter(x => x % 2 === 0); break;
      case '↗': a = a.slice().sort((x, y) => x - y); break;
      case '⇄': a = a.slice().reverse(); break;
      case '✂': a = a.slice(1); break;
      case '∑': a = [a.reduce((x, y) => x + y, 0)]; break;
      case '#': a = [a.length]; break;
      default: break;
    }
  }
  return a;
}
```

```json
["+", "×", "±", ">", "%", "↗", "∑", "+^", "×+", "↗⇄", "⇄±", ">#", "✂∑", "↗✂", "%∑"]
```