I read the notation as follows.

**Symbols**
- `⢈` adds 1, `⡖` doubles, `⣵` negates and `⣧` squares.
- `⣎` reverses, `⡯` sorts and `⠳` drops the first item.
- `⣏` (even), `⡍` (positive) and `⣹` (greater than 5) are tests. Alone they filter. With one part they repeat that part until the test holds. With two parts they act as if/else.
- `⡦` joins the results of two parts, and `⡸` runs one part and then the other.

**Longer parts:** the head symbol is repeated before each step. `⣽` pads the shorter part at the front.

**What each block does**
1. Even: square. Otherwise: add 1.
2. Positive: negate. Otherwise: add 1, then double.
3. Drop the first three items.
4. Add 1 and square, twice.
5. The sorted list, then the negated list.
6. The positives, then the reversed list without its first item.
7. Add 1 until positive.
8. Sort, drop two, negate.
9. Greater than 5: multiply by 4. Otherwise: negate.
10. Even: add 1, then double. Odd: double, then add 1.
11. Positives doubled and the rest negated, then the sorted list.
12. Join "add 1" and "negate", applied twice.
13. Even: add 1 until greater than 5. Odd: negate.
14. Add 3, then join with "add 1 until even".
15. Positive: double if even, negate if odd. Otherwise: square.
16. Keep the evens, then join them times 4 with them reversed. The second branch has an extra even filter that changes nothing and avoids nested padding.

No example shows two longer parts side by side without padding, so 10, 12, 14 and 16 rely on my extending the pattern.

```json
["⣏⣧⢈","⡍⣽⢈⡍⣵⡖","⠳⠳⠳","⢈⣧⢈⣧","⡦⡯⣵","⡦⣽⣎⡦⡍⠳","⡍⢈","⡯⠳⠳⣵","⣹⡖⣽⣹⡖⣵","⣏⢈⡖⣏⡖⢈","⡦⡍⣽⡦⡖⣽⡦⣵⡯","⡸⡦⡦⡸⢈⢈⡸⣵⣵","⣏⣹⣽⣏⢈⣵","⡦⢈⣽⡦⢈⣏⡦⢈⢈","⡍⣏⣽⡍⡖⣽⡍⣵⣧","⡸⣽⡦⡸⣽⡖⡸⣽⣎⡸⣽⡦⡸⣽⡖⡸⣏⣏"]
```