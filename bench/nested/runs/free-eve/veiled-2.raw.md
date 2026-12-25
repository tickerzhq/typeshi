Each program is read left to right, one symbol at a time.

**Symbols decoded from the examples:**

| Symbol | Meaning |
|---|---|
| ⢁ | add 1 to each element |
| ⢼ | double each element |
| ⡧ | halve each element, rounding down |
| ⢛ | reverse the list |
| ⠎ | sort ascending |
| ⣉ | drop the first element |
| ⡔ | remove duplicates, keeping the first of each |
| ⡅ | append the list to itself |
| ⢜ | running (prefix) sums |
| ⠩ | replace the list with `[sum]` |
| ⡣ | rotate left by 1 |
| ⡉ P ⡫ | run P on each element as a one-item list and join the results |
| ⣳ P ⠊ | run P as many times as the list is long at the start |
| ⠅ A ⠕ B ⢾ | if the first element is odd do A, else B |
| ⠁ A ⠕ B ⢾ | if the first element is greater than the last do A, else B |

**Solutions:**

1. Keep only the odd elements: odd items stay, even items lose their only element.
2. Keep only the even elements, then halve each.
3. Repeat (list length) times: if the first element is odd, add 1 to all; otherwise halve all.
4. Repeat (list length) times: if first > last, reverse; otherwise add 1 to all.
5. If the first element is odd, add the list length to every element; otherwise reverse.
6. If first > last, multiply every element by 2^(length); otherwise sort.
7. If the first element is odd: reverse if first > last, else drop the first element. If it is even: sum the list.
8. Repeat (list length) times, per element: odd x becomes 2x+1, even x is halved.
9. Repeat (list length) times: rotate left, then add 1 to all if the new first element is odd.
10. Per element: odd x becomes `[x, 2x]`, even x becomes `x+1`.
11. If first > last, apply running sums (list length) times; otherwise repeat each element twice.
12. Keep each element that is no larger than every earlier kept one. Repeat (list length) times: if first > last, drop the first; otherwise rotate left.
13. Sort, turn each x into `[x, 2x]`, then remove duplicates.
14. Add the list length to every element, take running sums, then reverse.
15. Sort descending, remove duplicates, then multiply by 2^(new length).
16. Take running sums, add 1, turn each x into `[x, 2x]`, then rotate left by 1.

```json
["⡉⠅⠕⣉⢾⡫","⡉⠅⣉⠕⢾⡫⡧","⣳⠅⢁⠕⡧⢾⠊","⣳⠁⢛⠕⢁⢾⠊","⠅⣳⢁⠊⠕⢛⢾","⠁⣳⢼⠊⠕⠎⢾","⠅⠁⢛⠕⣉⢾⠕⠩⢾","⣳⡉⠅⢼⢁⠕⡧⢾⡫⠊","⣳⡣⠅⢁⠕⢾⠊","⡉⠅⡅⢜⠕⢁⢾⡫","⠁⣳⢜⠊⠕⡉⡅⡫⢾","⣳⠁⣉⠕⡣⢾⠊","⠎⡉⡅⢜⡫⡔","⣳⢁⠊⢜⢛","⠎⢛⡔⣳⢼⠊","⢜⢁⡉⡅⢜⡫⡣"]
```