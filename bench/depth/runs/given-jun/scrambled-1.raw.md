These programs are guesses. I could not work out the notation's rules, so most are unverified. I first worked out what each numbered block does, and those descriptions are reliable. The programs then reuse pieces of the shown programs, and several of those reuses rest on unconfirmed assumptions.

What each block does:
1. Even numbers are squared and odd numbers get 1 added.
2. Positive numbers are negated and the rest become 2x+2.
3. The first three items are dropped.
4. x → (x+1)² is applied twice to each item.
5. The sorted list, followed by the negated list.
6. The positive items, followed by the list reversed without its last item.
7. Each item becomes max(x, 1).
8. Sort, negate each item, then drop the first two.
9. Numbers above 5 become 4x and the rest are negated.
10. Even numbers become 2x+2 and odd numbers 2x+1.
11. Positive numbers are doubled and the rest negated, followed by the sorted list.
12. "Add 1 to each, followed by negate each" is applied twice.
13. Odd numbers are negated and even numbers become max(x, 6).
14. Add 3 to each, followed by "add 1 to odd numbers, keep even ones".
15. Positive numbers are negated and the rest squared.
16. Keep the even numbers, then output 4x of each followed by them in reverse.

How sure each program is:
- **(7) and (15)** are my best-founded guesses. In the shown programs, ⣾⣐ op ⡶ value looks like "apply op with value to every item", with ⣗ as max, ⡷ as 6 and ⠖ as 1. That gives max(x, 1) for (7) and a 6-to-1 threshold swap from ⢄⣐⣄⡶⡷ for (15).
- **(14)** joins two shown programs exactly: ⣾⣐⣫⡶⢬ (add 3) and ⠖⣐⢄⣐⣐⣄⣐⡶⣗ (add 1 to odd numbers). Joining them with ⡷ as "append" is a guess.
- **(3)** reads ⢬ (drop 2) given the value ⢬ as 3. That conflicts with the reading behind (7), so it is doubtful.
- **(5), (6), (8), (11), (12) and (16)** combine shown programs, such as ⣫⢿ for sort and ⢿⣐⢄⣐⣐⡷⣐⡶⣄ for negate each, with an assumed append or compose. They are unverified.
- **(1), (2), (4), (9), (10) and (13)** are close to guesswork.

```json
["⠖⣐⢄⣐⣐⣄⣐⡶⡷","⢿⣐⣗⡶⣾⡶⡷⡶⡶⣐⣄","⢬⣐⢬","⢄⣐⣄⣐⢄⣐⣄⣐⡷⡶⣗","⡷⣐⣫⢿⡶⢿⣐⢄⣐⣐⡷⣐⡶⣄","⡷⣐⠖⡶⣄⡯⣐⣄","⣾⣐⣗⡶⠖","⢬⣐⢿⣐⢄⣐⣐⡷⣐⡶⣄⣐⣫⢿","⢄⣐⣄⡶⡷⡶⡷","⣾⣐⣫⡶⡷","⡷⣐⢿⣐⣗⡶⣾⡶⣐⣄⡶⡶⡷⡶⣫⢿","⣛⣛⣐⡷⣐⣾⣐⣫⡶⠖⡶⢿⣐⢄⣐⣐⡷⣐⡶⣄","⢿⣐⣗⡶⢄","⡷⣐⣾⣐⣫⡶⢬⡶⠖⣐⢄⣐⣐⣄⣐⡶⣗","⢄⣐⣄⡶⠖","⣛⣛⣐⠌⣐⡷⣐⣫⢿⣐⡷⡶⡷⡶⢿⡶⣐⣄"]
```