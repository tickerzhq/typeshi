I couldn't work out this notation, so these 16 programs are guesses. Don't expect them to work.

The same symbol does different things in different programs. ⢔ on its own gives 4x+6 per element, but inside ⣂⢔⡟⢕⡅ it seems to reverse. So I couldn't give each symbol one fixed meaning. The groups ⠎…⡷…⡪, ⣂…⡟…⡅ and ⣱…⠵ look like brackets.

I worked out what each target does:

1. Even numbers are squared and odd numbers get +1.
2. Positive x becomes −x, otherwise 2x+2.
3. Drop the first 3 elements.
4. Each x becomes ((x+1)²+1)².
5. The sorted list, followed by the list negated.
6. The positive elements, followed by the list without its last element, reversed.
7. Each x becomes max(x, 1).
8. Sort, drop the two smallest, then negate.
9. x > 5 becomes 4x, otherwise −x.
10. Even x becomes 2x+2, odd x becomes 2x+1.
11. (Positive x becomes 2x, otherwise −x), followed by the sorted list.
12. Four copies joined: x+2, then 1−x, then −x−1, then the original list.
13. Even x becomes max(x, 6), odd x becomes −x.
14. x+3, followed by (odd x gets +1, even unchanged).
15. Positive even x becomes 2x, positive odd becomes −x, otherwise x².
16. Keep the even numbers, then 4x followed by the reverse.

Where I had to compose programs, I assumed ⣂ A ⡟ B ⡅ joins two results and ⠎ A ⡷ B ⡪ chains two steps. Each holds for only some of the examples.

```json
["⠎⢕⡷⣄⡪","⠌⠝⠌","⣂⣄⡃⡟⣂⢪⡟⣄⡅⡅","⠎⠎⣆⡷⠌⡪⡷⠎⣆⡷⠌⡪⡪","⣂⢪⡆⢞⡟⠎⢞⢔⡷⠝⡪⡅","⣂⣱⢞⠌⠵⡟⣄⡃⡅","⢪⠬","⠎⠌⡷⠎⢞⢔⡷⠝⡪⡪","⡆⣄","⠎⣆⢕⡷⢔⡪⣄⡃⡃","⣂⠌⠌⠌⡟⢪⡆⢞⡅","⠎⢪⡷⠎⢞⢔⡷⠝⡪⡪","⡆⠬⢕","⣂⠌⢕⠌⢕⡟⠎⣆⢕⡷⢔⡪⣄⡅","⢕⣄","⠎⢕⢕⡷⣂⣂⡃⡟⡆⣆⡅⡟⣄⡃⡅⡪"]
```