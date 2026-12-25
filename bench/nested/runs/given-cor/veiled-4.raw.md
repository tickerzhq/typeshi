The notation reads left to right. Each symbol either acts on the whole list or is part of a bracket form.

**Single symbols**
- ⢖ adds 1 to each element.
- ⠷ doubles each element.
- ⣠ negates each element.
- ⡝ squares each element.
- ⢐ reverses the list.
- ⠅ sorts the list ascending.
- ⣶ drops the first element.
- ⠉ keeps only even elements.
- ⡠ keeps only positive elements (above 0).
- ⠄ keeps only elements above 5.

**Bracket forms**
- ⡍ P A ⠹ B ⢵ is a per-element if/else: where P holds, apply A, otherwise apply B. Either branch may be empty, meaning "leave unchanged".
- ⡂ P F ⣉ repeats F on each element until P holds.
- ⡏ A ⠹ B ⡒ applies A and B to the same list separately and joins the results (A's result first).

**Answers**
1. Even elements are squared, odd elements get +1.
2. Positive elements are negated; the rest become (x+1)·2.
3. Drop the first three elements.
4. Each element becomes ((x+1)²+1)².
5. The sorted list, then the original list negated.
6. The positive elements, then the reversed list without its first element.
7. Add 1 to each element until it is positive.
8. Sort, drop the two smallest, then negate.
9. Elements above 5 are multiplied by 4; the rest are negated.
10. Even elements become (x+1)·2; odd elements become 2x+1.
11. First a mapped copy (positive elements doubled, others negated), then the sorted list.
12. Two joins in sequence:
    - The first produces the list with −(x+1) applied, followed by the original list.
    - The second puts that result with −m+1 applied in front of it.
13. Even elements get +1 repeatedly until above 5; odd elements are negated.
14. The list with 3 added, then the list with odd elements raised by 1.
15. Positive elements are doubled if even and negated if odd; the rest are squared.
16. Keep the evens, then join the evens times 4 with the reversed evens.

```json
["⡍⠉⡝⠹⢖⢵","⡍⡠⣠⠹⢖⠷⢵","⣶⣶⣶","⢖⡝⢖⡝","⡏⠅⠹⣠⡒","⡏⡠⠹⢐⣶⡒","⡂⡠⢖⣉","⠅⣶⣶⣠","⡍⠄⠷⠷⠹⣠⢵","⡍⠉⢖⠷⠹⠷⢖⢵","⡏⡍⡠⠷⠹⣠⢵⠹⠅⡒","⡏⢖⣠⠹⡒⡏⣠⢖⠹⡒","⡍⠉⡂⠄⢖⣉⠹⣠⢵","⡏⢖⢖⢖⠹⡍⠉⠹⢖⢵⡒","⡍⡠⡍⠉⠷⠹⣠⢵⠹⡝⢵","⠉⡏⠷⠷⠹⢐⡒"]
```