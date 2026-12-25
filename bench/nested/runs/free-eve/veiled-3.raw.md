The 16 programs are in the JSON block at the end. I could not run anything, so each was checked by hand against the examples.

**Single symbols**
- ⢁ adds 1 to each element.
- ⢼ doubles each element.
- ⡧ halves each element, rounding down.
- ⢛ reverses the list.
- ⠎ sorts ascending.
- ⣉ drops the first element.
- ⡔ removes duplicates, keeping first occurrences.
- ⡅ appends a copy of the list to itself.
- ⢜ gives running (prefix) sums.
- ⠩ gives the sum as a one-element list.
- ⡣ rotates left by one.

**Grouping forms**
- ⡉ F ⡫ applies F to each element as `[x]` and joins the results.
- ⣳ F ⠊ applies F as many times as the list is long. I assumed the length is taken when ⣳ is reached; only program 15 depends on this.
- `P A ⠕ B ⢾` means "if P then A else B", and either branch may be empty.
- ⠅ tests whether the first element is odd.
- ⠁ tests whether the first element is greater than the last.
- Programs run left to right.

**How each program works**
1. Keep the odd elements.
2. Keep the even elements, then halve.
3. Repeat len times: if the first element is odd add 1, else halve.
4. Repeat len times: if first > last reverse, else add 1.
5. If the first element is odd add 1 len times, else reverse.
6. If first > last double len times, else sort.
7. If the first element is odd: reverse when first > last, otherwise drop the first element. If it is even: sum.
8. Repeat len times on each element: if odd compute 2x+1, else halve.
9. Repeat len times: rotate, then add 1 if the first element is odd.
10. Odd x becomes [x, 2x]; even x becomes [x+1].
11. If first > last apply running sums len times, else duplicate each element.
12. Repeat len times: if first > last drop the first element, else rotate.
13. Sort, turn each x into [x, 2x], remove duplicates.
14. Add len to each element, take running sums, reverse.
15. Remove duplicates, sort descending, double len times.
16. Running sums, add 1, turn each x into [x, 2x], rotate.

```json
["⡉⠅⠕⣉⢾⡫","⡉⠅⣉⠕⢾⡫⡧","⣳⠅⢁⠕⡧⢾⠊","⣳⠁⢛⠕⢁⢾⠊","⠅⣳⢁⠊⠕⢛⢾","⠁⣳⢼⠊⠕⠎⢾","⠅⠁⢛⠕⣉⢾⠕⠩⢾","⣳⡉⠅⢼⢁⠕⡧⢾⡫⠊","⣳⡣⠅⢁⠕⢾⠊","⡉⠅⡅⢜⠕⢁⢾⡫","⠁⣳⢜⠊⠕⡉⡅⡫⢾","⣳⠁⣉⠕⡣⢾⠊","⠎⡉⡅⢜⡫⡔","⣳⢁⠊⢜⢛","⡔⠎⢛⣳⢼⠊","⢜⢁⡉⡅⢜⡫⡣"]
```