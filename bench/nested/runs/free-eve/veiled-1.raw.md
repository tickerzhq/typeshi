1. Keep the odd elements. Each element is replaced by nothing if it is even.
2. Keep the even elements, then halve each one.
3. Repeat as many times as the list is long: if the first element is odd, add 1 to every element; otherwise halve every element.
4. Repeat as many times as the list is long: if the first element is greater than the last, reverse the list; otherwise add 1 to every element.
5. If the first element is odd, add the list's length to every element; otherwise reverse the list.
6. If the first element is greater than the last, double every element as many times as the list is long; otherwise sort the list.
7. If the first element is odd, then reverse the list when the first element is greater than the last, or drop the first element when it is not. If the first element is even, replace the list with its sum.
8. Repeat as many times as the list is long: each odd element becomes twice itself plus 1, and each even element is halved.
9. Repeat as many times as the list is long: rotate left by one, then add 1 to every element if the new first element is odd.
10. Each odd element x becomes the pair [x, 2x], and each even element gets 1 added.
11. If the first element is greater than the last, take running totals as many times as the list is long; otherwise write every element twice.
12. Repeat as many times as the list is long: if the first element is greater than the last, drop the first element; otherwise rotate left by one.
13. Sort, replace each element x by the pair [x, 2x], then remove repeated values.
14. Add the list's length to every element, take running totals, then reverse.
15. Sort, reverse, remove repeated values, then double every element as many times as the new list is long.
16. Take running totals, add 1 to each, replace each value y by the pair [y, 2y], then rotate left by one.

```json
["⡉⠅⠕⣉⢾⡫","⡉⠅⣉⠕⢾⡫⡧","⣳⠅⢁⠕⡧⢾⠊","⣳⠁⢛⠕⢁⢾⠊","⠅⣳⢁⠊⠕⢛⢾","⠁⣳⢼⠊⠕⠎⢾","⠅⠁⢛⠕⣉⢾⠕⠩⢾","⣳⡉⠅⢼⢁⠕⡧⢾⡫⠊","⣳⡣⠅⢁⠕⢾⠊","⡉⠅⡅⢜⠕⢁⢾⡫","⠁⣳⢜⠊⠕⡉⡅⡫⢾","⣳⠁⣉⠕⡣⢾⠊","⠎⡉⡅⢜⡫⡔","⣳⢁⠊⢜⢛","⠎⢛⡔⣳⢼⠊","⢜⢁⡉⡅⢜⡫⡣"]
```