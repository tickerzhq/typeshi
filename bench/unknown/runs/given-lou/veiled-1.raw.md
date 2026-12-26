Inferred rules from the examples:
- **Single symbols:** ⣵ adds 1, ⢦ doubles, ⡊ negates, ⣣ squares, ⢗ reverses, ⣑ sorts and ⡎ drops the first element.
- **Filters:** ⠪ keeps evens, ⠾ keeps values above 0 and ⠍ keeps values above 5.
- **Combinators:**
  - ⠕ applies its first part to elements that pass its filter and its last part to the rest.
  - ⣖ joins the results of two parts.
  - ⡵ repeats its last part on an element until the filter passes.
- **Order:** programs run left to right.
- **Grouping by ⡍:** this is a guess. It opens a combinator's arguments. When the first argument has several symbols, its first symbol is wrapped as ⡍X⡍ and a final ⡍ closes the list. I kept every combinator's last argument to a single symbol or a single nested combinator, because the examples never show a longer one.

```json
["⠕⡍⡍⠪⡍⣣⣵⡍","⡊⣵⠕⡍⡍⠾⡍⢦⡊⣵⣵⣵⣵⣵⡊⡊⡍⣵⡊","⡎⡎⡎","⣵⣣⣵⣣","⣖⡍⣑⡊","⢗⣖⡍⡍⢗⡍⠾⡎⡍","⡵⡍⠾⣵","⣑⡊⡎⡎","⠕⡍⡍⠍⡍⢦⢦⡊⡍","⣵⠕⡍⡍⠪⡍⢦⡊⣵⡊⢦⡍","⣖⡍⠕⡍⡍⠾⡍⢦⡊⡍⣑","⡊⣖⡍⡍⡊⡍⣵⡊⡊⡍⡊⣖⡍⣵⡊","⠕⡍⡍⠪⡍⡵⡍⠍⣵⡍⡊⡍","⣖⡍⡍⣵⡍⣵⣵⠕⡍⠪⣵⡍⡍","⠕⡍⡍⠾⡍⠕⡍⡍⠪⡍⢦⡊⡍⣣⡍","⠪⣖⡍⡍⢦⡍⢦⢗⡍"]
```