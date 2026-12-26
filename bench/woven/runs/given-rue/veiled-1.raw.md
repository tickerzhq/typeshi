I read each program as a left-to-right pipeline. These are the symbol meanings I inferred from the examples:

| Symbol | Meaning |
|---|---|
| ⢓ | add 1 |
| ⢪ | double |
| ⡌ | negate |
| ⠈ | square |
| ⠊ | reverse |
| ⡲ | sort ascending |
| ⡼ | drop the first element |
| ⠯ | keep even numbers |
| ⡳ | keep numbers above 0 |
| ⣖ | keep numbers above 5 |
| ⢔ | do nothing (padding) |

Three symbols start rows of cells. Each column, read downwards, is its own program:

- **⡊** joins the outputs of all its columns.
- **⠄** works on each element and uses the first column whose filter passes.
- **⢯** works like ⠄, but repeats until the first column passes.

I worked these out by hand and checked them against the examples without running anything. Programs 11, 13, 14 and 15 put one block inside another block's column. Program 15 nests ⠄ inside ⠄, which no example shows directly.

```json
[
  "⠄⠯⢔⠄⠈⢓",
  "⠄⡳⢔⠄⡌⢓⠄⢔⢪",
  "⡼⡼⡼",
  "⢓⠈⢓⠈",
  "⡊⡲⡌",
  "⡊⡳⠊⡊⢔⡼",
  "⢯⡳⢔⢯⢔⢓",
  "⡲⡼⡼⡌",
  "⠄⣖⢔⠄⢪⡌⠄⢪⢔",
  "⠄⠯⢔⠄⢓⢪⠄⢪⢓",
  "⡊⠄⢔⡊⡳⢔⡊⢔⢔⡊⠄⢔⡊⢪⢔⡊⡌⡲",
  "⡊⢓⡌⢓⢔⡊⢓⢓⡌⢔",
  "⠄⠯⢔⠄⢯⡌⠄⣖⢔⠄⢔⢔⠄⢯⢔⠄⢔⢔⠄⢓⢔",
  "⡊⢔⠄⡊⢔⠯⡊⢔⢔⡊⢓⠄⡊⢓⢔⡊⢓⢓",
  "⠄⡳⢔⠄⠄⠈⠄⠯⢔⠄⢔⢔⠄⠄⢔⠄⢪⢔⠄⡌⢔",
  "⠯⡊⢪⠊⡊⢪⢔"
]
```