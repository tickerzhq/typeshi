Programs are Python 3. Each one defines `def solve(input):`, which gets the input as decoded JSON (dict, list, str, int, True, False, None) and returns the answer in the same kinds of values. It can define other functions and import anything from the standard library. No printing.

### podium
```
def solve(input):
    total = {}
    for name, points in input:
        total[name] = total.get(name, 0) + points
    rows = [[n, t] for n, t in total.items() if t > 0]
    return sorted(rows, key=lambda r: (-r[1], r[0]))
```

### gate
```
def solve(input):
    is_open, inside, wasted, last = False, 0, 0, ""
    for x in input:
        if x == "coin":
            if is_open:
                wasted += 1
            is_open = True
        elif x == "push":
            if is_open:
                inside += 1
            is_open = False
        elif last == "kick":
            return {"in": inside, "wasted": wasted, "broken": True}
        last = x
    return {"in": inside, "wasted": wasted, "broken": False}
```

### unpack
```
def solve(input):
    digits, out = "", ""
    for c in input:
        if "0" <= c <= "9":
            digits += c
            continue
        out += c * (int(digits) if digits else 1)
        digits = ""
    return None if digits else out
```
