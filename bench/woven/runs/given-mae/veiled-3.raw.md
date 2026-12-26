I worked the notation out by hand from the examples; nothing was run to check it.

**Basic symbols**
- `⢈` adds 1, `⡖` doubles, `⣵` negates and `⣧` squares.
- `⣎` reverses, `⡯` sorts ascending and `⠳` drops the first element.

**Tests:** `⣏` is even, `⡍` is above 0 and `⣹` is above 5.
- Alone, a test filters the list.
- With one argument, it repeats that argument on each element until the test holds.
- With two arguments, it is if/else on each element.

**Combining**
- `⡦AB` joins the results of A and B.
- `⡸AB` does A, then B.
- Longer arguments are written as columns, repeating the head symbol on each row. `⣽` fills the blanks in the shorter column, at the top.

**Programs**
1. Even: square; odd: add 1.
2. Positive: negate; otherwise add 1, then double.
3. Drop the first three.
4. Add 1, square, add 1, square.
5. Sorted list, then the negated list.
6. Positives, then the reversed list without its first element.
7. Add 1 until positive.
8. Sort, drop two, negate.
9. Above 5: multiply by 4; otherwise negate.
10. Even: add 1, then double; odd: double, then add 1.
11. Positive doubled and the rest negated, then the sorted list.
12. Join "add 1" and "negate", then do the same again to the result.
13. Even: add 1 until above 5; odd: negate.
14. Add 3, then a copy with 1 added until even.
15. Positive: double if even, negate if odd; otherwise square.
16. Evens multiplied by 4, then the evens reversed.

Programs 10 and 12 are the least certain. They use two columns of equal length, which none of the examples show.

```json
[
  "⣏⣧⢈",
  "⡍⣽⢈⡍⣵⡖",
  "⠳⠳⠳",
  "⢈⣧⢈⣧",
  "⡦⡯⣵",
  "⡦⣽⣎⡦⡍⠳",
  "⡍⢈",
  "⡯⠳⠳⣵",
  "⣹⡖⣽⣹⡖⣵",
  "⣏⢈⡖⣏⡖⢈",
  "⡦⡍⣽⡦⡖⣽⡦⣵⡯",
  "⡸⡦⡦⡸⢈⢈⡸⣵⣵",
  "⣏⣹⣽⣏⢈⣵",
  "⡦⢈⣽⡦⢈⣏⡦⢈⢈",
  "⡍⣏⣽⡍⡖⣽⡍⣵⣧",
  "⡦⡸⣽⡦⣏⣽⡦⡖⣎⡦⡖⣏"
]
```