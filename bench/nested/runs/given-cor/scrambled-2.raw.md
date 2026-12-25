I couldn't decode the notation, so all 16 programs below are guesses and probably wrong.

I worked out what each block does:
1. Even numbers are squared, odd numbers get +1.
2. Positives are negated, others become 2x+2.
3. Drop the first 3.
4. Each number becomes ((x+1)²+1)².
5. Sorted list, then the negated list.
6. The positives, then the reversed list minus its first item.
7. Each number becomes max(1,x).
8. Sort, drop 2, negate.
9. Numbers above 5 become 4x, others are negated.
10. Odd numbers become 2x+1, even numbers 2x+2.
11. Positives become 2x and others are negated, then the sorted list.
12. Four parts: x+2, then 1−x, then −x−1, then x.
13. Odd numbers are negated, even numbers become max(6,x).
14. Each number +3, then odd numbers +1 with evens unchanged.
15. Negatives are squared, positive odds are negated, positive evens are doubled.
16. Four times the evens, then the evens reversed.

The notation itself defeated me:
- **Not plain composition:** `⢖` alone gives negated plus doubled, but `⢖⡝` gives sort, `⠷` alone gives reverse plus sort, and `⠷⠷` gives filter even.
- **Endings change everything:** adding `⠅` after `⡍⠉⠷⠹⣠⢵` (which adds 3) gives "tail plus evens", unrelated to adding 3.
- **No consistent rule fit:** I tried composition, stack, train-style and bit-level readings.

The grouped shapes `⡍…⠹…⢵`, `⡏…⠹…⡒` and `⡂…⣉` do look like real structure. One link stands out: block 4 is `⡍⠉⠹⢖⢵`, which gives (x+1)², applied twice. So I nested that one. The rest are assembled by loose analogy with similar example programs.

```json
["⡍⡠⢖⠹⠉⢵","⡏⡠⣠⠹⠷⡒","⡍⡠⢖⠷⠷⠹⣠⢵","⡍⡍⠉⠹⢖⢵⠉⠹⢖⢵","⢖⡝⠷","⣠⢐⠷","⢐⠷⡂⠄⡂⣉","⡠⢐⢐","⡍⡠⢖⠹⡏⢐⠹⠅⡒⢵","⡏⠄⢐⠹⣶⣶⡒","⠷⡏⣠⠹⣶⣶⡒","⢖⢖⢖⢖","⡏⠅⣶⠹⡂⠄⢖⣉⡒","⡍⠉⠷⠹⣠⢵⠄⢐","⡏⣠⠹⠅⣶⡒","⠷⠷⡏⢐⠹⠅⡒"]
```