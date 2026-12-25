Most of the notation decodes consistently from the examples. Program (7) is a guess: none of the symbols I found produces the constant 1 it needs.

**Single steps applied to each number:**
- ⡿ adds 1.
- ⠈ doubles.
- ⣟ negates.
- ⠸ squares.
- ⠘ leaves the number unchanged.
- ⡚ turns any number into 6.

**Tests:** ⡌ means "is even", ⣼ means "is greater than 0" and ⢠ means "is greater than 5". Used directly on a list, a test keeps only the items that pass.

**Whole-list steps:**
- ⣱ reverses the list.
- ⡍ sorts it ascending.
- ⡡ drops the first item.

**Combinators:**
- ⢖AB runs A, then B.
- ⡂A runs A twice, and ⠳A runs it three times.
- ⡬AB joins A's result and B's result into one list.
- ⣏CAB applies A to items that pass test C and B to the rest.

**Answers:**
1. Even numbers are squared and odd numbers get 1 added: ⣏⡌⠸⡿.
2. Positive numbers are negated; others become (x+1)·2: ⣏⣼⣟⢖⡿⠈.
3. Drop the first item three times: ⠳⡡.
4. Each number becomes ((x+1)²+1)²: ⢖⡿⢖⠸⢖⡿⠸.
5. The sorted list, then the negated list: ⡬⡍⣟.
6. The positive items, then the reversed list without its first item: ⡬⣼⢖⣱⡡.
7. Positive numbers stay; others become 1. I found no way to make 1 from these symbols, so ⣏⣼⠘⡚ is a placeholder that gives 6 instead of 1.
8. Sort, drop two items, negate: ⢖⡍⢖⡂⡡⣟.
9. Numbers above 5 are multiplied by 4; others are negated: ⣏⢠⡂⠈⣟.
10. Even numbers become (x+1)·2; odd numbers become 2x+1: ⣏⡌⢖⡿⠈⢖⠈⡿.
11. Positive numbers doubled and others negated, then the sorted list: ⡬⣏⣼⠈⣟⡍.
12. Four blocks: x+2, then −x+1, then −(x+1), then the original list: ⡬⡂⡿⡬⢖⣟⡿⡬⢖⡿⣟⠘.
13. Odd numbers are negated; even numbers stay if above 5 and otherwise become 6: ⣏⡌⣏⢠⠘⡚⣟.
14. Each number plus 3, then odd numbers plus 1 with evens unchanged: ⡬⠳⡿⣏⡌⠘⡿.
15. Positive evens are doubled, positive odds negated, and 0 or negatives squared: ⣏⣼⣏⡌⠈⣟⠸.
16. Keep the even numbers, then give them multiplied by 4 followed by them reversed: ⢖⡌⡬⡂⠈⣱.

```json
["⣏⡌⠸⡿","⣏⣼⣟⢖⡿⠈","⠳⡡","⢖⡿⢖⠸⢖⡿⠸","⡬⡍⣟","⡬⣼⢖⣱⡡","⣏⣼⠘⡚","⢖⡍⢖⡂⡡⣟","⣏⢠⡂⠈⣟","⣏⡌⢖⡿⠈⢖⠈⡿","⡬⣏⣼⠈⣟⡍","⡬⡂⡿⡬⢖⣟⡿⡬⢖⡿⣟⠘","⣏⡌⣏⢠⠘⡚⣟","⡬⠳⡿⣏⡌⠘⡿","⣏⣼⣏⡌⠈⣟⠸","⢖⡌⡬⡂⠈⣱"]
```