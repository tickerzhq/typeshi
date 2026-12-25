1. ⣏⡌⠸⡿: even numbers are squared, odd numbers get +1.
2. ⣏⣼⣟⢖⡿⠈: positive numbers are negated, the rest become (x+1)·2.
3. ⠳⡡: drop the first element, three times.
4. ⡂⢖⡿⠸: do (x+1)² twice, giving ((x+1)²+1)².
5. ⡬⡍⣟: the sorted list, followed by the list negated.
6. ⡬⣼⢖⣱⡡: the positive elements, followed by the reversed list minus its first element.
7. ⣏⣼⠘⢖⡚⢖⣟⢖⡂⠳⡿⡿: positive numbers stay. The rest become 1, built as the constant 6, negated, then +6, then +1.
8. ⢖⡍⢖⣟⡂⡡: sort, negate, then drop the first two elements.
9. ⣏⢠⡂⠈⣟: numbers above 5 are multiplied by 4, the rest are negated.
10. ⣏⡌⢖⡿⠈⢖⠈⡿: even numbers become (x+1)·2, odd numbers become 2x+1.
11. ⡬⣏⣼⠈⣟⡍: the list with positives doubled and the rest negated, followed by the sorted list.
12. ⡬⡂⡿⡬⢖⣟⡿⡬⢖⡿⣟⠘: four blocks in a row:
    - x+2
    - −x+1
    - −(x+1)
    - the original list
13. ⣏⡌⣏⢠⠘⡚⣟: odd numbers are negated. Even numbers above 5 stay, other even numbers become 6.
14. ⡬⠳⡿⣏⡌⠘⡿: the list with +3, followed by the list with evens kept and odds +1.
15. ⣏⣼⣏⡌⠈⣟⠸: positive evens are doubled and positive odds are negated. Zero and negatives are squared.
16. ⡬⢖⡌⡂⠈⢖⡌⣱: the even elements times 4, followed by the even elements reversed.

```json
["⣏⡌⠸⡿","⣏⣼⣟⢖⡿⠈","⠳⡡","⡂⢖⡿⠸","⡬⡍⣟","⡬⣼⢖⣱⡡","⣏⣼⠘⢖⡚⢖⣟⢖⡂⠳⡿⡿","⢖⡍⢖⣟⡂⡡","⣏⢠⡂⠈⣟","⣏⡌⢖⡿⠈⢖⠈⡿","⡬⣏⣼⠈⣟⡍","⡬⡂⡿⡬⢖⣟⡿⡬⢖⡿⣟⠘","⣏⡌⣏⢠⠘⡚⣟","⡬⠳⡿⣏⡌⠘⡿","⣏⣼⣏⡌⠈⣟⠸","⡬⢖⡌⡂⠈⢖⡌⣱"]
```