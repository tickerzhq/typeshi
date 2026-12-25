Each part was read from the examples by isolating one symbol at a time. Program (7) is a guess: no symbol I found yields the constant 1.

**Symbol meanings**

| Symbol | Meaning |
|---|---|
| ⡿ | add 1 to each item |
| ⠈ | double each item |
| ⣟ | negate each item |
| ⠸ | square each item |
| ⣱ | reverse the list |
| ⡍ | sort the list |
| ⡡ | drop the first item |
| ⠘ | identity (leave unchanged) |
| ⡚ | constant 6 |
| ⡌ | "is even": keeps evens on a list; used as a test inside ⣏ |
| ⣼ | "is positive" (above 0): keeps positives; used as a test inside ⣏ |
| ⢠ | "is above 5": keeps items above 5; used as a test inside ⣏ |
| ⢖ A B | do A, then B |
| ⡬ A B | A's result followed by B's result |
| ⣏ P A B | for each item, apply A if P holds, else B |
| ⡂ A | apply A twice |
| ⠳ A | apply A three times |

**Programs**

1. Even items are squared, odd items get +1: `⣏⡌⠸⡿`
2. Positive items are negated, others become (x+1)×2: `⣏⣼⣟⢖⡿⠈`
3. Drop the first three items: `⠳⡡`
4. Every item becomes ((x+1)²+1)²: `⢖⡿⢖⠸⢖⡿⠸`
5. The sorted list, then the negated list: `⡬⡍⣟`
6. The positive items, then the reversed list minus its first item: `⡬⣼⢖⣱⡡`
7. Positive items stay and the rest should become 1. My guess is that a test used as a step returns 1 for true. Under that guess, "add 1 to the negated item, then check it is positive" gives 1 for every item that is 0 or below: `⣏⣼⠘⢖⣟⢖⡿⣼`
8. Sort, negate, then drop the first two items: `⢖⡍⢖⣟⡂⡡`
9. Items above 5 are multiplied by 4, others are negated: `⣏⢠⡂⠈⣟`
10. Even items become (x+1)×2, odd items become 2x+1: `⣏⡌⢖⡿⠈⢖⠈⡿`
11. Positive items doubled and others negated, followed by the sorted list: `⡬⣏⣼⠈⣟⡍`
12. First build [−(x+1) list, original list]. Then put "negate, then +1" of that whole list in front of it: `⢖⡬⢖⡿⣟⠘⡬⢖⣟⡿⠘`
13. Odd items are negated. Even items above 5 stay, other even items become 6: `⣏⡌⣏⢠⠘⡚⣟`
14. Each item +3, then the list with odd items given +1 and even items unchanged: `⡬⠳⡿⣏⡌⠘⡿`
15. Positive even items are doubled, positive odd items negated, and the rest squared: `⣏⣼⣏⡌⠈⣟⠸`
16. The even items times 4, then the even items reversed: `⡬⢖⡌⡂⠈⢖⣱⡌`

```json
["⣏⡌⠸⡿","⣏⣼⣟⢖⡿⠈","⠳⡡","⢖⡿⢖⠸⢖⡿⠸","⡬⡍⣟","⡬⣼⢖⣱⡡","⣏⣼⠘⢖⣟⢖⡿⣼","⢖⡍⢖⣟⡂⡡","⣏⢠⡂⠈⣟","⣏⡌⢖⡿⠈⢖⠈⡿","⡬⣏⣼⠈⣟⡍","⢖⡬⢖⡿⣟⠘⡬⢖⣟⡿⠘","⣏⡌⣏⢠⠘⡚⣟","⡬⠳⡿⣏⡌⠘⡿","⣏⣼⣏⡌⠈⣟⠸","⡬⢖⡌⡂⠈⢖⣱⡌"]
```