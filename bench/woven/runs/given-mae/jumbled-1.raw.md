These are best guesses. I'm fairly confident in the one-symbol meanings and simple chains (rightmost symbol acts first). I couldn't fully work out how nested parts are ordered, so I modelled the nested answers (2, 6, 9–16) on the closest example programs, and they are less certain.

**What each symbol seems to do**
- `⢈` adds 1, `⡖` doubles, `⣵` negates and `⣧` squares.
- `⣎` reverses, `⡯` sorts and `⠳` drops the first item.
- `⣏` (even), `⡍` (positive) and `⣹` (greater than 5) are tests. Alone they filter, after one function they mean "repeat until", and with two functions they mean "if/else".
- `⡦` joins two results, and `⣽` leaves the list unchanged or acts as padding.

**What each block does**
1. Even: square. Odd: add 1.
2. Positive: negate. Otherwise: add 1, then double.
3. Drop the first three items.
4. Add 1, square, add 1, square.
5. Sorted list, then negated list.
6. Positives, then the reversed list without its first item.
7. Add 1 until positive.
8. Sort, drop two, negate.
9. Greater than 5: multiply by 4. Otherwise: negate.
10. Even: add 1, then double. Odd: double, then add 1.
11. Double positives and negate the rest, then append the sorted list.
12. x+2, then 1−x, then the original list.
13. Even: add 1 until greater than 5. Odd: negate.
14. x+3, then each item raised to the next even number if odd.
15. Positive even: double. Positive odd: negate. Otherwise: square.
16. Keep evens, then those times 4, followed by those reversed.

```json
["⣧⣏⢈","⣵⡖⡍⡍⢈⣽","⠳⠳⠳","⣧⢈⣧⢈","⡯⡦⣵","⡍⠳⣽⡦⣎⡦","⢈⡍","⣵⠳⠳⡯","⡖⣵⣹⣹⣽⡖","⡖⢈⣏⣏⡖⢈","⡦⡖⡯⣵⡦⡦⡍⣽⣽","⣽⣵⡦⢈⣽⡦⣽⡦⡦⣽⡦⢈","⢈⣵⣏⣏⣽⣹","⡦⢈⢈⢈⡦⡦⢈⣏⣽","⡍⡖⣧⣵⡍⡍⣏⣽⣽","⡖⣎⡖⡦⣽⡦⣏"]
```