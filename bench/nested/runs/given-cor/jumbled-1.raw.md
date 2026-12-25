This notation is hard to pin down, so many of these are guesses. I read programs as right-to-left composition:

- **Maps:** `⢖` adds 1, `⠷` doubles, `⣠` negates and `⡝` squares.
- **Filters:** `⠉` keeps even numbers, `⡠` keeps positive ones and `⠄` keeps those above 5. The same symbols serve as tests inside other parts.
- **List operations:** `⢐` reverses, `⠅` sorts and `⣶` drops the first element.
- **Combined parts:**
  - `⠹ C T ⢵ E ⡍` means "if C then T else E".
  - `⡒⠹ X ⡏ Y` means "X joined to Y".
  - `⣉⡂ F P` means "apply F until P holds".

The main problem is `⢖⢖⠷⠷`. Its examples give 4x+6, which is add-1, double, add-1, double. That does not match plain composition. Because of that, I copied that example's layout for (4) instead of writing the steps in order. I also wrote all the combined parts using single example layouts. They are not consistent across all the examples above.

Per-block readings:

1. If even, square; otherwise add 1.
2. If positive, negate; otherwise add 1 then double.
3. Drop the first three elements.
4. Add 1, square, add 1, square.
5. Sorted list, then the negated list.
6. Positive elements, then the reversed list without its first element (the original last element).
7. Keep adding 1 until the value is positive.
8. Sort, drop two, negate.
9. If above 5, multiply by 4; otherwise negate.
10. If even, add 1 then double; otherwise double then add 1.
11. (If positive, double; otherwise negate), then the sorted list.
12. "Add 1, joined to negate" applied twice, written as a nested part.
13. If even, add 1 until above 5; otherwise negate.
14. Add 3, then (if even, unchanged; otherwise add 1).
15. If positive: (if even, double; otherwise negate); otherwise square.
16. Keep even elements, then (multiply by 4, joined to reverse).

```json
["⠹⠉⡝⢵⢖⡍","⠹⡠⣠⢵⠷⢖⡍","⣶⣶⣶","⢖⢖⡝⡝","⡒⠹⠅⡏⣠","⡒⠹⡠⡏⣶⢐","⣉⡂⢖⡠","⣠⣶⣶⠅","⠹⠄⠷⠷⢵⣠⡍","⠹⠉⠷⢖⢵⢖⠷⡍","⡒⠹⠹⡠⠷⢵⣠⡍⡏⠅","⡒⠹⢖⡒⠹⢖⡏⣠⡏⣠⡒⠹⢖⡏⣠","⠹⠉⣉⡂⢖⠄⢵⣠⡍","⡒⠹⢖⢖⢖⡏⠉⢖⡍⢵⠹","⠹⡠⠹⠉⠷⢵⣠⡍⢵⡝⡍","⡒⠹⠷⠷⡏⢐⠉"]
```