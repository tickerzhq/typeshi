My best guess at the notation, worked out from the examples:

**Single list operations**

| Symbol | Effect |
|---|---|
| ⣄ | add 1 |
| ⡷ | double |
| ⣗ | negate |
| ⡯ | square |
| ⣫ | reverse |
| ⢬ | sort |
| ⠌ | drop the first element |
| ⠖ | keep even numbers (when used as a test: "is even") |
| ⢄ | keep positive numbers (test: "is positive") |
| ⢿ | keep numbers greater than 5 (test: "is greater than 5") |
| ⣾ | identity |

**Combining**

- Symbols written side by side run left to right.
- `T⣐A⡶B` means: if test T holds, do A, else do B.
- `T⣐A` means: repeat A until test T holds.
- `⣾⣐A⡶B` joins the result of A with the result of B.
- `⣛…⣛⣐A` repeats A once per ⣛.
- When something sits inside an argument, its markers get that argument's prefix. Inside a first argument, steps are joined by ⣐, a nested head opens with ⣐⣐ and its arguments are separated by ⣐⡶. Inside a second argument, steps are joined by ⡶, a nested head opens with ⡶⣐ and its arguments are separated by ⡶⡶.

**Programs**

1. Even: square; odd: add 1.
2. Positive: negate; otherwise add 1, then double.
3. Drop the first element three times.
4. Add 1, square, add 1, square.
5. Sorted list, then the negated list.
6. Positive elements, then the reversed list without its first element.
7. Add 1 until positive.
8. Sort, negate, drop two.
9. Greater than 5: double twice; otherwise negate.
10. Even: add 1, then double; odd: double, then add 1.
11. Positive: double, otherwise negate; then the sorted list.
12. Join (add 1 then negate) with the identity, then join (negate then add 1) with the identity.
13. Even: add 1 until greater than 5; odd: negate.
14. Add 3, then the list with odd numbers increased by 1.
15. Positive and even: double; positive and odd: negate; otherwise square.
16. Keep evens, then join (times 4) with the reversed list.

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⡶⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣫⣾⣐⣫⣐⢄⡶⠌","⢄⣐⣄","⢬⣗⠌⠌","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⡶⣄","⣾⣐⢄⣐⣐⡷⣐⡶⣗⡶⢬","⣾⣐⣄⣐⣗⡶⣾⣾⣐⣗⣐⣄⡶⣾","⠖⣐⢿⣐⣐⣄⡶⣗","⣾⣐⣄⣐⣄⣐⣄⡶⠖⡶⣐⣾⡶⡶⣄","⢄⣐⠖⣐⣐⡷⣐⡶⣗⡶⡯","⠖⣾⣐⡷⣐⡷⡶⣫"]
```