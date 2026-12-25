These programs are guesses. I could not work out a consistent grammar for the notation, so most strings below are unlikely to be correct.

What I could pin down is what each target does. I combined program fragments whose behaviour I saw in the examples. I assumed ⣂ A ⡟ B ⡅ joins two results, but the examples only partly support that.

1. Even numbers are squared and odd numbers get +1.
2. Positive numbers are negated and the rest become 2x+2.
3. The first 3 elements are dropped.
4. Each x becomes ((x+1)²+1)².
5. The sorted list, followed by the original list negated.
6. The positive elements, followed by the list reversed without its last element.
7. Each x becomes max(x, 1).
8. Sort, drop the 2 smallest, then negate.
9. Values above 5 are multiplied by 4 and the rest are negated.
10. Even numbers become 2x+2 and odd numbers become 2x+1.
11. Positives doubled and the rest negated, followed by the sorted list.
12. The list x+2, then 1−x, then −x−1, then the original list.
13. Even numbers become max(x, 6) and odd numbers are negated.
14. The list +3, followed by the list with odd numbers raised by 1.
15. Values ≤0 are squared, positive evens doubled and positive odds negated.
16. The even elements multiplied by 4, followed by the even elements reversed.

```json
["⢪⢕⣄⢪","⠌⠎⢞⢔⡷⠝⡪⠌⠌","⣂⢪⡟⣄⡅⠌⢕","⠎⣆⡷⠌⢪⠎⣆⡷⠌⡪⡪","⣂⢪⡆⢞⡟⠎⢞⢔⡷⠝⡪⡅","⣂⣱⢞⠌⠵⡟⣄⡃⠌⢕⡅","⠌⠬","⠎⢞⢔⡷⠝⡪⣂⢪⡟⣄⡅⢪⡆⢞","⡆⣂⡃⡟⡆⣆⡅⠎⢞⢔⡷⠝⡪","⢕⠎⣆⢕⡷⢔⡪⡃⡃⢪","⣂⠌⡃⡃⠎⢞⢔⡷⠝⡪⡟⢪⡆⢞⡅","⠎⢪⢪⡷⠎⢞⢔⡷⠝⡪⡪","⢕⡆⠬","⣂⠌⢕⠌⢕⡟⠎⣆⢕⡷⢔⡪⣄⡅","⠌⢪⢕⣱⢞⠌⠵⣄","⣂⣂⡃⡟⡆⣆⡅⢕⢕⡟⣄⡃⢕⢕⡅"]
```