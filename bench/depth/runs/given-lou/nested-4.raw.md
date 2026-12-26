I could not fully pin down how ⡍ groups arguments, so the multi-part answers copy the layout of the closest examples. Answers 11 and 15 nest one choice inside another in ways no example shows exactly, so those two are the least certain.

**Single symbols, applied left to right:**
- ⣵ adds 1.
- ⢦ doubles.
- ⡊ negates.
- ⣣ squares.
- ⢗ reverses the list.
- ⣑ sorts it.
- ⡎ drops the first element.
- ⠪ keeps even numbers.
- ⠾ keeps numbers above 0.
- ⠍ keeps numbers above 5.

**Parts that take two arguments, A then B:**
- ⣖ joins the result of A with the result of B.
- ⠕ works on each element. If A keeps it, A's result is used. Otherwise B is applied.
- ⡵ works on each element and repeats B until A would keep it.
- When both arguments are single symbols, the form is head, ⡍, A, B, for example ⣖⡍⣑⡊ or ⡵⡍⠾⣵.
- When an argument is several symbols, more ⡍ marks are added, as in the examples.

**How each list is read:**
1. Even numbers are squared and odd numbers get +1.
2. Positive numbers are negated, and the rest become 2x+2.
3. The first three elements are dropped.
4. The output is ((x+1)²+1)².
5. The sorted list is followed by the negated list.
6. The positive elements are followed by the reversed list without its first element.
7. Values of 0 or below are raised by 1 until positive, so they become 1.
8. The list is sorted, the first two are dropped, and the rest are negated.
9. Numbers above 5 are multiplied by 4, and the rest are negated.
10. Even numbers become (x+1)·2 and odd numbers become 2x+1.
11. Positive numbers are doubled and the rest negated, followed by the sorted list.
12. The step "add 1, then join the negated list" is done twice.
13. Even numbers are raised to at least 6 and odd numbers are negated.
14. The list plus 3 is followed by the list with odd numbers raised by 1.
15. Positive evens are doubled, positive odds are negated, and the rest are squared.
16. The even numbers are kept, then shown times 4, followed by the same evens reversed.

```json
["⠕⡍⡍⠪⡍⣣⣵⡍","⠕⡍⡍⠾⡍⡊⣵⡍⢦","⡎⡎⡎","⣵⣣⣵⣣","⣖⡍⣑⡊","⣖⡍⡍⠾⡍⢗⡍⡎","⡵⡍⠾⣵","⣑⡎⡎⡊","⠕⡍⡍⠍⡍⢦⢦⡊⡍","⠕⡍⡍⠪⡍⣵⢦⢦⡍⣵","⣖⡍⡍⡍⠕⡍⡍⠾⡍⢦⡊⡍⣑⡍⡍","⣖⡍⣵⡊⣖⡍⣵⡊","⠕⡍⡍⡍⠪⡍⡍⡵⡍⠍⣵⡊⡍⡍","⣖⡍⡍⡍⣵⡍⡍⣵⣵⠕⡍⡍⠪⣵","⠕⡍⡍⡍⡍⠾⡍⡍⡍⠕⡍⡍⠪⡍⢦⡊⡍⣣⡍⡍⡍","⠪⣖⡍⡍⢦⡍⢦⢗⡍"]
```