Programs are Go. Each one is a whole file of `package main` with its imports, and defines `func solve(input any) any`, which gets the input as encoding/json decodes it (map[string]any, []any, string, float64, bool, nil) and returns the answer as any value encoding/json can encode. An empty list must be a slice that is not nil, because a nil slice is written as null. It can define other functions and types and import anything from the standard library. No `main` function and no printing.

### podium
```
package main

import "sort"

func solve(input any) any {
	total := map[string]int{}
	for _, r := range input.([]any) {
		row := r.([]any)
		total[row[0].(string)] += int(row[1].(float64))
	}
	names := []string{}
	for n, t := range total {
		if t > 0 {
			names = append(names, n)
		}
	}
	sort.Slice(names, func(i, j int) bool {
		a, b := names[i], names[j]
		if total[a] != total[b] {
			return total[a] > total[b]
		}
		return a < b
	})
	out := []any{}
	for _, n := range names {
		out = append(out, []any{n, total[n]})
	}
	return out
}
```

### gate
```
package main

func solve(input any) any {
	open, inside, wasted, last := false, 0, 0, ""
	for _, v := range input.([]any) {
		x := v.(string)
		if x == "coin" {
			if open {
				wasted++
			}
			open = true
		} else if x == "push" {
			if open {
				inside++
			}
			open = false
		} else if last == "kick" {
			return map[string]any{"in": inside, "wasted": wasted, "broken": true}
		}
		last = x
	}
	return map[string]any{"in": inside, "wasted": wasted, "broken": false}
}
```

### unpack
```
package main

import (
	"strconv"
	"strings"
)

func solve(input any) any {
	digits, out := "", ""
	for _, c := range input.(string) {
		if c >= '0' && c <= '9' {
			digits += string(c)
			continue
		}
		n := 1
		if digits != "" {
			n, _ = strconv.Atoi(digits)
		}
		out += strings.Repeat(string(c), n)
		digits = ""
	}
	if digits != "" {
		return nil
	}
	return out
}
```
