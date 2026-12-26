The nesting rule is a guess, so answers 11, 13, 14 and 15 are the least certain. Only one example nests a construct inside a branch, and I couldn't fully parse it. I assumed that `X⣐A⡶B` reads its branches greedily, like a recursive-descent parser. I also kept any single-branch construct as the last item of its branch.

**Single symbols**

| Symbol | Meaning |
|---|---|
| ⣄ | add 1 |
| ⡷ | double |
| ⣗ | negate |
| ⡯ | square |
| ⣫ | reverse |
| ⢬ | sort |
| ⠌ | drop the first element |
| ⠖ | keep evens |
| ⢄ | keep values greater than 0 |
| ⢿ | keep values greater than 5 |
| ⣾ | identity (when used inside a branch) |

Symbols written next to each other run left to right.

**Combining forms**

- **If/else:** `P⣐A⡶B` maps each element: if P holds, apply A; otherwise apply B.
- **Until:** `P⣐F` applies F to each element until P holds.
- **Repeat:** `⣛…⣛⣐F` applies F once per ⣛.
- **Concatenate:** `⣾⣐A⡶B` gives A(list) followed by B(list).
- **Sequence inside a branch:** steps are joined with ⣐, as in `⣄⣐⡷`.

**Solutions**

1. Even: square; odd: add 1.
2. Positive: negate; otherwise (x+1)×2.
3. Drop the first three elements.
4. ((x+1)²+1)².
5. Sorted list, then the negated list.
6. Positives, then the reversed list without its first element.
7. Add 1 until positive.
8. Sort, negate, drop two.
9. Greater than 5: ×4; otherwise negate.
10. Even: (x+1)×2; odd: 2x+1.
11. Positive: double, otherwise negate; then the sorted list.
12. Twice: [list+1, then −list]. This gives x+2, 1−x, −x−1, x.
13. Even values rise to 6 if below it; odd values are negated. A cond cannot hold an until in its then-branch, so I add 1 first to swap parity. Then I branch on even/odd, undo the shift, and put the until last.
14. x+3, then (even: keep, odd: +1).
15. Positive: (even: double, odd: negate); otherwise square.
16. Keep evens; then the evens ×4, then the evens reversed.

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⣐⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣾⣐⢄⡶⣫⣐⠌","⢄⣐⣄","⢬⣗⠌⠌","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⣐⣄","⣾⣐⢄⣐⡷⡶⣗⡶⢬","⣛⣛⣐⣾⣐⣄⡶⣗","⣄⠖⣐⣗⣐⣄⡶⣗⣐⣄⣐⣗⣐⢿⣐⣄","⣾⣐⣄⣐⣄⣐⣄⡶⠖⣐⣾⡶⣄","⢄⣐⠖⣐⡷⡶⣗⡶⡯","⠖⣾⣐⡷⣐⡷⡶⣫"]
```