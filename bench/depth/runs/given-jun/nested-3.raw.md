The notation is a tree of nodes. A node is written `head⣐arg1⡶arg2`. Steps inside an argument are separated by that same node's `⣐` (first argument) or `⡶` (second argument). In a nested node, every separator is prefixed by its parent position: `⣐` if it sits in the first argument, `⡶` if in the second. Steps written side by side at top level run left to right.

**Basic operations**

| Symbol | Effect on each element / the list |
|---|---|
| ⣄ | +1 |
| ⡷ | ×2 |
| ⣗ | negate |
| ⡯ | square |
| ⣫ | reverse |
| ⢬ | sort ascending |
| ⠌ | drop the first element |
| ⣾ | identity |

**Filters**

| Symbol | Keeps |
|---|---|
| ⠖ | even numbers |
| ⢄ | numbers > 0 |
| ⢿ | numbers > 5 |

**Nodes**

| Form | Meaning |
|---|---|
| `filter⣐A⡶B` | for each element, A if it passes the filter, otherwise B |
| `filter⣐A` | apply A repeatedly until the element passes the filter |
| `⣛…⣛⣐A` | apply A once per ⣛ |
| `⣾⣐A⡶B` | A(list) followed by B(list) |

**Answers**

1. Even → square, odd → +1: `⠖⣐⡯⡶⣄`
2. Positive → negate, otherwise +1 then ×2: `⢄⣐⣗⡶⣄⡶⡷`
3. Drop the first three elements: `⣛⣛⣛⣐⠌`
4. Each element becomes ((x+1)²+1)², i.e. +1, square, +1, square: `⣄⡯⣄⡯`
5. Sorted list, then negated list: `⣾⣐⢬⡶⣗`
6. Positive elements, then the reversed list minus its first element: `⣾⣐⢄⡶⣫⡶⠌`
7. Add 1 until the element is positive: `⢄⣐⣄`
8. Sort, negate, drop two: `⢬⣗⣛⣛⣐⠌`
9. Above 5 → ×4, otherwise negate: `⢿⣐⡷⣐⡷⡶⣗`
10. Even → (x+1)×2, odd → 2x+1: `⠖⣐⣄⣐⡷⡶⡷⡶⣄`
11. (positive → ×2, otherwise negate), then the sorted list: `⣾⣐⢄⣐⣐⡷⣐⡶⣗⡶⢬`
12. Output is [x+2] ++ [1−x] ++ [−x−1] ++ [x]. Let S be "(+1, negate) followed by the list". The program is (S, negate, +1) followed by S. My guess is that `⣾⣐A` with no second argument behaves like A here.
13. Even → add 1 until above 5, odd → negate: `⠖⣐⢿⣐⣐⣄⡶⣗`
14. +3, then (even → unchanged, odd → +1): `⣾⣐⣄⣐⣄⣐⣄⡶⠖⡶⣐⣾⡶⡶⣄`
15. Positive → (even → ×2, odd → negate), otherwise square: `⢄⣐⠖⣐⣐⡷⣐⡶⣗⡶⡯`
16. Keep evens, then evens ×4 followed by reversed evens: `⠖⣾⣐⡷⣐⡷⡶⣫`

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⡶⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣾⣐⢄⡶⣫⡶⠌","⢄⣐⣄","⢬⣗⣛⣛⣐⠌","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⡶⣄","⣾⣐⢄⣐⣐⡷⣐⡶⣗⡶⢬","⣾⣐⣾⣐⣐⣄⣐⣐⣗⣐⡶⣾⣐⣗⣐⣄⡶⣾⡶⣐⣄⡶⣐⣗⡶⡶⣾","⠖⣐⢿⣐⣐⣄⡶⣗","⣾⣐⣄⣐⣄⣐⣄⡶⠖⡶⣐⣾⡶⡶⣄","⢄⣐⠖⣐⣐⡷⣐⡶⣗⡶⡯","⠖⣾⣐⡷⣐⡷⡶⣫"]
```