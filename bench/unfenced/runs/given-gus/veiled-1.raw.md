Readings I worked out from the examples:

**Single operations**
- ⣯ adds 1.
- ⢘ doubles.
- ⠸ negates.
- ⠕ squares.
- ⠊ reverses the list.
- ⠡ sorts it.
- ⠴ drops the first element.

**Tests** (used alone, each one filters the list)
- ⠑ keeps even numbers.
- ⡑ keeps positive numbers.
- ⢝ keeps numbers greater than 5.

**Combiners**
- ⡷AB does A, then B.
- ⢟AB joins A's result and B's result.
- ⣴PAB applies A to each element where P holds, and B elsewhere.
- ⢸PF repeats F on each element until P holds.
- A run of k ⣍ in front of F applies F k times. I only saw runs of two or three, so a single ⣍ is unverified.

How each answer works:
1. Even numbers are squared and odd numbers get +1.
2. Positive numbers are negated, and the rest become (x+1)×2.
3. Drop the first element three times.
4. Apply "+1, then square" twice.
5. The sorted list, then the negated list.
6. The positive numbers, then the reversed list without its first element.
7. Add 1 until the number is positive.
8. Sort, drop two, then negate.
9. Numbers above 5 are multiplied by 4, and the rest are negated.
10. Even numbers become (x+1)×2 and odd numbers become 2x+1.
11. Positives doubled and the rest negated, then the sorted list.
12. Apply "join (+1) with (negate)" twice, which quadruples the length.
13. Even numbers get +1 until they exceed 5, and odd numbers are negated.
14. The list plus 3, then each number raised by 1 until it is even.
15. Positive even numbers are doubled, positive odd numbers are negated, and the rest are squared.
16. Keep the even numbers, then join them ×4 with them reversed.

```json
["⣴⠑⠕⣯","⣴⡑⠸⡷⣯⢘","⣍⣍⣍⠴","⣍⣍⡷⣯⠕","⢟⠡⠸","⢟⡑⡷⠊⠴","⢸⡑⣯","⡷⡷⠡⣍⣍⠴⠸","⣴⢝⣍⣍⢘⠸","⣴⠑⡷⣯⢘⡷⢘⣯","⢟⣴⡑⢘⠸⠡","⣍⣍⢟⣯⠸","⣴⠑⢸⢝⣯⠸","⢟⣍⣍⣍⣯⢸⠑⣯","⣴⡑⣴⠑⢘⠸⠕","⡷⠑⢟⣍⣍⢘⠊"]
```