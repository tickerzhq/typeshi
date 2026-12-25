These programs are guesses. I couldn't work out a grammar that fits every example, so each one copies the shape of a program shown above and swaps in the atoms needed.

**What I'm fairly confident of:**
- Single symbols:
  - ⣄ adds 1.
  - ⡷ doubles.
  - ⣗ negates.
  - ⡯ squares.
  - ⣫ reverses.
  - ⢬ sorts.
  - ⠌ drops the first element.
  - ⠖ keeps even numbers.
  - ⢄ keeps positive numbers.
  - ⢿ keeps numbers above 5.
- Symbols written side by side run right to left (`⡯⣄` adds 1, then squares).
- `F⣐P` repeats F on each element until P holds (`⣄⣐⢿` lifts every number up to at least 6).
- `⣐ E P ⡶ T` or `E T P ⣐ ⡶` means: if P then T, else E, per element.
- `A⣐⡶⣾B` gives A's result followed by B's result.

**What each block does, as I read it:**
1. Square even numbers, add 1 to odd ones.
2. Negate positives; otherwise double after adding 1.
3. Drop the first three elements.
4. ((x+1)²+1)².
5. The sorted list, then the negated list.
6. The positives, then the reversed list without its first element.
7. Raise each number to at least 1.
8. Sort, negate, drop the first two.
9. Above 5: multiply by 4; otherwise negate.
10. Apply "if even add 1, else double" twice.
11. Positives doubled and the rest negated, then the sorted list.
12. Apply "x+1, then −x" twice.
13. Even numbers raised to at least 6; odd numbers negated.
14. The list plus 3, then odd numbers rounded up to even.
15. Positives: double if even, negate if odd; others squared.
16. Keep evens; then those times 4, followed by them reversed.

**Most likely to be wrong:** where a branch, a repeated part or a joined part is itself several symbols (2, 6, 9–16). I couldn't confirm how those nest. Programs 3, 4, 7 and 8 use only right-to-left chaining or the repeat-until form, so they're the safest.

```json
["⣐⣄⠖⡶⡯","⣐⡷⣄⢄⡶⣗","⠌⠌⠌","⡯⣄⡯⣄","⢬⣐⡶⣾⣗","⢄⣐⡶⣾⠌⣫","⣄⣐⢄","⠌⠌⣗⢬","⡷⡷⣗⡶⣐⢿⣐","⣐⡷⠖⡶⣄⣐⡷⠖⡶⣄","⣗⡷⢄⣐⡶⣐⡶⣾⢬","⣄⣐⡶⣾⣗⣄⣐⡶⣾⣗","⣐⣗⠖⡶⣄⣐⢿","⣄⣄⣄⣐⡶⣾⣄⣐⠖","⡯⣐⣗⠖⡶⡷⢄⣐⡶","⣾⣐⡶⡷⣫⡷⣐⠖"]
```