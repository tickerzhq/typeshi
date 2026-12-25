Decoded symbols:

- **Element-wise operations:** ⣵ adds 1, ⢦ doubles, ⡊ negates and ⣣ squares.
- **List operations:** ⢗ reverses, ⣑ sorts and ⡎ drops the first item.
- **Filters:** ⠪ keeps evens, ⠾ keeps positives and ⠍ keeps values above 5. Inside ⠕ and ⡵ the same three symbols act as tests.
- **Reading order:** programs run left to right.

Inferred combinator forms:

- **⠕ (if/else):** `⠕⡍⡍C⡍ T… E⡍` means "if C then T… else E", where the last item is the else branch. `⠕⡍C E` keeps an item when C holds and applies E otherwise.
- **⣖ (concatenate):** `⣖⡍ A… B` joins A applied to the list with B applied to the list. The last item is B.
- **⡵ (repeat):** `⡵⡍C F` repeats F until C holds.

The ⡍ grouping rule is my best guess from the examples. Programs that nest one combinator inside another (11, 13, 14, 15) depend most on it.

How each target was built:

1. Evens are squared and odds get +1.
2. Positives are negated and the rest become 2x+2. Here the else branch has to be one symbol, so I turn x into 1−x, choose the branch, then add 1 and negate.
3. Drop the first three items.
4. ((x+1)²+1)².
5. The sorted list followed by the negated list.
6. Positives followed by the reversed list without its last item. This is built on the reversed list.
7. Add 1 until the value is positive.
8. Sort, drop two, negate.
9. Values above 5 are multiplied by 4 and the rest are negated.
10. Evens become (x+1)·2 and odds become 2x+1. This is done as +1, then a choice between ⢦ and a "subtract one" sequence.
11. The mapped list (positives doubled, others negated) followed by the sorted list.
12. Apply "join (+1 of list) with (negated list)" twice.
13. Evens are raised to at least 6 and odds are negated.
14. The list +3, followed by the list with odds increased by 1.
15. Values ≤0 are squared, positive evens doubled and positive odds negated.
16. Keep evens, then join (evens ×4) with (evens reversed).

```json
["⠕⡍⡍⠪⡍⣣⣵⡍","⡊⣵⠕⡍⡍⠾⡍⢦⡊⣵⣵⣵⣵⣵⡊⡊⡍⣵⡊","⡎⡎⡎","⣵⣣⣵⣣","⣖⡍⣑⡊","⢗⣖⡍⡍⠾⡍⢗⡎⡍","⡵⡍⠾⣵","⣑⡎⡎⡊","⠕⡍⡍⠍⡍⢦⢦⡊⡍","⣵⠕⡍⡍⠪⡍⢦⡊⣵⡊⢦⡍","⣖⡍⠕⡍⡍⠾⡍⢦⡊⡍⣑","⣖⡍⣵⡊⡍⣖⡍⣵⡊","⠕⡍⡍⠪⡍⡵⡍⠍⣵⡍⡊⡍","⣖⡍⣵⣵⣵⠕⡍⠪⣵","⠕⡍⡍⠾⡍⠕⡍⡍⠪⡍⢦⡊⡍⣣⡍","⠪⣖⡍⢦⢦⢗"]
```