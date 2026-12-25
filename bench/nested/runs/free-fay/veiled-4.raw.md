Most symbols are single operations, applied left to right. A few come in pairs that wrap a sub-program:

- **Single operations**
  - ⠗ adds 1 to each element.
  - ⠙ doubles each element.
  - ⢭ negates each element.
  - ⣃ reverses the list.
  - ⢕ drops the first element.
  - ⢝ sorts ascending.
  - ⢡ keeps only the first element.
  - ⣧ gives the sum as a one-element list.
  - ⠺ gives the length.
  - ⡬ replaces each x with 1..x.
  - ⢍ gives the differences between neighbours.
  - ⡪ gives each x mod 2.
- **⡑ F ⠖** runs F on each element as a one-element list and joins the results.
- **⣶ F ⢆** appends F(list) to the list.
- **⣚ C ⡿ A ⣭ B ⡷** runs A if the first element of C(list) is above 0, otherwise B. C, A or B can be empty, meaning "unchanged".
- **⣑ F ⢀** takes the first element n and applies F n times to the rest of the list. If n is 0 or less, it just drops the first element.

**Answers**

1. Odd numbers are doubled and even numbers get +1, using a per-element condition on ⡪.
2. Absolute value: keep positives, negate the rest.
3. Keep only elements above 0. Others become an empty list via ⢕.
4. Keep only even elements.
5. Each x becomes [x,x], then the second copy is doubled x times. This gives x·2^x for positives and leaves the rest unchanged.
6. Each x becomes [x, x+1].
7. The rest of the list is doubled n times, where n is the first element.
8. Each x becomes the sum of the triangular numbers up to x, which is 0 for x ≤ 0.
9. Odd x becomes the triangular number of x (0 if negative). Even x stays if positive and becomes 0 otherwise.
10. Sum of the positive elements.
11. If the second element minus the first is above 0, each element becomes its triangular number. Otherwise the list is reversed.
12. If the first element is odd, it is added to the rest of the list. If it is even, the whole list is sorted.
13. Append the length, reverse, then add that length to every other element. The result is the reversed list plus its length.
14. Reverse and drop the first element, then append its reverse.
15. Apply "append the list plus 1" n times to the rest of the list. The longest example outputs appear to be cut off at 40 elements.
16. Apply "keep positives, then add 1" n times to the rest of the list. If n is 0 or less, this just drops the first element.

```json
["⡑⣚⡪⡿⠙⣭⠗⡷⠖","⡑⣚⡿⣭⢭⡷⠖","⡑⣚⡿⣭⢕⡷⠖","⡑⣚⡪⡿⢕⣭⡷⠖","⡑⣶⢆⣑⠙⢀⠖","⡑⣶⠗⢆⠖","⣑⠙⢀","⡑⡬⡑⡬⣧⠖⣧⠖","⡑⣚⡪⡿⡬⣧⣭⣚⡿⣭⡬⣧⡷⡷⠖","⡑⣚⡿⣭⢕⡷⠖⣧","⣚⢍⡿⡑⡬⣧⠖⣭⣃⡷","⣚⡪⡿⣑⠗⢀⣭⢝⡷","⣶⠺⢆⣃⣑⠗⢀","⣃⢕⣶⣃⢆","⣑⣶⠗⢆⢀","⣑⡑⣚⡿⣭⢕⡷⠖⠗⢀"]
```