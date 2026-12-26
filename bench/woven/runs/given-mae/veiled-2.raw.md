I read the notation as follows.

**Basic operations**
- `⢈` adds 1, `⡖` doubles, `⣵` negates and `⣧` squares.
- `⣎` reverses, `⡯` sorts and `⠳` drops the first item.

**Tests:** `⣏` is even, `⡍` is positive and `⣹` is greater than 5.
- A test on its own filters the list.
- A test with one part repeats that part until the test holds.
- A test with two parts is if/else.

**Combining**
- `⡦` joins the results of two parts.
- `⡸` groups a part so that more can follow it.
- `⣽` extends a part to more than one symbol.

**What each block does**
1. If even, square; otherwise add 1.
2. If positive, negate; otherwise add 1, then double.
3. Drop the first three items.
4. Add 1, square, add 1, square.
5. Sorted list joined with the negated list.
6. Positives joined with the reversed list minus its first item.
7. Add 1 until positive.
8. Sort, negate, drop two.
9. If greater than 5, multiply by 4; otherwise negate.
10. If even, add 1 then double; otherwise double then add 1.
11. (If positive, double; otherwise negate) joined with the sorted list.
12. Join (add 1) with (negate), then do the same again to the result.
13. If even, add 1 until greater than 5; otherwise negate.
14. (Add 3) joined with (add 1 until even).
15. If positive, then (if even, double; otherwise negate); otherwise square.
16. Keep evens, then join (multiply by 4) with the reversed list.

I checked these rules by hand against examples in each block. The least certain spelling is in 10 and 14, where both parts are longer than one symbol, because no example shows that case.

```json
["⣏⣧⢈","⡍⣽⢈⡍⣵⡖","⠳⠳⠳","⢈⣧⢈⣧","⡦⡯⣵","⡦⣽⣎⡦⡍⠳","⡍⢈","⡯⣵⠳⠳","⣹⡖⣽⣹⡖⣵","⣏⣽⡖⣏⢈⣽⣏⡖⢈","⡦⡍⣽⡦⡖⣽⡦⣵⡯","⡸⡦⣽⡸⢈⣽⡸⣵⡦⢈⣵","⣏⣹⣽⣏⢈⣵","⡦⣽⣏⡦⢈⣽⡦⢈⣽⡦⢈⢈","⡍⣏⣽⡍⡖⣽⡍⣵⣧","⡸⣏⡦⡖⣽⡦⡖⣎"]
```