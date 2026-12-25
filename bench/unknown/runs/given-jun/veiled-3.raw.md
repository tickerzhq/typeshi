I inferred what each symbol does from the examples. Most answers below should be right. Answers 11, 13, 14 and 15 nest one construct inside another, and I could not work out how the notation marks nesting. For those I wrote the inner construct inline, so they are my least certain guesses.

**What the symbols seem to mean**
- ⣄ adds 1, ⡷ doubles, ⣗ negates, ⡯ squares (applied to each element).
- ⣫ reverses, ⢬ sorts, ⠌ drops the first element.
- ⠖ (even), ⢄ (greater than 0) and ⢿ (greater than 5) are tests. Used alone, they keep only the elements that pass.
- Writing parts one after another runs them left to right.
- Inside a construct, ⣐ chains steps together.
- P⣐F⡶G applies F to elements that pass test P and G to the rest.
- P⣐F applies F to an element repeatedly until it passes P.
- ⣛⣛⣐F applies F twice; each extra ⣛ adds one more time.
- ⣾⣐F⡶G joins F of the list with G of the list. ⣾ alone leaves a value unchanged.

**How each answer works**
1. Even elements are squared, odd ones get 1 added.
2. Positive elements are negated; the rest get 1 added and are then doubled.
3. Drop the first element three times.
4. Add 1 and square, then do that again.
5. The sorted list, then the negated list.
6. Reverse the list. Then join: (reverse again and keep positives) with (drop the first element).
7. Add 1 until the element is positive.
8. Sort, negate, then drop the first two elements.
9. Elements above 5 are doubled twice; the rest are negated.
10. Even elements get 1 added and are doubled; odd ones are doubled and get 1 added.
11. (Nested) The list with positives doubled and the rest negated, then the sorted list.
12. Two joins in a row. The first gives (negated list plus 1, original). The second puts (negate, then add 1) of that in front of it.
13. (Nested) Even elements get 1 added until above 5; odd ones are negated.
14. (Nested) The list plus 3, then the list with odd elements raised by 1.
15. (Nested) Positive elements: even ones doubled, odd ones negated. All other elements are squared.
16. Keep even elements, then join (each times 4) with (reversed).

```json
["⠖⣐⡯⡶⣄","⢄⣐⣗⡶⣄⣐⡷","⣛⣛⣛⣐⠌","⣄⡯⣄⡯","⣾⣐⢬⡶⣗","⣫⣾⣐⣫⣐⢄⡶⠌","⢄⣐⣄","⢬⣗⣛⣛⣐⠌","⢿⣐⡷⣐⡷⡶⣗","⠖⣐⣄⣐⡷⡶⡷⣐⣄","⣾⣐⢄⣐⡷⡶⣗⡶⢬","⣾⣐⣄⣐⣗⡶⣾⣾⣐⣗⣐⣄⡶⣾","⠖⣐⢿⣐⣄⡶⣗","⣾⣐⣄⣐⣄⣐⣄⡶⠖⣐⣾⡶⣄","⢄⣐⠖⣐⡷⡶⣗⡶⡯","⠖⣾⣐⡷⣐⡷⡶⣫"]
```