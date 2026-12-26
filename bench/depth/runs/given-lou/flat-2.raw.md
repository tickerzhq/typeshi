Symbols were inferred from the examples:

- **Primitives:** ⣵ adds 1, ⢦ doubles, ⡊ negates, ⣣ squares, ⢗ reverses, ⣑ sorts and ⡎ drops the first item.
- **Filters:** ⠪ keeps evens, ⠾ keeps positives and ⠍ keeps values above 5.
- **⠕ (try, else):** tries a chain where filters act as guards, and falls back to the other branch.
- **⣖:** concatenates the results of two branches.
- **⡵:** repeats a step until a condition holds.

Programs that nest one part inside another use bracketing I had to guess.

```json
["⠕⡍⡍⠪⡍⣣⣵⡍","⠕⡍⡍⡊⡍⣵⠾⡊⣵⣵⢦⡊⡍","⡎⡎⡎","⣵⣣⣵⣣","⣖⡍⣑⡊","⢗⣖⡍⡍⠾⡍⢗⡎⡍","⡵⡍⠾⣵","⡊⣑⢗⡎⡎","⠕⡍⡍⠍⡍⢦⢦⡊⡍","⠕⡍⡍⠪⡍⢦⣵⢦⡍⣵","⣖⡍⠕⡍⡍⠾⡍⢦⡊⡍⣑","⢗⣖⡍⡍⢗⡍⣵⡊⢗⡍⢗⣖⡍⡍⢗⡍⡊⣵⢗⡍","⠕⡍⡍⠪⡍⡵⡍⠍⣵⡊⡍","⣖⡍⡍⣵⡍⣵⣵⠕⡍⠪⣵⡍","⡊⠕⡍⡍⠾⡍⣣⡊⡊⡍⠕⡍⡍⠪⡍⠾⢦⡊⡍","⠪⣖⡍⡍⢦⡍⢦⢗⡍"]
```