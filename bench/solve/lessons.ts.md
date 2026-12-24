### podium
```
function solve(input: any): any {
  const total: Record<string, number> = {};
  for (const [name, points] of input) total[name] = (total[name] ?? 0) + points;
  return Object.entries(total)
    .filter(([, t]) => t > 0)
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}
```

### gate
```
function solve(input: any): any {
  let open = false, inside = 0, wasted = 0, last = "";
  for (const x of input) {
    if (x === "coin") {
      if (open) wasted++;
      open = true;
    } else if (x === "push") {
      if (open) inside++;
      open = false;
    } else if (last === "kick") return { in: inside, wasted, broken: true };
    last = x;
  }
  return { in: inside, wasted, broken: false };
}
```

### unpack
```
function solve(input: any): any {
  let digits = "", out = "";
  for (const c of input) {
    if (c >= "0" && c <= "9") { digits += c; continue; }
    out += c.repeat(digits === "" ? 1 : Number(digits));
    digits = "";
  }
  return digits === "" ? out : null;
}
```
