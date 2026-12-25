1. `⠎⣆⠝⡷⠌⡪`: even numbers are squared, odd numbers get +1.
2. `⠎⠬⢔⡷⠌⢕⡪`: positive numbers are negated, the rest become (x+1)·2.
3. `⡃⡃⡃`: drops the first three items.
4. `⠌⠝⠌⠝`: computes ((x+1)²+1)².
5. `⣂⣄⡟⢔⡅`: the sorted list, then the negated original.
6. `⣂⡆⠬⡟⢪⡃⡅`: the positive items, then the reversed list without its first item.
7. `⣱⠬⠌⠵`: adds 1 until the value is above 0.
8. `⢔⣄⢪⡃⡃`: negates, sorts, reverses, then drops two.
9. `⠎⢞⢕⢕⡷⢔⡪`: values above 5 are multiplied by 4, the rest are negated.
10. `⠎⣆⠌⢕⡷⢕⠌⡪`: even numbers become (x+1)·2, odd numbers become 2x+1.
11. `⣂⠎⠬⢕⡷⢔⡪⡟⣄⡅`: positives doubled and the rest negated, then the sorted original.
12. `⣂⠌⡟⢔⡅⣂⠌⡟⢔⡅`: "list+1, then negated list" applied twice.
13. `⠎⣆⣱⢞⠌⠵⡷⢔⡪`: even numbers get +1 until above 5, odd numbers are negated.
14. `⣂⠌⠌⠌⡟⠎⣆⡷⠌⡪⡅`: the list +3, then the list with odd numbers +1.
15. `⠎⠬⠎⣆⢕⡷⢔⡪⡷⠝⡪`: positive evens are doubled, positive odds negated, the rest squared. This nests one if-then-else inside another; I assumed the markers pair up innermost first.
16. `⣂⡆⣆⢕⢕⡟⢪⡆⣆⡅`: the even numbers times 4, then the even numbers in reverse order.

```json
["⠎⣆⠝⡷⠌⡪","⠎⠬⢔⡷⠌⢕⡪","⡃⡃⡃","⠌⠝⠌⠝","⣂⣄⡟⢔⡅","⣂⡆⠬⡟⢪⡃⡅","⣱⠬⠌⠵","⢔⣄⢪⡃⡃","⠎⢞⢕⢕⡷⢔⡪","⠎⣆⠌⢕⡷⢕⠌⡪","⣂⠎⠬⢕⡷⢔⡪⡟⣄⡅","⣂⠌⡟⢔⡅⣂⠌⡟⢔⡅","⠎⣆⣱⢞⠌⠵⡷⢔⡪","⣂⠌⠌⠌⡟⠎⣆⡷⠌⡪⡅","⠎⠬⠎⣆⢕⡷⢔⡪⡷⠝⡪","⣂⡆⣆⢕⢕⡟⢪⡆⣆⡅"]
```