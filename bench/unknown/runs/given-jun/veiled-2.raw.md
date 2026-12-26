Each primitive was inferred from the examples. Answers (11), (14) and (15) put a conditional inside another conditional. They assume each `⡶` attaches to the nearest open `⣐` that can take a second branch. Composition and repeat do not take one, and no example confirms this rule.

**Primitives**

| Symbol | Meaning |
|---|---|
| ⣄ | +1 to each element |
| ⡷ | ×2 |
| ⣗ | negate |
| ⡯ | square |
| ⣫ | reverse |
| ⢬ | sort |
| ⠌ | drop the first element |
| ⠖ | keep evens (or test "even") |
| ⢄ | keep positives (or test "positive") |
| ⢿ | keep values greater than 5 (or test "greater than 5") |
| ⣾ | identity |

Symbols written one after another are separate stages, applied left to right.

**Combinators**

| Form | Meaning |
|---|---|
| `P⣐A⡶B` | apply A to each element where P holds, otherwise B |
| `P⣐A` | keep applying A until P holds |
| `F⣐G` | do F, then G |
| `⣛…⣛⣐F` | repeat F once per ⣛ |
| `⣾⣐A⡶B` | the list A(x) followed by the list B(x) |

**Solutions**
1. If even then square, else +1.
2. If positive then negate, else +1 then ×2.
3. Drop 3 elements.
4. Compute ((x+1)²+1)²: +1, square, +1, square.
5. Sorted list followed by the negated list.
6. Positives followed by the reversed list with its first element dropped.
7. Keep adding 1 until the value is positive.
8. Negate, sort, reverse, drop 2.
9. If greater than 5 then ×4, else negate.
10. If even then (x+1)×2, else 2x+1.
11. A conditional map (if positive then ×2, else negate) followed by the sorted list.
12. Two concatenation stages give [x+2, 1−x, −x−1, x].
13. First +1 so the "even" test picks out the originally odd values. Those become their negation. The other values are shifted back to the original and raised to at least 6 when ≤ 5.
14. The list +3 followed by (odd values +1).
15. If positive then (even: ×2, odd: negate), else square.
16. Keep evens, then the list ×4 followed by the reversed list.

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⣐⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣾⣐⢄⡶⣫⣐⠌","⢄⣐⣄","⣗⢬⣫⣛⣛⣐⠌","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⣐⣄","⣾⣐⢄⣐⡷⡶⣗⡶⢬","⣾⣐⣄⣐⣗⡶⣾⣾⣐⣗⣐⣄⡶⣾","⣄⠖⣐⣗⣐⣄⡶⣗⣐⣄⣐⣗⣐⢿⣐⣄","⣾⣐⣄⣐⣄⣐⣄⡶⠖⣐⣾⡶⣄","⢄⣐⠖⣐⡷⡶⣗⡶⡯","⠖⣾⣐⡷⣐⡷⡶⣫"]
```