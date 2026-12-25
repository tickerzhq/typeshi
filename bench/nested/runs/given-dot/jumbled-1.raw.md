The notation is only partly decoded, so most of these are guesses. Where I could, I reused a pattern from a block above and swapped in the parts.

**Parts I'm fairly confident of:**
- `⠌` adds 1, `⢕` doubles, `⢔` negates and `⠝` squares.
- `⣄` sorts, `⢪` reverses and `⡃` drops the first element.
- `⣆` means "is even", `⠬` means "is positive" and `⢞` means "is greater than 5". `P⡆` keeps only the elements where P holds.
- Programs mostly read outer-first: `⢕⠌` means add 1, then double.

**Parts I'm unsure of:**
- **If/else:** `⡷ ⡪ ⠎` builds "if P then T else E". The layout `P⡷⡪E⠎T` copies `⣆⡷⡪⢔⠎⢕`, and I used it throughout.
- **Joining two results:** `⡟ ⡅ ⣂` gives F(x) followed by S(x). I mostly used the layout `⡟ S ⡅⣂ F`, copied from `⡟⢕⡅⣂⢔`. For the nested joins in (12) I used `S⡟⡅F⣂`, copied from `⡆⣆⡟⡅⡃⣂`.
- **Ordering is not always outer-first.** `⢕⠌⠌⢕` actually computes 4x+6, which is add 1, double, add 1, double. Because of this, (4) copies that exact shape rather than writing `⠝⠌⠝⠌`.
- **(7) is the weakest guess.** `⢞⠵⣱⠌` keeps values above 5 and turns the rest into 6. I assumed the 6 comes from the threshold 5 plus 1. If so, swapping in `⠬` gives "keep positives, otherwise 1". If the 6 is a fixed constant instead, (7) is wrong.

**What each answer does:**
1. Even: square; odd: add 1.
2. Positive: negate; otherwise: add 1, then double.
3. Drop the first three elements.
4. Add 1, square, add 1, square.
5. Sorted list, then the negated list.
6. The positive elements, then the reversed list without its first element.
7. Keep positives; replace the rest with 1.
8. Sort, drop the first two, negate.
9. Above 5: multiply by 4; otherwise: negate.
10. Even: 2x+2; odd: 2x+1.
11. Positives doubled and the rest negated, then the sorted list.
12. x+2, then 1−x, then −x−1, then the original list.
13. Even: keep if above 5, otherwise 6; odd: negate.
14. The list plus 3, then the list with odd elements increased by 1.
15. Negative: square; positive and even: double; positive and odd: negate.
16. The even elements times 4, then the even elements reversed.

```json
["⣆⡷⡪⠌⠎⠝","⠬⡷⡪⢕⠌⠎⢔","⡃⡃⡃","⠝⠌⠌⠝","⡟⢔⡅⣂⣄","⡟⡃⢪⡅⣂⠬⡆","⠬⠵⣱⠌","⢔⡃⡃⣄","⢞⡷⡪⢔⠎⢕⢕","⣆⡷⡪⠌⢕⠎⢕⠌","⡟⣄⡅⣂⠬⡷⡪⢔⠎⢕","⡟⡅⢔⠌⣂⡟⡅⠌⢔⣂⡟⡅⠌⠌⣂","⣆⡷⡪⢔⠎⢞⠵⣱⠌","⡟⠎⠌⡷⣆⡪⡅⣂⠌⠌⠌","⠬⡷⡪⠝⠎⣆⡷⡪⢔⠎⢕","⡟⢪⣆⡆⡅⣂⢕⢕⣆⡆"]
```