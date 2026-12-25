Key to the notation, worked out from the examples:

- **Maps over each element:** ⠌ adds 1, ⢕ doubles, ⢔ negates, ⠝ squares.
- **List operations:** ⢪ reverses, ⣄ sorts, ⡃ drops the first element.
- **Tests:** ⣆ means "is even", ⠬ means "is positive", ⢞ means "is greater than 5".
- **Filter:** ⡆P keeps the elements where test P holds.
- **Conditional map:** ⠎P A ⡷ B ⡪ applies A where P holds and B otherwise. A branch can be empty, which leaves the element unchanged.
- **Repeat until:** ⣱P A ⠵ keeps applying A to an element until P holds.
- **Concatenate:** ⣂X ⡟ Y ⡅ applies X and Y to the same list and joins the results.
- **Composition:** symbols written side by side apply left to right.

Each answer below follows from that key:

1. Square even numbers, add 1 to odd numbers.
2. Negate positive numbers; for the rest, add 1 then double.
3. Drop the first three elements.
4. Add 1, square, add 1, square.
5. The sorted list followed by the negated list.
6. The positive elements, followed by the list reversed with its first element dropped.
7. Raise every element to at least 1: positives stay, everything else becomes 1.
8. Sort, drop two, negate.
9. Multiply numbers greater than 5 by 4, negate the rest.
10. Even numbers: add 1 then double. Odd numbers: double then add 1.
11. Positives doubled and the rest negated, followed by the sorted list.
12. Let Y be "x+1 negated" followed by the original list. The answer is Y negated and plus 1, followed by Y.
13. Even numbers are raised to at least 6, odd numbers are negated.
14. The list plus 3, followed by the list with odd numbers raised by 1.
15. Positive even numbers are doubled, positive odd numbers are negated, and everything else is squared.
16. Keep the even numbers, then give them times 4, followed by them reversed.

```json
["⠎⣆⠝⡷⠌⡪","⠎⠬⢔⡷⠌⢕⡪","⡃⡃⡃","⠌⠝⠌⠝","⣂⣄⡟⢔⡅","⣂⡆⠬⡟⢪⡃⡅","⣱⠬⠌⠵","⣄⡃⡃⢔","⠎⢞⢕⢕⡷⢔⡪","⠎⣆⠌⢕⡷⢕⠌⡪","⣂⠎⠬⢕⡷⢔⡪⡟⣄⡅","⣂⣂⠌⢔⡟⡅⢔⠌⡟⣂⠌⢔⡟⡅⡅","⠎⣆⣱⢞⠌⠵⡷⢔⡪","⣂⠌⠌⠌⡟⠎⣆⡷⠌⡪⡅","⠎⠬⠎⣆⢕⡷⢔⡪⡷⠝⡪","⡆⣆⣂⢕⢕⡟⢪⡅"]
```