Nearly all of these are guesses inferred from the examples.

**Notation as I read it** (programs run left to right):
- `⠗` adds 1 to each element. `⠙` doubles each element.
- `⣃` reverses the list. `⢕` drops the first element.
- `⣧` gives the sum. `⠺` gives the length.
- `⡬` replaces each x with 1..x.
- `⢍` gives the differences between neighbours.
- `⢭` negates each element. `⢝` sorts. `⡪` gives each element mod 2.
- `⡑ P ⠖` runs P on each element (as a one-item list) and joins the results.
- `⣶ P ⢆` gives the list followed by P applied to it.
- `⣚ C ⡿ A ⣭ B ⡷` runs C. If the first element of the result is greater than 0 it runs A, otherwise B.
- `⣑ P ⢀` applies P to the tail, as many times as the first element says.

**Answers**
1. Each element: odd doubles, otherwise add 1.
2. Absolute value of each element.
3. Keep elements greater than 0.
4. Keep even elements.
5. Each element: turn x into [x,x], then double the second copy x times, giving x·2^x for positive x.
6. Each element x becomes x, x+1.
7. Repeat on the tail, head times: if the first element is odd add 1, otherwise double.
8. Tetrahedral numbers: sum of triangular numbers 1..x.
9. Odd elements become triangular numbers, even elements become max(x,0).
10. Sum of max(x,0) over all elements.
11. If the first difference is positive, map triangular numbers, otherwise reverse.
12. If the head is odd, add the head to the tail, otherwise sort.
13. Reverse, then add the length to every element.
14. Reverse and drop the first element, then append its reverse.
15. Repeat on the tail, head times: list followed by list plus 1. Examples 1, 2 and 5 seem cut off at 40 elements, so this reproduces only their first 40 outputs.
16. Repeat on the tail, head times: keep positive elements, then add 1.

```json
["⡑⣚⡪⡿⠙⣭⠗⡷⠖","⡑⣚⡿⣭⢭⡷⠖","⡑⣚⡿⣭⢕⡷⠖","⡑⣚⡪⡿⢕⣭⡷⠖","⡑⣶⢆⣑⠙⢀⠖","⡑⣶⠗⢆⠖","⣑⣚⡪⡿⠗⣭⠙⡷⢀","⡑⡬⡑⡬⣧⠖⣧⠖","⡑⣚⡪⡿⡬⣧⣭⡬⠺⡷⠖","⡑⡬⠺⠖⣧","⣚⢍⡿⡑⡬⣧⠖⣭⣃⡷","⣚⡪⡿⣑⠗⢀⣭⢝⡷","⣶⠺⢆⣃⣑⠗⢀","⣃⢕⣶⣃⢆","⣑⣶⠗⢆⢀","⣑⡑⣚⡿⣭⢕⡷⠖⠗⢀"]
```