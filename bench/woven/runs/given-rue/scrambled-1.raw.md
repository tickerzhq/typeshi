I could not work out a consistent grammar for this notation. The same symbol does different things alone and in combination: `⢓` alone maps x to (x+1)², but `⢓⢓⢓` gives the tail followed by the evens. **The 16 programs below are low-confidence guesses, not derived or checked answers.**

For some blocks I could read what the program should do, even though I can't reliably write it:

- (1) Even x becomes x², odd x becomes x+1.
- (2) Positive x becomes -x, any other x becomes 2x+2.
- (3) Drop the first three elements.
- (5) The sorted list, followed by the negated list.
- (7) Take max(x, 1) of each element.
- (9) x above 5 becomes 4x, any other x becomes -x.
- (10) Positive x becomes 2x+1, negative x becomes 2x+2.

```json
["⡊⠊⢓", "⡌⢪⡌", "⢪⢓", "⢓⢓", "⠄⣖⢔⠄⡌⡊⠄⢔⢪", "⢓⢓⢪", "⠯⠯", "⡳⢪", "⡲⠊", "⡌⡌", "⢯⣖⡳⢔⢯⢔⢓", "⢯⣖⡳⢔⢯⢔⢪⢪", "⡊⢓⢪", "⣖⠊⢓⢪⢓⢪", "⡊⠊⢪⠊", "⡳⡲⠊"]
```