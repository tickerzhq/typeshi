Composition reads left to right. Each symbol's meaning was inferred from the examples:

- **Maps:** ⠌ adds 1, ⢕ doubles, ⢔ negates, ⠝ squares.
- **List operations:** ⢪ reverses, ⣄ sorts, ⡃ drops the first element.
- **Filter:** ⡆P keeps the elements that satisfy P.
- **Predicates:** ⣆ is "even", ⠬ is "> 0", ⢞ is "> 5".
- **Conditional:** ⠎P A ⡷ B ⡪ means "if P then A else B" for each element. An empty branch leaves the element unchanged.
- **Concatenation:** ⣂A ⡟ B ⡅ joins A(list) and B(list).
- **Loop:** ⣱P B ⠵ repeats B on an element until P holds.

How each block was solved:

1. Even numbers are squared and odd numbers get +1.
2. Positive numbers are negated. Zero and negatives get +1 and are then doubled (2x+2).
3. The first three elements are dropped.
4. Each element becomes ((x+1)²+1)², which is "+1, square" done twice.
5. The sorted list is followed by the negated list.
6. The positive elements are followed by the reversed list with its first element dropped.
7. Each element gets +1 until it is above 0, so non-positive values become 1.
8. Sort, drop two elements, then negate.
9. Elements above 5 are multiplied by 4. All others are negated.
10. Even numbers become (x+1)·2. Odd numbers become 2x+1.
11. A transformed list is followed by the sorted list. Positive numbers are doubled and the rest are negated.
12. "x+1 followed by −x" is applied twice. This gives L+2, 1−L, −(L+1), then L.
13. Even numbers get +1 until they are above 5. Odd numbers are negated.
14. The list +3 is followed by the list where odd numbers get +1.
15. Positive even numbers are doubled and positive odd numbers are negated. Zero and negatives are squared.
16. Keep the even numbers, then show them ×4 followed by them reversed.

```json
["⠎⣆⠝⡷⠌⡪","⠎⠬⢔⡷⠌⢕⡪","⡃⡃⡃","⠌⠝⠌⠝","⣂⣄⡟⢔⡅","⣂⡆⠬⡟⢪⡃⡅","⣱⠬⠌⠵","⣄⡃⡃⢔","⠎⢞⢕⢕⡷⢔⡪","⠎⣆⠌⢕⡷⢕⠌⡪","⣂⠎⠬⢕⡷⢔⡪⡟⣄⡅","⣂⠌⡟⢔⡅⣂⠌⡟⢔⡅","⠎⣆⣱⢞⠌⠵⡷⢔⡪","⣂⠌⠌⠌⡟⠎⣆⡷⠌⡪⡅","⠎⠬⠎⣆⢕⡷⢔⡪⡷⠝⡪","⡆⣆⣂⢕⢕⡟⢪⡅"]
```